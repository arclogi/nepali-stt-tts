import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { decodeUserFromToken, API_BASE_URL } from '../utils/config';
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
  // Avatar is no longer carried in the JWT (it bloated the token past proxy
  // header limits → Cloudflare 520). Fetch it from /auth/me instead.
  const [avatar, setAvatar] = React.useState('');
  React.useEffect(() => {
    if (!token) { setAvatar(''); return; }
    let cancelled = false;
    fetch(`${API_BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!cancelled && d) setAvatar(d.profile_picture || ''); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [token]);
  const ADMIN_ROLES = ['super_admin', 'model_trainer', 'researcher', 'staff'];
  const canAccessAdmin = !!user && ADMIN_ROLES.includes((user.role || '').toLowerCase());

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Workspace', path: '/dashboard' },
    ...(token ? [{ name: 'Tokens', path: '/tokens' }] : []),
    { name: 'Pricing', path: '/pricing' },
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
                    {(avatar || user.profile_picture) ? (
                      <img src={avatar || user.profile_picture} alt={user.full_name || user.name} className="h-7 w-7 rounded-full object-cover" />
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
                {canAccessAdmin && (
                  <Link to="/admin" className="carbon-button h-14 min-h-14 px-4">
                    Command Deck
                  </Link>
                )}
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
                    {canAccessAdmin && (
                      <Link to="/admin" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center bg-arclogi-primary px-4 text-sm font-semibold text-white">
                        Command Deck
                      </Link>
                    )}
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

      {location.pathname !== '/admin' && location.pathname !== '/dashboard' && (
        <footer className="border-t-2 border-arclogi-primary bg-[#f4f4f4]">
          <div className="carbon-container py-7 md:py-9">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex items-center gap-2.5">
                  <img src="/favicon.svg?v=10" alt="Gunj" className="h-6 w-6 object-contain" />
                  <span className="text-base font-semibold tracking-normal text-[#161616]">Gunj</span>
                </div>
                <span className="hidden h-3 w-px bg-[#c6c6c6] md:block" />
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 animate-pulse bg-arclogi-primary" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#525252]">
                    Neural speech online
                  </span>
                </div>
              </div>

              <nav className="flex flex-wrap justify-center gap-x-1 text-sm font-medium md:items-center md:gap-y-2">
                <Link
                  to="/api-docs"
                  className="py-1.5 px-2 text-center text-arclogi-primary transition-colors hover:text-[#000000] md:px-4 md:text-left"
                >
                  API Docs
                </Link>
                <span aria-hidden className="hidden h-3 w-px bg-[#c6c6c6] md:block" />
                <Link
                  to="/pricing"
                  className="py-1.5 px-2 text-center text-[#525252] transition-colors hover:text-arclogi-primary md:px-4 md:text-left"
                >
                  Pricing
                </Link>
                <span aria-hidden className="hidden h-3 w-px bg-[#c6c6c6] md:block" />
                <Link
                  to="/terms"
                  className="py-1.5 px-2 text-center text-[#525252] transition-colors hover:text-arclogi-primary md:px-4 md:text-left"
                >
                  Terms
                </Link>
                <span aria-hidden className="hidden h-3 w-px bg-[#c6c6c6] md:block" />
                <Link
                  to="/privacy"
                  className="py-1.5 px-2 text-center text-[#525252] transition-colors hover:text-arclogi-primary md:px-4 md:text-left"
                >
                  Privacy
                </Link>
                <span aria-hidden className="hidden h-3 w-px bg-[#c6c6c6] md:block" />
                <Link
                  to="/contact"
                  className="py-1.5 px-2 text-center text-[#525252] transition-colors hover:text-arclogi-primary md:px-4 md:text-left"
                >
                  Contact
                </Link>
              </nav>
            </div>

            <div className="mt-5 flex flex-col gap-2 border-t border-[#e0e0e0] pt-4 md:flex-row md:items-center md:justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#6f6f6f]">
                © {new Date().getFullYear()}{' '}
                <a
                  href="https://www.arclogi.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0caadc] transition-colors hover:text-[#08b0e8]"
                >
                  ArcLogi
                </a>{' '}
                · All rights reserved
              </span>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.32px] text-[#8d8d8d]">
                Neural speech intelligence for the Nepali language
              </span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};
