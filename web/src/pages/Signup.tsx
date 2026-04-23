import React, { useMemo, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, Loader2, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { NeuralGrid, NoiseTexture, PageTransition } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';

const Signup = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const passwordChecks = useMemo(() => [
    { label: 'At least 8 characters', valid: password.length >= 8 },
    { label: 'One uppercase letter', valid: /[A-Z]/.test(password) },
    { label: 'One lowercase letter', valid: /[a-z]/.test(password) },
    { label: 'One number', valid: /\d/.test(password) },
    { label: 'One special character', valid: /[^A-Za-z0-9]/.test(password) },
  ], [password]);

  const isPasswordReady = passwordChecks.every((item) => item.valid);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await axios.post(`${API_BASE_URL}/auth/signup`, { email, password });
      navigate('/login', { state: { message: "Account created. You can now sign in." } });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "Registration failed.");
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
            <div className="carbon-label mb-4 text-arclogi-primary">Create Account</div>
            <h1 className="carbon-heading max-w-xl text-4xl md:text-5xl">
              Start using Nepali speech intelligence.
            </h1>
            <p className="carbon-body mt-5 max-w-xl">
              Create a Gunj account to access the speech workspace and request access to model operations as your team grows.
            </p>

            <div className="mt-8 border border-[#e0e0e0] bg-[#f4f4f4] p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center bg-white text-arclogi-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-semibold text-[#161616]">Designed for real speech work</h2>
              <p className="mt-3 text-sm leading-6 text-[#525252]">
                Upload audio, record from the browser, generate speech, and move into admin workflows when your account permissions allow it.
              </p>
              <div className="mt-6 grid gap-px bg-[#e0e0e0] sm:grid-cols-3">
                {['ASR', 'TTS', 'MLOps'].map((item) => (
                  <div key={item} className="bg-white p-4">
                    <p className="font-mono text-lg text-[#161616]">{item}</p>
                    <p className="carbon-label mt-1">Ready</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="order-1 lg:order-2 lg:col-span-6 lg:col-start-7">
            <div className="border border-[#c6c6c6] bg-white">
              <div className="border-b border-[#e0e0e0] p-6 md:p-8">
                <div className="carbon-label mb-3 text-arclogi-primary">Account setup</div>
                <h2 className="carbon-heading text-3xl">Create your account</h2>
                <p className="carbon-body mt-3">
                  Use a work email and a strong password. You can sign in immediately after registration.
                </p>
              </div>

              <form className="space-y-6 p-6 md:p-8" onSubmit={handleSignup}>
                <div>
                  <label htmlFor="signup-email" className="carbon-label mb-2 block">Email address</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f6f]" />
                    <input
                      id="signup-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="carbon-input pl-11"
                      placeholder="researcher@institute.edu"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-password" className="carbon-label mb-2 block">Password</label>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6f6f]" />
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="carbon-input px-11"
                      placeholder="Create a strong password"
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

                  <div className="mt-4 border border-[#e0e0e0] bg-[#f4f4f4] p-4">
                    <p className="carbon-label mb-3">Password requirements</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {passwordChecks.map((item) => (
                        <div key={item.label} className="flex items-center gap-2 text-sm text-[#525252]">
                          <span className={`flex h-5 w-5 items-center justify-center border ${item.valid ? 'border-[#24a148] bg-[#24a148] text-white' : 'border-[#c6c6c6] bg-white text-transparent'}`}>
                            <Check className="h-3 w-3" />
                          </span>
                          <span className={item.valid ? 'text-[#161616]' : ''}>{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="border border-[#da1e28] bg-[#fff1f1] p-4 text-sm text-[#a2191f]">
                    {error}
                  </div>
                )}

                <div className="space-y-4 pt-2">
                  <button
                    type="submit"
                    disabled={isLoading || !isPasswordReady}
                    className="carbon-button w-full justify-center disabled:cursor-not-allowed disabled:bg-[#c6c6c6] disabled:text-[#525252]"
                  >
                    {isLoading ? (
                      <span className="flex items-center">Creating account <Loader2 className="ml-2 h-4 w-4 animate-spin" /></span>
                    ) : (
                      <span className="flex items-center">
                        Create account
                        <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                      </span>
                    )}
                  </button>

                  <div className="border-t border-[#e0e0e0] pt-5 text-center">
                    <button type="button" onClick={() => navigate('/login')} className="text-sm font-semibold text-arclogi-primary transition-colors hover:text-arclogi-secondary">
                      Already have an account? Sign in
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </section>
        </div>
      </div>
    </PageTransition>
  );
};

export default Signup;
