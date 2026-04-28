import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { decodeUserFromToken } from '../utils/config';
import type { DecodedUser } from '../utils/config';

const GunjLogo = () => (
  <div className="flex h-12 items-center gap-3">
    <img src="/favicon.svg?v=10" alt="Gunj Logo" className="h-9 w-9 object-contain" />
    <div className="leading-none">
      <div className="text-base font-semibold tracking-normal text-white">Gunj</div>
      <div className="mt-1 text-[11px] font-normal tracking-[0.32px] text-[#c6c6c6]">Nepali speech AI</div>
    </div>
  </div>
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
    <div className="min-h-screen bg-arclogi-background text-arclogi-text selection:bg-arclogi-primary/20">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[#393939] bg-[#161616]">
        <nav className="carbon-container flex min-h-14 items-center justify-between">
          <Link to="/" className="flex items-center">
            <GunjLogo />
          </Link>

          <div className="hidden items-stretch md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={clsx(
                  "flex h-14 items-center border-b-2 px-5 text-sm font-normal text-[#c6c6c6] transition-colors hover:text-white",
                  location.pathname === link.path ? "border-arclogi-primary text-white" : "border-transparent"
                )}
              >
                {link.name}
              </Link>
            ))}
          </div>

          <div className="hidden items-center md:flex">
            {token ? (
              <>
                {user && (
                  <Link to="/profile" className="flex h-14 items-center gap-3 border-l border-[#393939] px-4 text-left transition-colors hover:bg-[#262626]">
                    {user.profile_picture ? (
                      <img src={user.profile_picture} alt={user.full_name || user.name} className="h-7 w-7 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#393939] text-xs font-semibold text-white">
                        {(user.full_name || user.name || 'U').charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="max-w-32 truncate text-xs font-semibold text-white">{user.full_name || user.name}</div>
                      <div className="text-[11px] font-normal tracking-[0.32px] text-[#c6c6c6]">{user.position || user.role}</div>
                    </div>
                  </Link>
                )}
                <Link to="/admin" className="carbon-button h-14 min-h-14 px-4">
                  Command Deck
                </Link>
                <button
                  onClick={handleSignOut}
                  className="h-14 border-l border-[#393939] px-4 text-sm font-semibold text-[#ffb3b8] transition-colors hover:bg-[#262626] hover:text-white"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex h-14 items-center border-l border-[#393939]">
                <Link to="/signup" className="flex h-full items-center justify-center px-6 text-sm font-semibold text-[#78a9ff] transition-colors hover:bg-[#262626] hover:text-white">
                  Register
                </Link>
                <Link to="/login" className="flex h-full items-center justify-center border-l border-[#393939] bg-arclogi-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-arclogi-primary/80">
                  Sign in
                </Link>
              </div>
            )}
          </div>

          <div className="flex items-center md:hidden">
            {!token && (
              <Link to="/login" className="carbon-button mr-2 min-h-10 px-3 py-2 text-xs">
                Sign in
              </Link>
            )}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="flex h-12 w-12 items-center justify-center border-l border-[#393939] text-white"
              aria-label="Toggle navigation"
            >
              {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {isMenuOpen && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="border-t border-[#393939] bg-[#161616] md:hidden">
              <div className="carbon-container py-2">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMenuOpen(false)}
                    className={clsx(
                      "flex h-12 items-center border-l-2 px-4 text-sm",
                      location.pathname === link.path ? "border-arclogi-primary bg-[#262626] text-white" : "border-transparent text-[#c6c6c6]"
                    )}
                  >
                    {link.name}
                  </Link>
                ))}
                {localStorage.getItem('arclogi_token') ? (
                  <div className="mt-2 border-t border-[#393939] pt-2">
                    <Link to="/profile" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center px-4 text-sm text-[#c6c6c6]">
                      My profile
                    </Link>
                    <Link to="/admin" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center bg-arclogi-primary px-4 text-sm font-semibold text-white">
                      Command Deck
                    </Link>
                    <button onClick={handleSignOut} className="flex h-12 w-full items-center px-4 text-left text-sm text-[#ffb3b8]">
                      Sign out
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 border-t border-[#393939] pt-2">
                    <Link to="/signup" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center px-4 text-sm text-[#c6c6c6]">
                      Register
                    </Link>
                    <Link to="/login" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center bg-arclogi-primary px-4 text-sm font-semibold text-white">
                      Sign in
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="min-h-screen pt-14">
        {children}
      </main>

      {location.pathname !== '/admin' && (
        <footer className="border-t border-[#e0e0e0] bg-[#f4f4f4]">
          <div className="carbon-container py-8 md:py-10">
            <div className="grid gap-8 md:grid-cols-12">
              <div className="md:col-span-5">
                <div className="mb-3 flex items-center gap-2.5">
                  <img src="/favicon.svg?v=10" alt="Gunj" className="h-6 w-6 object-contain" />
                  <span className="text-sm font-semibold text-[#161616]">Gunj</span>
                  <span className="carbon-label">by ArcLogi</span>
                </div>
                <p className="max-w-sm text-sm leading-6 text-[#525252]">
                  Nepali speech intelligence platform for high-fidelity ASR, TTS, and model operations.
                </p>
              </div>

              <div className="md:col-span-3 md:col-start-7">
                <p className="carbon-label mb-3">Product</p>
                <nav className="flex flex-col gap-2.5">
                  <Link to="/" className="text-sm text-[#525252] transition-colors hover:text-arclogi-primary">Home</Link>
                  <Link to="/dashboard" className="text-sm text-[#525252] transition-colors hover:text-arclogi-primary">Workspace</Link>
                  <Link to="/contact" className="text-sm text-[#525252] transition-colors hover:text-arclogi-primary">Contact</Link>
                </nav>
              </div>

              <div className="md:col-span-3 md:col-start-10">
                <p className="carbon-label mb-3">Legal & Dev</p>
                <nav className="flex flex-col gap-2.5">
                  <Link to="/api-docs" className="text-sm text-arclogi-primary transition-colors hover:text-arclogi-secondary">API Docs</Link>
                  <Link to="/terms" className="text-sm text-[#525252] transition-colors hover:text-arclogi-primary">Terms</Link>
                  <Link to="/privacy" className="text-sm text-[#525252] transition-colors hover:text-arclogi-primary">Privacy</Link>
                </nav>
              </div>
            </div>

            <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-[#e0e0e0] pt-5 md:flex-row md:items-center">
              <span className="font-mono text-[11px] uppercase tracking-[0.32px] text-[#8d8d8d]">
                © {new Date().getFullYear()}{' '}
                <a href="https://www.arclogi.com" target="_blank" rel="noopener noreferrer" className="text-arclogi-primary transition-colors hover:text-arclogi-secondary">
                  ArcLogi
                </a>
                {' '}· Sanepa, Lalitpur, Nepal
              </span>
              <div className="flex gap-px border border-[#e0e0e0] bg-[#e0e0e0]">
                {(['ASR', 'TTS', 'MLOps'] as const).map((s) => (
                  <span key={s} className="bg-white px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.32px] text-[#525252]">{s}</span>
                ))}
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};
