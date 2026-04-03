
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Github, Twitter, Mail, Phone, MapPin } from 'lucide-react';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { decodeUserFromToken } from '../utils/config';
import type { DecodedUser } from '../utils/config';

const ArclogiLogo = () => (
    <a href="https://www.arclogi.com/" target="_blank" rel="noopener noreferrer" className="relative flex items-center justify-center h-12 hover:scale-105 transition-transform duration-300">
        <motion.div 
            animate={{ opacity: [0.2, 0.4, 0.2] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -inset-2 bg-[#0891B2]/10 blur-xl rounded-full"
        />
        <img 
            src="https://www.arclogi.com/arclogi-logo-full.png" 
            alt="ArcLogi" 
            className="relative z-10 h-8 w-auto object-contain brightness-100 contrast-110 drop-shadow-[0_0_8px_rgba(8,145,178,0.2)]"
        />
    </a>
);

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const location = useLocation();
  const token = localStorage.getItem('arclogi_token');
  const user = React.useMemo(() => token ? decodeUserFromToken(token) as DecodedUser : null, [token]);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Workspace', path: '/dashboard' },
    { name: 'Contact', path: '/contact' },
  ];

  const handleSignOut = () => {
    localStorage.removeItem('arclogi_token');
    window.location.href = '/login';
  };

  return (
    <div className="min-h-screen flex flex-col bg-arclogi-background text-arclogi-text selection:bg-arclogi-primary/10">
      <header className="fixed top-0 w-full z-50 px-4 py-6">
        <nav className="max-w-7xl mx-auto">
          <div className="bg-white/95 border border-gray-200/50 rounded-full px-6 py-2 flex justify-between items-center shadow-sm">
            <Link to="/" className="flex items-center space-x-3 group">
              <ArclogiLogo />
              <span className="text-xl font-bold tracking-tight text-gray-900">
                <span className="text-[#0891B2] font-black text-sm uppercase tracking-[0.2em] drop-shadow-[0_0_5px_rgba(8,145,178,0.1)]">Lab</span>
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
              {token ? (
                <>
                  {user && (
                    <Link to="/profile" className="flex items-center space-x-3 px-4 py-1.5 bg-slate-50 rounded-full border border-slate-100 hover:bg-slate-100 transition-all group">
                      {user.profile_picture ? (
                        <img src={user.profile_picture} alt={user.full_name || user.name} className="w-6 h-6 rounded-full border border-arclogi-primary/20 object-cover" />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-arclogi-primary/10 flex items-center justify-center text-[10px] font-bold text-arclogi-primary uppercase">
                          {(user.full_name || user.name || 'U').charAt(0)}
                        </div>
                      )}
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-gray-900 leading-none group-hover:text-arclogi-primary transition-colors">{user.full_name || user.name}</span>
                        <span className="text-[8px] font-black text-arclogi-primary uppercase tracking-tighter leading-none mt-0.5">{user.position || user.role}</span>
                      </div>
                    </Link>
                  )}
                  <Link
                    to="/admin"
                    className="ml-2 px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider text-cyan-600 bg-cyan-50 hover:bg-cyan-100 transition-all"
                  >
                    Command Deck
                  </Link>
                  <button
                    onClick={handleSignOut}
                    className="ml-2 px-6 py-2 rounded-full bg-red-50 text-red-600 text-xs font-bold uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all active:scale-95"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="flex items-center space-x-3 ml-6">
                  <Link
                    to="/signup"
                    className="px-6 py-2 rounded-full border border-gray-200 text-gray-900 text-xs font-bold uppercase tracking-widest hover:bg-slate-50 transition-all active:scale-95"
                  >
                    Register
                  </Link>
                  <Link
                    to="/login"
                    className="px-6 py-2 rounded-full bg-gray-900 text-white text-xs font-bold uppercase tracking-widest hover:bg-arclogi-primary transition-all active:scale-95"
                  >
                    Sign In
                  </Link>
                </div>
              )}
            </div>

            <div className="md:hidden flex items-center space-x-2">
              {!token && (
                <Link
                  to="/login"
                  className="px-4 py-1.5 rounded-full bg-gray-900 text-white text-[10px] font-bold uppercase tracking-widest hover:bg-arclogi-primary transition-all active:scale-95"
                >
                  Sign In
                </Link>
              )}
              <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-2 text-gray-500 hover:text-gray-900 bg-slate-50 rounded-xl border border-slate-100">
                {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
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
                {localStorage.getItem('arclogi_token') ? (
                  <div className="pt-6 border-t border-gray-100 space-y-4">
                    <Link 
                      to="/profile" 
                      onClick={() => setIsMenuOpen(false)} 
                      className="block w-full py-5 bg-slate-50 text-gray-900 text-center font-bold rounded-2xl border border-slate-100"
                    >
                      My Profile
                    </Link>
                    <Link 
                      to="/admin" 
                      onClick={() => setIsMenuOpen(false)} 
                      className="block w-full py-5 bg-cyan-600 text-white text-center font-bold rounded-2xl"
                    >
                      Command Deck
                    </Link>
                    <button 
                      onClick={handleSignOut}
                      className="block w-full py-5 bg-red-50 text-red-600 text-center font-bold rounded-2xl"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <div className="pt-6 border-t border-gray-100 space-y-4">
                    <Link 
                      to="/signup" 
                      onClick={() => setIsMenuOpen(false)} 
                      className="block w-full py-5 border border-gray-200 text-gray-900 text-center font-bold rounded-2xl"
                    >
                      Register
                    </Link>
                    <Link 
                      to="/login" 
                      onClick={() => setIsMenuOpen(false)} 
                      className="block w-full py-5 bg-gray-900 text-white text-center font-bold rounded-2xl"
                    >
                      Sign In
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-grow">
        {children}
      </main>

      {location.pathname !== '/admin' && (
        <footer className="py-12 px-4 border-t border-gray-100 bg-white">
          <div className="max-w-7xl mx-auto">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
                  <div className="col-span-1 md:col-span-2">
                      <Link to="/" className="flex items-center space-x-3 mb-4">
                          <ArclogiLogo />
                          <span className="text-xl font-bold tracking-tight text-gray-900">
                              <span className="text-[#0891B2] font-black text-sm uppercase tracking-[0.2em] drop-shadow-[0_0_5px_rgba(8,145,178,0.1)]">Lab</span>
                          </span>
                      </Link>
                      <p className="text-slate-500 max-w-sm text-sm leading-relaxed mb-6">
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
                      <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4">Contact</h4>
                      <ul className="space-y-3 text-sm font-medium text-slate-600">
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
                      <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4">Hours</h4>
                      <p className="text-sm font-bold text-slate-700 mb-1">Mon - Fri</p>
                      <p className="text-sm text-slate-500 mb-4">9:00 AM - 5:00 PM</p>
                  </div>
              </div>
              <div className="pt-8 border-t border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
                  <div className="flex flex-col items-center md:items-start gap-2">
                      <span className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                          © Developed by{' '}
                          <a href="https://www.arclogi.com" target="_blank" rel="noopener noreferrer" className="text-cyan-500 hover:text-cyan-400 transition-colors">
                              ArcLogi Pvt Ltd
                          </a>
                          . All rights reserved
                      </span>
                  </div>
                  <div className="flex space-x-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      <a href="https://www.arclogi.com/terms" target="_blank" rel="noopener noreferrer" className="hover:text-arclogi-primary transition-colors">Terms & Conditions</a>
                      <a href="https://www.arclogi.com/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-arclogi-primary transition-colors">Privacy Policy</a>
                  </div>
              </div>
          </div>
        </footer>
      )}
    </div>
  );
};
