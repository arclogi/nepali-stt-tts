import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, Loader2, Eye, EyeOff, UserPlus, CheckCircle2 } from 'lucide-react';
import { NeuralGrid, NoiseTexture, MagneticButton, PageTransition } from '../components/VisualElements';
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
      <div className="min-h-screen bg-arclogi-background flex flex-col pt-32 pb-12 px-4 relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />
        
        <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 text-center">
          <h2 className="text-4xl font-bold tracking-tight text-gray-900 uppercase italic">
            {mode === 'signin' ? 'Neural Gateway' : 'Security Verification'}
          </h2>
          <p className="mt-2 text-slate-400 font-bold uppercase tracking-widest text-[10px]">
            {mode === 'signin' ? 'Restricted Access Protocol' : 'Provide 2FA Multi-Factor Token'}
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
          <div className="bg-white py-10 px-8 shadow-2xl rounded-[3rem] border border-slate-100">
            
            {successMessage && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 p-4 bg-green-50 border border-green-100 text-green-600 rounded-2xl text-[10px] font-bold uppercase flex items-center">
                <CheckCircle2 className="h-4 w-4 mr-3" />
                {successMessage}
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
                      <div className="mt-3 px-2 space-y-1 opacity-60">
                        <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tight">Access Protocol Requirement:</p>
                        <p className="text-[7px] text-slate-400 font-medium tracking-tight leading-relaxed">
                          Secure keys must maintain 8+ characters, including uppercase, lowercase, digits, and specialized characters.
                        </p>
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
                      {mode === 'signin' ? 'Verify Credentials' : 'Secure Handshake'}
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
              <div className="text-center pt-2">
                <button type="button" onClick={() => navigate('/signup')} className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:text-arclogi-primary transition-colors flex items-center justify-center mx-auto">
                  <UserPlus className="h-3 w-3 mr-2" />
                  <span>Request Laboratory Access</span>
                </button>
              </div>
            </form>

            {mode === '2fa_verify' && (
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
