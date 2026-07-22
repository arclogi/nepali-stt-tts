import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, LockKeyhole, Mail, ShieldCheck, UserPlus, KeyRound, X } from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';
import { errorDetail } from '../utils/errors';

type AuthMode = 'signin' | '2fa_verify';
type ResetStep = 'request' | 'verify' | 'success';

const ADMIN_ROLES = ['super_admin', 'researcher', 'model_trainer', 'staff'];
const landingPathForRole = (role: string | null | undefined) =>
  role && ADMIN_ROLES.includes(role) ? '/admin' : '/dashboard';

const Login = () => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpToken, setTotpToken] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Forgot-password modal state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<ResetStep>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetInfo, setResetInfo] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const closeReset = () => {
    setResetOpen(false);
    setResetStep('request');
    setResetEmail('');
    setResetOtp('');
    setResetNewPassword('');
    setResetError(null);
    setResetInfo(null);
  };

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    setResetError(null);
    setResetInfo(null);
    try {
      const res = await axios.post(`${API_BASE_URL}/auth/forgot-password`, { email: resetEmail });
      setResetInfo(res.data?.message || "If the account exists, a reset code has been sent.");
      setResetStep('verify');
    } catch (err) {
      setResetError(axios.isAxiosError(err) ? errorDetail(err, "Could not send code.") : "Network error.");
    } finally {
      setResetLoading(false);
    }
  };

  const submitResetWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    setResetError(null);
    try {
      await axios.post(`${API_BASE_URL}/auth/reset-password`, {
        email: resetEmail,
        otp: resetOtp,
        new_password: resetNewPassword,
      });
      setResetStep('success');
      setResetInfo("Password updated. You can now sign in with your new credentials.");
    } catch (err) {
      setResetError(axios.isAxiosError(err) ? errorDetail(err, "Reset failed.") : "Network error.");
    } finally {
      setResetLoading(false);
    }
  };

  /** Resolve the post-login destination.
   *
   * Order of precedence (NST-108 / NST-109):
   *   1. `?redirect=` query param — used by the Pricing → /checkout flow
   *      and by ProtectedRoute's bounce-to-login. Anything not starting
   *      with `/` is rejected so an attacker cannot smuggle an off-site
   *      open-redirect through this surface.
   *   2. Role-based landing (`/admin` for staff/researcher/super_admin,
   *      `/dashboard` for everyone else).
   */
  const postLoginTarget = (role: string | null | undefined): string => {
    const requested = searchParams.get('redirect');
    if (requested && requested.startsWith('/') && !requested.startsWith('//')) {
      return requested;
    }
    return landingPathForRole(role);
  };

  useEffect(() => {
    const existingToken = localStorage.getItem('arclogi_token');
    if (existingToken) {
      const existingRole = localStorage.getItem('arclogi_role');
      navigate(postLoginTarget(existingRole), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  useEffect(() => {
    const oauthError = searchParams.get('error');
    if (oauthError === 'oauth_failed') setError('Google sign-in failed. Please try again or use your email and password.');
    if (oauthError === 'account_disabled') setError('Your account has been deactivated. Contact an administrator.');
  }, [searchParams]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (mode === 'signin') {
        const res = await axios.post(`${API_BASE_URL}/auth/login`, { email, password });
        if (res.data.status === 'pending_2fa') {
          if (res.data.challenge_id) setChallengeId(res.data.challenge_id);
          setMode('2fa_verify');
        } else {
          localStorage.setItem('arclogi_token', res.data.access_token);
          localStorage.setItem('arclogi_role', res.data.role);
          navigate(postLoginTarget(res.data.role), { replace: true });
        }
      } else if (mode === '2fa_verify') {
        const res = await axios.post(`${API_BASE_URL}/auth/verify-2fa`, { email, token: totpToken, challenge_id: challengeId });
        localStorage.setItem('arclogi_token', res.data.access_token);
        localStorage.setItem('arclogi_role', res.data.role);
        navigate(postLoginTarget(res.data.role), { replace: true });
      }
    } catch (err) {
      // errorDetail flattens FastAPI 422 arrays / structured details to a
      // string so we never set a non-string into state (audit M).
      setError(axios.isAxiosError(err) ? errorDetail(err, 'Authentication failed') : 'Network error.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError(null);
    try {
      const targetUrl = `${API_BASE_URL}/auth/google/login`;
      const res = await axios.get(targetUrl, { validateStatus: (status) => status < 400 });
      if (res.status === 200 || res.status === 302) {
        window.location.href = targetUrl;
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 501) {
        setError(err.response.data?.detail || 'Google OAuth is not configured on this server. Please sign in with standard credentials.');
        return;
      }
      window.location.href = `${API_BASE_URL}/auth/google/login`;
    }
  };

  return (
    <PageTransition>
      <div className="carbon-page relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />

        <div className="carbon-container relative z-10 grid min-h-[calc(100vh-56px)] items-center gap-10 py-12 lg:grid-cols-12">
          <section className="order-2 lg:order-1 lg:col-span-5">
            <div className="carbon-label mb-4 text-arclogi-primary">Secure Access</div>
            <h1 className="carbon-heading max-w-xl text-4xl md:text-5xl">
              Sign in to your Gunj workspace.
            </h1>
            <p className="carbon-body mt-5 max-w-xl">
              Use one account for Nepali speech transcription, synthesis, operational telemetry, and model governance tools.
            </p>

            <div className="mt-8 grid gap-px border border-[#393939] bg-[#393939]">
              {[
                ['ASR and TTS workspace', 'Run speech jobs, preview outputs, and download generated assets.'],
                ['Protected command deck', 'Manage models, datasets, users, and system settings behind authentication.'],
                ['Optional 2FA verification', 'Complete a second security step when your account requires it.'],
              ].map(([title, body]) => (
                <div key={title} className="bg-[#262626] p-5 text-white">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center bg-[#393939] text-[#78a9ff]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-semibold">{title}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#c6c6c6]">{body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="order-1 lg:order-2 lg:col-span-6 lg:col-start-7">
            <div className="border border-[#c6c6c6] bg-white">
              <div className="border-b border-[#e0e0e0] p-6 md:p-8">
                <div className="carbon-label mb-3 text-arclogi-primary">
                  {mode === 'signin' ? 'Account sign in' : 'Two-factor verification'}
                </div>
                <h2 className="carbon-heading text-3xl">
                  {mode === 'signin' ? 'Welcome back' : 'Enter your verification code'}
                </h2>
                <p className="carbon-body mt-3">
                  {mode === 'signin'
                    ? 'Enter your account email and password to continue.'
                    : `We need the 6-digit code for ${email || 'this account'} before opening the workspace.`
                  }
                </p>
              </div>

              <div className="p-6 md:p-8">
                {successMessage && (
                  <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex items-start gap-3 border border-[#24a148] bg-[#defbe6] p-4 text-sm text-[#0e6027]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{successMessage}</span>
                  </motion.div>
                )}

            <form className="space-y-6" onSubmit={handleAuth}>
              <AnimatePresence mode="wait">
                {mode === 'signin' ? (
                  <motion.div
                    key="creds"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className="space-y-6"
                  >
                    <div>
                      <label htmlFor="login-email" className="carbon-label mb-2 block">Email address or Username</label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f6f]" />
                        <input
                          id="login-email"
                          type="text"
                          required
                          autoComplete="username"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="carbon-input pl-11"
                          placeholder="admin@arclogi.com or admin"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="login-password" className="carbon-label mb-2 block">Password</label>
                      <div className="relative">
                        <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f6f]" />
                        <input
                          id="login-password"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="carbon-input px-11"
                          placeholder="Enter your password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-[#6f6f6f] transition-colors hover:bg-[#e0e0e0] hover:text-arclogi-primary"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="text-[#6f6f6f]">Use the password you created for your Gunj account.</span>
                        <button
                          type="button"
                          onClick={() => { setResetEmail(email); setResetOpen(true); }}
                          className="font-semibold text-arclogi-primary transition-colors hover:text-arclogi-secondary"
                        >
                          Forgot password?
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="2fa"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-6"
                  >
                    <div>
                      <label htmlFor="totp-token" className="carbon-label mb-2 block">6-digit code</label>
                      <input
                        id="totp-token"
                        type="text"
                        required
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={totpToken}
                        onChange={(e) => setTotpToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="carbon-input text-center font-mono text-2xl tracking-[0.4em]"
                        placeholder="000000"
                        maxLength={6}
                      />
                      <p className="mt-2 text-sm text-[#6f6f6f]">Open your authenticator app and enter the current code.</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {error && (
                <div className="border border-[#da1e28] bg-[#fff1f1] p-4 text-sm text-[#a2191f]">
                  {error}
                </div>
              )}

              <div className="space-y-4 pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="carbon-button w-full justify-center disabled:cursor-not-allowed disabled:bg-[#c6c6c6] disabled:text-[#525252]"
                >
                  {isLoading ? (
                    <span className="flex items-center">Signing in <Loader2 className="ml-2 h-4 w-4 animate-spin" /></span>
                  ) : (
                    <span className="flex items-center">
                      {mode === 'signin' ? 'Sign in' : 'Verify code'}
                      <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  className="flex min-h-12 w-full items-center justify-center gap-3 border border-[#c6c6c6] bg-white px-4 py-3 text-sm font-semibold text-[#161616] transition-colors hover:bg-[#f4f4f4]"
                >
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  Continue with Google
                </button>
              </div>
              <div className="border-t border-[#e0e0e0] pt-5 text-center">
                <button type="button" onClick={() => navigate('/signup')} className="mx-auto flex items-center justify-center gap-2 text-sm font-semibold text-arclogi-primary transition-colors hover:text-arclogi-secondary">
                  <UserPlus className="h-3 w-3 mr-2" />
                  <span>Create an account</span>
                </button>
              </div>
            </form>

            {mode === '2fa_verify' && (
              <button
                onClick={() => setMode('signin')}
                className="mt-6 w-full text-sm font-semibold text-[#525252] transition-colors hover:text-arclogi-primary"
              >
                Back to email and password
              </button>
            )}
              </div>
          </div>
          </section>
        </div>

        <AnimatePresence>
          {resetOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
              onClick={closeReset}
            >
              <motion.div
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 12, opacity: 0 }}
                className="relative w-full max-w-md border border-[#c6c6c6] bg-white p-6 md:p-8"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={closeReset}
                  className="absolute right-3 top-3 p-2 text-[#6f6f6f] hover:text-[#161616]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="mb-5">
                  <div className="carbon-label mb-2 text-arclogi-primary">Password reset</div>
                  <h3 className="text-2xl font-semibold text-[#161616]">
                    {resetStep === 'request' && 'Send reset code'}
                    {resetStep === 'verify' && 'Enter the code from your email'}
                    {resetStep === 'success' && 'Password updated'}
                  </h3>
                  <p className="mt-2 text-sm text-[#525252]">
                    {resetStep === 'request' && "We'll email you a 6-digit code valid for 10 minutes."}
                    {resetStep === 'verify' && `Sent to ${resetEmail || 'your email'}. Check spam if you don't see it.`}
                    {resetStep === 'success' && "Your account password has been updated."}
                  </p>
                </div>

                {resetError && (
                  <div className="mb-4 border border-[#da1e28] bg-[#fff1f1] p-3 text-sm text-[#a2191f]">
                    {resetError}
                  </div>
                )}
                {resetInfo && resetStep !== 'success' && (
                  <div className="mb-4 border border-[#0f62fe] bg-[#edf5ff] p-3 text-sm text-[#0043ce]">
                    {resetInfo}
                  </div>
                )}

                {resetStep === 'request' && (
                  <form onSubmit={requestReset} className="space-y-4">
                    <div>
                      <label htmlFor="reset-email" className="carbon-label mb-2 block">Account email</label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f6f]" />
                        <input
                          id="reset-email"
                          type="email"
                          required
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          className="carbon-input pl-11"
                          placeholder="you@example.com"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={resetLoading || !resetEmail}
                      className="carbon-button w-full justify-center disabled:cursor-not-allowed disabled:bg-[#c6c6c6] disabled:text-[#525252]"
                    >
                      {resetLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="flex items-center">Send code <ArrowRight className="ml-2 h-4 w-4" /></span>}
                    </button>
                  </form>
                )}

                {resetStep === 'verify' && (
                  <form onSubmit={submitResetWithOtp} className="space-y-4">
                    <div>
                      <label htmlFor="reset-otp" className="carbon-label mb-2 block">6-digit code</label>
                      <input
                        id="reset-otp"
                        type="text"
                        required
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={resetOtp}
                        onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="carbon-input text-center font-mono text-2xl tracking-[0.4em]"
                        placeholder="000000"
                        maxLength={6}
                      />
                    </div>
                    <div>
                      <label htmlFor="reset-newpw" className="carbon-label mb-2 block">New password</label>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f6f]" />
                        <input
                          id="reset-newpw"
                          type="password"
                          required
                          minLength={8}
                          value={resetNewPassword}
                          onChange={(e) => setResetNewPassword(e.target.value)}
                          className="carbon-input pl-11"
                          placeholder="8+ chars, mixed case, digit, symbol"
                        />
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setResetStep('request')}
                        className="flex-1 border border-[#c6c6c6] bg-white py-3 text-sm font-semibold text-[#161616] hover:bg-[#f4f4f4]"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={resetLoading || resetOtp.length !== 6 || resetNewPassword.length < 8}
                        className="carbon-button flex-1 justify-center disabled:cursor-not-allowed disabled:bg-[#c6c6c6] disabled:text-[#525252]"
                      >
                        {resetLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Reset password"}
                      </button>
                    </div>
                  </form>
                )}

                {resetStep === 'success' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 border border-[#24a148] bg-[#defbe6] p-4 text-sm text-[#0e6027]">
                      <CheckCircle2 className="h-4 w-4" /> {resetInfo}
                    </div>
                    <button onClick={closeReset} className="carbon-button w-full justify-center">Sign in</button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PageTransition>
  );
};

export default Login;
