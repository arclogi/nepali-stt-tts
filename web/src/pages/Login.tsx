import React, { useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Eye, EyeOff, KeyRound, UserPlus } from 'lucide-react';
import { NeuralGrid, NoiseTexture, MagneticButton, PageTransition } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';
import clsx from 'clsx';

type AuthMode = 'signin' | 'signup' | '2fa_setup' | '2fa_verify';

const Login = () => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totpToken, setTotpToken] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [manualSecret, setManualSecret] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (mode === 'signin') {
        const res = await axios.post(`${API_BASE_URL}/auth/login`, { email, password });
        if (res.data.status === 'pending_2fa') {
          setMode('2fa_verify');
        } else {
          // Fallback for non-2FA legacy accounts if they exist (though schema mandates it)
          localStorage.setItem('arclogi_token', res.data.access_token);
          localStorage.setItem('arclogi_role', res.data.role);
          navigate('/admin');
        }
      } else if (mode === 'signup') {
        const res = await axios.post(`${API_BASE_URL}/auth/signup`, { email, password });
        setQrCode(res.data.qr_code);
        setManualSecret(res.data.manual_secret);
        setMode('2fa_setup');
      } else if (mode === '2fa_verify' || mode === '2fa_setup') {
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
      <div className="min-h-screen bg-arclogi-background flex flex-col pt-32 pb-12 px-4 relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />
        
        <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 text-center">
          <h2 className="text-4xl font-bold tracking-tight text-gray-900 uppercase italic">
            {mode === 'signin' || mode === '2fa_verify' ? 'Neural Gateway' : 'Lab Enrollment'}
          </h2>
          <p className="mt-2 text-slate-400 font-bold uppercase tracking-widest text-[10px]">
            {mode === 'signin' || mode === '2fa_verify' ? 'Restricted Access Protocol' : 'Establish Researcher Identity'}
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
          <div className="bg-white py-10 px-8 shadow-2xl rounded-[3rem] border border-slate-100">
            
            {/* Mode Switcher */}
            {(mode === 'signin' || mode === 'signup') && (
              <div className="flex p-1 bg-slate-50 rounded-2xl mb-8">
                <button 
                  onClick={() => { setMode('signin'); setError(null); }}
                  className={clsx(
                    "flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center space-x-2",
                    mode === 'signin' ? "bg-white text-gray-900 shadow-sm" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  <KeyRound className="h-3 w-3" />
                  <span>Sign In</span>
                </button>
                <button 
                  onClick={() => { setMode('signup'); setError(null); }}
                  className={clsx(
                    "flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center space-x-2",
                    mode === 'signup' ? "bg-white text-gray-900 shadow-sm" : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  <UserPlus className="h-3 w-3" />
                  <span>Sign Up</span>
                </button>
              </div>
            )}

            <form className="space-y-6" onSubmit={handleAuth}>
              <AnimatePresence mode="wait">
                {(mode === 'signin' || mode === 'signup') ? (
                  <motion.div 
                    key="creds"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className="space-y-6"
                  >
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1 text-left">Laboratory Identity</label>
                      <input 
                        type="email" 
                        required 
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 focus:outline-none focus:border-arclogi-primary transition-all font-medium" 
                        placeholder="researcher@arclogi.com" 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1 text-left">Access Key</label>
                      <div className="relative">
                        <input 
                          type={showPassword ? "text" : "password"} 
                          required 
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 focus:outline-none focus:border-arclogi-primary transition-all font-medium" 
                          placeholder="••••••••" 
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-arclogi-primary transition-colors"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
                    {mode === '2fa_setup' && (
                      <div className="text-center mb-6">
                        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-inner inline-block mb-4">
                          <img src={qrCode} alt="2FA QR" className="w-40 h-40" />
                        </div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Scan with Neural Authenticator</p>
                        <p className="text-[9px] font-mono text-slate-300 mt-2 bg-slate-50 p-2 rounded block">{manualSecret}</p>
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1 text-center">Authentication Token</label>
                      <input 
                        type="text" 
                        required 
                        value={totpToken}
                        onChange={(e) => setTotpToken(e.target.value)}
                        className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 text-center tracking-[0.5em] text-xl font-black focus:outline-none focus:border-arclogi-primary transition-all" 
                        placeholder="000000"
                        maxLength={6}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {error && (
                <div className="flex items-center p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 text-[10px] font-bold uppercase tracking-wide">
                  <span className="flex-1 text-center">{error}</span>
                </div>
              )}

              <div className="pt-4 space-y-4">
                <MagneticButton 
                  disabled={isLoading}
                  className="w-full py-5 bg-gray-900 text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-arclogi-primary transition-all shadow-xl flex items-center justify-center flex-nowrap whitespace-nowrap"
                >
                  {isLoading ? (
                    <span className="flex items-center italic">Synchronizing... <Loader2 className="ml-2 h-4 w-4 animate-spin" /></span>
                  ) : (
                    <span className="flex items-center">
                      {mode === 'signin' ? 'Verify Credentials' : mode === 'signup' ? 'Generate 2FA Link' : 'Secure Handshake'}
                      <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                    </span>
                  )}
                </MagneticButton>
                
                <button 
                  type="button"
                  onClick={() => window.location.href = `${API_BASE_URL}/auth/google/login`} 
                  className="w-full py-5 bg-white text-gray-900 border border-slate-200 rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-slate-50 transition-all flex items-center justify-center flex-nowrap whitespace-nowrap"
                >
                  Sign in with Google
                </button>
              </div>
            </form>

            {(mode === '2fa_verify' || mode === '2fa_setup') && (
              <button 
                onClick={() => setMode('signin')}
                className="w-full mt-6 text-[9px] font-bold text-slate-400 uppercase tracking-widest hover:text-arclogi-primary transition-colors"
              >
                Return to Primary Authentication
              </button>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default Login;
