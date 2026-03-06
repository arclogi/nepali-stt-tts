
import { motion } from 'framer-motion';
import { Shield, ArrowRight, Fingerprint } from 'lucide-react';
import { NeuralGrid, NoiseTexture, MagneticButton, PageTransition } from '../components/VisualElements';

const Login = () => {
  return (
    <PageTransition>
      <div className="min-h-screen bg-arclogi-background flex flex-col justify-center py-12 px-4 relative overflow-hidden">
        <NeuralGrid />
        <NoiseTexture />
        
        <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 text-center">
          <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="inline-block p-4 rounded-3xl bg-white border border-slate-200 shadow-sm mb-8">
            <Fingerprint className="h-10 w-10 text-arclogi-primary" />
          </motion.div>
          <h2 className="text-4xl font-bold tracking-tight text-gray-900 uppercase italic">Neural Gateway</h2>
          <p className="mt-2 text-slate-400 font-bold uppercase tracking-widest text-[10px]">Restricted Laboratory Access</p>
        </div>

        <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
          <div className="bg-white py-10 px-8 shadow-2xl rounded-[3rem] border border-slate-100">
            <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1">Identity</label>
                <input type="email" required className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 focus:outline-none focus:border-arclogi-primary transition-all font-medium" placeholder="admin@arclogi.com" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1">Access Key</label>
                <input type="password" required className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-gray-900 focus:outline-none focus:border-arclogi-primary transition-all font-medium" placeholder="••••••••" />
              </div>
              <div className="pt-4">
                <MagneticButton className="w-full py-5 bg-gray-900 text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-arclogi-primary transition-all shadow-xl flex items-center justify-center">
                  Establish Connection <ArrowRight className="ml-2 h-4 w-4" />
                </MagneticButton>
              </div>
            </form>
            <div className="mt-8 pt-8 border-t border-slate-50 text-center">
                <div className="inline-flex items-center space-x-2 text-[9px] font-bold text-slate-300 uppercase tracking-widest">
                    <Shield className="h-3 w-3" />
                    <span>Secure End-to-End Encryption</span>
                </div>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

export default Login;
