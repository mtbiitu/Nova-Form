import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, Menu, Search, Shield, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

export function NovaLogoMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M4 19V5L11.5 14.5V5H14.5V19L7 9.5V19H4Z" fill="#C8FF00" />
      <path d="M16.5 5H20V19H16.5V13.5L19 10.5V5Z" fill="#C8FF00" opacity="0.7" />
    </svg>
  );
}

const NAV_LINKS = [
  { label: 'Discover', to: '/' },
  { label: 'Shop', to: '/shop' },
  { label: 'Collections', to: '/shop?featured=1' },
  { label: 'Studio', to: '/studio' },
  { label: 'Journal', to: '/journal' },
];

export function Navbar() {
  const { cart, wishlist, setIsCartOpen, setIsSearchOpen } = useStore();
  const { user, isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const totalBagItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#07090B]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Brand Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-[#F5F7FA] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C8FF00] rounded-sm"
        >
          <NovaLogoMark />
          <span className="font-display font-bold tracking-[0.11em] sm:tracking-[0.16em] text-xs sm:text-base">
            NOVA <span className="text-[#C8FF00] font-normal">FORM</span>
          </span>
        </Link>

        {/* Center Navigation (Desktop) */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
          {NAV_LINKS.map((item) => {
            const isActive =
              item.to === '/'
                ? location.pathname === '/'
                : item.to.includes('?')
                  ? location.pathname + location.search === item.to
                  : location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.label}
                to={item.to}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#F5F7FA]' : 'text-[#A1A8B0] hover:text-[#F5F7FA]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#C8FF00]" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Open product search"
            className="hidden md:inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#101419] border border-white/15 text-xs text-[#A1A8B0] hover:text-[#F5F7FA] hover:border-white/30 transition whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Search className="w-3.5 h-3.5 text-[#A1A8B0]" />
            <span>Search objects...</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Open search"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-[#F5F7FA] hover:bg-white/5 transition"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <Link
            to="/wishlist"
            aria-label={`Wishlist (${wishlist.length} saved)`}
            className="hidden sm:inline-flex relative items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#F5F7FA] hover:bg-white/5 transition"
          >
            <Heart className="w-[18px] h-[18px]" />
            {wishlist.length > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-white/15 text-[#F5F7FA] text-[10px] font-mono-tabular font-semibold flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </Link>

          {isAdmin && (
            <Link
              to="/admin"
              aria-label="Admin dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#C8FF00]/40 text-[#C8FF00] text-xs font-medium hover:bg-[#C8FF00]/10 transition whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          )}

          <Link
            to={user ? '/account' : '/auth/signin'}
            aria-label={user ? 'Customer account' : 'Sign in'}
            className="hidden sm:inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#F5F7FA] hover:bg-white/5 transition"
          >
            <User className="w-[18px] h-[18px]" />
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={`Open shopping bag (${totalBagItems} items)`}
            className="relative inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#F5F7FA] hover:bg-white/5 transition"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C8FF00] text-[#07090B] text-[11px] font-mono-tabular font-bold flex items-center justify-center">
              {totalBagItems}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-[#F5F7FA] hover:bg-white/5 transition"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Navigation */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-white/10 bg-[#07090B] px-6 py-5 space-y-3"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-medium text-[#F5F7FA] hover:text-[#C8FF00] transition"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-white/10 flex flex-wrap gap-3">
              <Link
                to={user ? '/account' : '/auth/signin'}
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2 rounded-full bg-[#151A20] border border-white/15 text-sm text-[#F5F7FA]"
              >
                {user ? 'My Account' : 'Sign In'}
              </Link>
              <Link
                to="/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2 rounded-full bg-[#151A20] border border-white/15 text-sm text-[#F5F7FA]"
              >
                Wishlist ({wishlist.length})
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#C8FF00]/50 text-sm text-[#C8FF00]"
                >
                  Admin Console
                </Link>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
