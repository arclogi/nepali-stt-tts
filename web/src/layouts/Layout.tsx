
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Share2, Github, Twitter, Mail, Phone, MapPin } from 'lucide-react';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';

const ArclogiLogo = () => (
    <a href="https://www.arclogi.com/" target="_blank" rel="noopener noreferrer" className="relative flex items-center justify-center w-10 h-10 hover:scale-110 transition-transform">
        <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 border-2 border-dashed border-arclogi-primary/20 rounded-full"
        />
        <div className="relative z-10 w-6 h-6 bg-gradient-to-br from-arclogi-primary to-arclogi-secondary rounded-lg flex items-center justify-center shadow-md">
            <Share2 className="w-3 h-3 text-white" strokeWidth={3} />
        </div>
    </a>
);

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const location = useLocation();

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Workspace', path: '/dashboard' },
    { name: 'Contact', path: '/contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-arclogi-background text-arclogi-text selection:bg-arclogi-primary/10">
      <header className="fixed top-0 w-full z-50 px-4 py-6">
        <nav className="max-w-7xl mx-auto">
          <div className="bg-white/95 border border-gray-200/50 rounded-full px-6 py-2 flex justify-between items-center shadow-sm">
            <Link to="/" className="flex items-center space-x-3 group">
              <ArclogiLogo />
              <span className="text-xl font-bold tracking-tight text-gray-900">
                Arclogi <span className="text-arclogi-primary font-medium text-sm">Lab</span>
              </span>
            </Link>
            
            <div className="hidden md:flex items-center space-x-1">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={clsx(
                    "px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all",
                    location.pathname === link.path ? "text-arclogi-primary bg-arclogi-primary/5" : "text-gray-500 hover:text-arclogi-primary"
                  )}
                >
                  {link.name}
                </Link>
              ))}
              <Link
                to="/login"
                className="ml-6 px-6 py-2 rounded-full bg-gray-900 text-white text-xs font-bold uppercase tracking-widest hover:bg-arclogi-primary transition-all active:scale-95"
              >
                Sign In
              </Link>
            </div>

            <div className="md:hidden flex items-center">
              <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="text-gray-500 hover:text-gray-900">
                {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </nav>

        <AnimatePresence>
          {isMenuOpen && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="md:hidden mt-4 px-4">
              <div className="bg-white border border-gray-200 rounded-3xl p-8 space-y-6 shadow-xl">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMenuOpen(false)}
                    className={clsx(
                      "block text-2xl font-bold",
                      location.pathname === link.path ? "text-arclogi-primary" : "text-gray-400"
                    )}
                  >
                    {link.name}
                  </Link>
                ))}
                <div className="pt-6 border-t border-gray-100">
                  <Link to="/login" onClick={() => setIsMenuOpen(false)} className="block w-full py-5 bg-arclogi-primary text-white text-center font-bold rounded-2xl">
                    Sign In
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-grow">
        {children}
      </main>

      <footer className="py-24 px-4 border-t border-gray-100 bg-white">
        <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
                <div className="col-span-1 md:col-span-2">
                    <Link to="/" className="flex items-center space-x-3 mb-6">
                        <ArclogiLogo />
                        <span className="text-xl font-bold tracking-tight text-gray-900">Arclogi Lab</span>
                    </Link>
                    <p className="text-slate-500 max-w-sm text-sm leading-relaxed mb-8">
                        ArcLogi blends bold innovation ('Arc') with rigorous engineering ('Logi') to ship reliable software, AI solutions, and skills programs for government and enterprises.
                    </p>
                    <div className="flex space-x-4">
                        <a href="https://github.com/arclogi" target="_blank" rel="noopener noreferrer" className="p-3 rounded-full bg-slate-50 text-slate-400 hover:text-arclogi-primary hover:bg-arclogi-primary/5 transition-all">
                            <Github className="h-5 w-5" />
                        </a>
                        <a href="https://x.com/arc_logi" target="_blank" rel="noopener noreferrer" className="p-3 rounded-full bg-slate-50 text-slate-400 hover:text-arclogi-primary hover:bg-arclogi-primary/5 transition-all">
                            <Twitter className="h-5 w-5" />
                        </a>
                    </div>
                </div>
                <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-6">Contact</h4>
                    <ul className="space-y-4 text-sm font-medium text-slate-600">
                        <li className="flex items-center space-x-3">
                            <Mail className="h-4 w-4 text-arclogi-primary" />
                            <a href="mailto:info@arclogi.com" className="hover:text-arclogi-primary transition-colors">info@arclogi.com</a>
                        </li>
                        <li className="flex items-center space-x-3">
                            <Phone className="h-4 w-4 text-arclogi-primary" />
                            <a href="tel:+9779818916544" className="hover:text-arclogi-primary transition-colors">+977-9818916544</a>
                        </li>
                        <li className="flex items-start space-x-3">
                            <MapPin className="h-4 w-4 text-arclogi-primary mt-1 flex-shrink-0" />
                            <span className="leading-snug">Sanepa 2, Jhamsikhel<br/>Lalitpur, Nepal 44600</span>
                        </li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-6">Hours</h4>
                    <p className="text-sm font-bold text-slate-700 mb-1">Mon - Fri</p>
                    <p className="text-sm text-slate-500 mb-4">9:00 AM - 5:00 PM</p>
                    <p className="text-xs font-medium text-arclogi-secondary leading-relaxed italic">
                        Note: This is a prototype enviroment only used for testing before deployment!
                    </p>
                </div>
            </div>
            <div className="pt-12 border-t border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
                <span className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">© 2026 Arclogi Neural Systems</span>
                <div className="flex space-x-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    <a href="#" className="hover:text-arclogi-primary transition-colors">Terms</a>
                    <a href="#" className="hover:text-arclogi-primary transition-colors">Privacy</a>
                    <a href="#" className="hover:text-arclogi-primary transition-colors">Documentation</a>
                </div>
            </div>
        </div>
      </footer>
    </div>
  );
};
