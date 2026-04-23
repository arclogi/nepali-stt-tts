import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, LockKeyhole, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';

type AuthMode = 'signin' | '2fa_verify';

const Login = () => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpToken, setTotpToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      // Clear state so message doesn't persist on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (mode === 'signin') {
        const res = await axios.post(`${API_BASE_URL}/auth/login`, { email, password });
        if (res.data.status === 'pending_2fa') {
          setMode('2fa_verify');
        } else {
          localStorage.setItem('arclogi_token', res.data.access_token);
          localStorage.setItem('arclogi_role', res.data.role);
          navigate('/admin');
        }
      } else if (mode === '2fa_verify') {
        const res = await axios.post(`${API_BASE_URL}/auth/verify-2fa`, { email, token: totpToken });
        localStorage.setItem('arclogi_token', res.data.access_token);
        localStorage.setItem('arclogi_role', res.data.role);
        navigate('/admin');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "Handshake failed.");
      } else {
        setError("An unexpected error occurred.");
      }
    } finally {
      setIsLoading(false);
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
                      <label htmlFor="login-email" className="carbon-label mb-2 block">Email address</label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f6f]" />
                        <input
                          id="login-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="carbon-input pl-11"
                          placeholder="researcher@arclogi.com"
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
                      <p className="mt-2 text-sm text-[#6f6f6f]">Use the password you created for your Gunj account.</p>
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
                  onClick={() => window.location.href = `${API_BASE_URL}/auth/google/login`}
                  className="flex min-h-12 w-full items-center justify-center gap-3 border border-[#c6c6c6] bg-white px-4 py-3 text-sm font-semibold text-[#161616] transition-colors hover:bg-[#f4f4f4]"
                >
                  <span className="flex h-5 w-5 items-center justify-center border border-[#c6c6c6] text-xs font-semibold text-arclogi-primary">G</span>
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
      </div>
    </PageTransition>
  );
};

export default Login;
