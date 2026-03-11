import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';
import { NeuralGrid, NoiseTexture, MagneticButton, PageTransition } from '../components/VisualElements';
import { API_BASE_URL } from '../utils/config';

const Signup = () => {
  const [step, setStep] = useState(1); // 1: Info, 2: 2FA Setup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [manualSecret, setManualSecret] = useState('');
  const [totpToken, setTotpToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const res = await axios.post(`${API_BASE_URL}/auth/signup`, { email, password });
      setQrCode(res.data.qr_code);
      setManualSecret(res.data.manual_secret);
      setStep(2);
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

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const res = await axios.post(`${API_BASE_URL}/auth/verify-2fa`, { email, token: totpToken });
      localStorage.setItem('arclogi_token', res.data.access_token);
      navigate('/admin'); // Redirect to dashboard/workspace
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "Verification failed.");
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
          <h2 className="text-4xl font-bold tracking-tight text-gray-900 uppercase italic">Research Access</h2>
          <p className="mt-2 text-slate-400 font-bold uppercase tracking-widest text-[10px]">Establish Researcher Credentials</p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
          <div className="bg-white py-10 px-8 shadow-2xl rounded-[3rem] border border-slate-100">
            {step === 1 ? (
              <form className="space-y-6" onSubmit={handleSignup}>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1 text-left">Academic Identity</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 focus:outline-none focus:border-arclogi-primary transition-all font-medium" placeholder="researcher@institute.edu" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1 text-left">Secure Passphrase</label>
                  <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 focus:outline-none focus:border-arclogi-primary transition-all font-medium" placeholder="••••••••" />
                </div>
                {error && <div className="text-red-500 text-xs font-bold px-2">{error}</div>}
                <div className="pt-4">
                  <MagneticButton disabled={isLoading} className="w-full py-5 bg-gray-900 text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-arclogi-primary transition-all shadow-xl flex items-center justify-center">
                    {isLoading ? <Loader2 className="animate-spin h-4 w-4" /> : <span>Initiate Sequence <ArrowRight className="inline ml-2 h-4 w-4" /></span>}
                  </MagneticButton>
                </div>
              </form>
            ) : (
              <form className="space-y-6" onSubmit={handleVerify}>
                <div className="text-center mb-6">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 inline-block mb-4">
                    <img src={qrCode} alt="2FA QR" className="w-40 h-40" />
                  </div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Scan with Authenticator</p>
                  <p className="text-[9px] font-mono text-slate-300 mt-2 bg-slate-50 p-2 rounded block">{manualSecret}</p>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1 text-left">2FA Token</label>
                  <input type="text" required value={totpToken} onChange={(e) => setTotpToken(e.target.value)} className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 text-center tracking-widest text-xl font-bold focus:outline-none focus:border-arclogi-primary transition-all" placeholder="000 000" />
                </div>
                {error && <div className="text-red-500 text-xs font-bold px-2">{error}</div>}
                <div className="pt-4">
                  <MagneticButton disabled={isLoading} className="w-full py-5 bg-arclogi-primary text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-cyan-600 transition-all shadow-xl flex items-center justify-center">
                    {isLoading ? <Loader2 className="animate-spin h-4 w-4" /> : <span>Verify & Access <CheckCircle2 className="inline ml-2 h-4 w-4" /></span>}
                  </MagneticButton>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default Signup;
