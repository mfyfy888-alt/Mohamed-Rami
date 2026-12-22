import React, {useEffect, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useScroll, useSpring} from 'framer-motion';
import {SITE_CONFIG, UI_TEXT} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useTheme} from '../context/ThemeContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {triggerCommandPalette} from './CommandPalette';
import {PWAInstallButton} from './PWAControls';

const LOGO_SRC = '/assets/aistudio/image_5cc226d6.png';

export const Navbar: React.FC = () => {
  const {lang, isRTL, toggleLang} = useLanguage();
  const {isDark, toggleTheme} = useTheme();
  const {user, openAuthModal, signOutClient} = useClientAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const NavArrow = isRTL ? ChevronLeft : ChevronRight;
  const {scrollYProgress} = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!accountOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [accountOpen]);

  const scrollToElement = (hash: string) => {
    const el = document.getElementById(hash);
    if (!el) return;
    const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 64;
    const y = el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;
    window.scrollTo({top: Math.max(0, y), behavior: 'smooth'});
    try {
      window.history.replaceState(null, '', `#${hash}`);
    } catch {
      // Ignore history API errors inside restricted frames
    }
  };

  const handleAnchorClick = (hash: string) => {
    const wasMobileOpen = mobileOpen;
    setMobileOpen(false);
    setAccountOpen(false);

    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        scrollToElement(hash);
      }, 320);
      return;
    }

    if (wasMobileOpen) {
      // Wait for the mobile drawer exit animation (240ms) inside sticky header to finish
      // so iOS Safari / Android Chrome do not cancel the smooth scroll.
      window.setTimeout(() => {
        scrollToElement(hash);
      }, 280);
      return;
    }

    scrollToElement(hash);
  };

  const navItems = [
    {id: 'projects', label: UI_TEXT.nav.projects[lang]},
    {id: 'about', label: UI_TEXT.nav.about[lang]},
    {id: 'packages', label: UI_TEXT.nav.packages[lang]},
    {id: 'faq', label: UI_TEXT.nav.faq[lang]},
  ];

  const userDisplayName =
    user?.displayName?.trim() || user?.email?.split('@')[0] || (lang === 'ar' ? 'حسابي' : 'Account');
  const firstWordName = userDisplayName.split(' ')[0];
  const userInitial = (userDisplayName[0] || 'U').toUpperCase();
  const showAvatar = Boolean(user?.photoURL && !avatarFailed);

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 ${
        scrolled
          ? 'border-b border-[#6366F1]/25 bg-[#0B1020]/94 shadow-lg shadow-black/25 backdrop-blur-xl'
          : 'border-b border-[#6366F1]/10 bg-[#0B1020]/75 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-6 sm:px-6 lg:px-8">
        {/* Zone 1: Logo + Brand wordmark */}
        <Link
          to="/"
          onClick={() => {
            if (location.pathname === '/') {
              window.scrollTo({top: 0, behavior: 'smooth'});
            }
          }}
          className="group flex items-center gap-2 whitespace-nowrap shrink-0 sm:gap-2.5"
        >
          <img
            src={LOGO_SRC}
            alt={SITE_CONFIG.name[lang]}
            className="h-8 w-8 rounded-full object-cover ring-1 ring-[#22D3EE]/55 shadow-[0_0_16px_rgba(34,211,238,0.28)] transition-transform duration-200 group-hover:scale-105 sm:h-10 sm:w-10"
          />
          <span className="font-display text-[14px] font-bold tracking-tight brand-gradient-text sm:text-xl">
            {SITE_CONFIG.name[lang]}
          </span>
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
          className="hidden items-center gap-5 md:flex lg:gap-7"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleAnchorClick(item.id)}
              className="group relative py-1 text-sm font-medium text-[#CBD5E1] transition-colors hover:text-[#22D3EE] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-0.5 h-px origin-center scale-x-0 bg-[#22D3EE] transition-transform duration-200 group-hover:scale-x-100"
              />
            </button>
          ))}
        </nav>

        {/* Zone 3: Language switcher + Top Gmail Sign-In / Account + Contact + Mobile menu */}
        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2.5">
          {user ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-expanded={accountOpen}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[#6366F1]/35 bg-[#121A33] ps-1.5 pe-2.5 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-[#22D3EE] cursor-pointer"
              >
                {showAvatar ? (
                  <img
                    src={user.photoURL || ''}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#4F46E5] text-[11px] font-bold text-white">
                    {userInitial}
                  </span>
                )}
                <span className="hidden max-w-[96px] truncate sm:inline">{firstWordName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              <AnimatePresence>
                {accountOpen && (
                  <motion.div
                    initial={{opacity: 0, y: 6, scale: 0.97}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: 4, scale: 0.97}}
                    transition={{duration: 0.16}}
                    className="absolute end-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33] p-2 shadow-2xl shadow-black/60 backdrop-blur-xl"
                  >
                    <div className="border-b border-[#6366F1]/20 px-3 py-2.5">
                      <p className="truncate text-sm font-bold text-[#F1F5F9]">
                        {userDisplayName}
                      </p>
                      <p dir="ltr" className="mt-0.5 truncate text-[11px] text-[#94A3B8]">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      to="/portal"
                      onClick={() => setAccountOpen(false)}
                      className="mt-1 flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#22D3EE] transition-colors hover:bg-[#1B2547]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'بوابتي وطلباتي' : 'Client Portal'}</span>
                      </span>
                      <NavArrow className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        handleAnchorClick('packages');
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#1B2547] hover:text-[#22D3EE] cursor-pointer"
                    >
                      <span>{UI_TEXT.nav.packages[lang]}</span>
                      <NavArrow className="h-3.5 w-3.5 text-[#64748B]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        void signOutClient();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-950/40 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                openAuthModal(
                  lang === 'ar'
                    ? 'سجّل الدخول للوصول إلى الباقات وحجز مشروعك بسهولة.'
                    : 'Sign in to unlock packages and book your project.',
                )
              }
              className="inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-full border border-[#6366F1]/45 bg-[#121A33]/90 p-0 text-[11px] font-semibold text-[#F1F5F9] shadow-[0_0_20px_-8px_rgba(99,102,241,0.55)] backdrop-blur-md transition-all hover:border-[#22D3EE] hover:bg-[#1B2547] hover:text-[#22D3EE] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer sm:w-auto sm:px-4 sm:text-xs"
              aria-label={lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
            >
              <LogIn className="h-4 w-4 shrink-0 text-[#22D3EE] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={triggerCommandPalette}
            aria-label={lang === 'ar' ? 'بحث سريع (Ctrl+K)' : 'Quick search (Ctrl+K)'}
            title="Ctrl + K"
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#6366F1]/30 bg-[#121A33] text-[#94A3B8] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] sm:inline-flex cursor-pointer"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              isDark
                ? lang === 'ar'
                  ? 'التبديل للوضع النهاري'
                  : 'Switch to light mode'
                : lang === 'ar'
                  ? 'التبديل للوضع الليلي'
                  : 'Switch to dark mode'
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#6366F1]/30 bg-[#121A33] text-[#94A3B8] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] shrink-0 cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label={UI_TEXT.nav.switchLangLabel[lang]}
            className="inline-flex h-9 items-center justify-center rounded-full border border-[#6366F1]/30 bg-[#121A33] px-2.5 text-[11px] font-semibold text-[#818CF8] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:text-xs"
          >
            {UI_TEXT.nav.switchLang[lang]}
          </button>

          <button
            type="button"
            onClick={() => handleAnchorClick('contact')}
            className="hidden h-9 items-center justify-center rounded-full brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] transition-opacity hover:opacity-90 lg:inline-flex whitespace-nowrap shrink-0 cursor-pointer"
          >
            {UI_TEXT.nav.contact[lang]}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={lang === 'ar' ? 'فتح القائمة' : 'Toggle menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#6366F1]/30 bg-[#121A33]/90 text-[#F1F5F9] transition-colors hover:border-[#22D3EE] shrink-0 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Modern Glassmorphic Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{opacity: 0, height: 0}}
            animate={{opacity: 1, height: 'auto'}}
            exit={{opacity: 0, height: 0}}
            transition={{duration: 0.24, ease: [0.16, 1, 0.3, 1]}}
            className="overflow-hidden border-b border-[#6366F1]/25 bg-[#0C1327]/96 backdrop-blur-2xl md:hidden"
          >
            <nav className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4">
              {/* Mobile Quick Search trigger (opens Command Palette) */}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  window.setTimeout(() => triggerCommandPalette(), 120);
                }}
                className="flex h-11 w-full items-center gap-2.5 rounded-2xl border border-[#22D3EE]/30 bg-[#121A33]/90 px-4 text-start text-xs font-medium text-[#94A3B8] transition-colors active:bg-[#1B2547] hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
              >
                <Search className="h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                <span>
                  {lang === 'ar' ? 'بحث سريع عن قسم أو مشروع...' : 'Quick search sections or projects...'}
                </span>
              </button>

              {/* Mobile Account Card */}
              {user ? (
                <div className="mb-1 flex items-center justify-between gap-3 rounded-2xl border border-[#6366F1]/30 bg-[#121A33] p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {showAvatar ? (
                      <img
                        src={user.photoURL || ''}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-[#22D3EE]/50"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-sm font-bold text-white">
                        {userInitial}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#F1F5F9]">
                        {userDisplayName}
                      </p>
                      <p dir="ltr" className="truncate text-xs text-[#94A3B8]">
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void signOutClient();
                    }}
                    aria-label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-500/35 bg-red-950/35 text-red-300 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal(
                      lang === 'ar'
                        ? 'سجّل الدخول للوصول إلى الباقات وحجز مشروعك.'
                        : 'Sign in to access packages and book your project.',
                    );
                  }}
                  className="mb-1 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#6366F1]/45 bg-[#121A33] px-4 text-sm font-semibold text-[#F1F5F9] shadow-[0_0_24px_-10px_rgba(34,211,238,0.45)] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
                >
                  <LogIn className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
                </button>
              )}

              <div className="overflow-hidden rounded-2xl border border-[#6366F1]/20 bg-[#121A33]/70">
                {navItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAnchorClick(item.id)}
                    className={`flex h-12 w-full items-center justify-between px-4 text-start text-sm font-medium text-[#E2E8F0] transition-colors active:bg-[#1B2547] hover:bg-[#1B2547] hover:text-[#22D3EE] cursor-pointer ${
                      idx > 0 ? 'border-t border-[#6366F1]/15' : ''
                    }`}
                  >
                    <span>{item.label}</span>
                    <NavArrow className="h-4 w-4 text-[#64748B]" />
                  </button>
                ))}
                <Link
                  to="/blog"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-12 w-full items-center justify-between border-t border-[#6366F1]/15 px-4 text-start text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-[#1B2547] hover:text-[#22D3EE]"
                >
                  <span>{lang === 'ar' ? 'المدونة والنصائح' : 'Blog'}</span>
                  <NavArrow className="h-4 w-4 text-[#64748B]" />
                </Link>
                <Link
                  to="/portal"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-12 w-full items-center justify-between border-t border-[#6366F1]/15 px-4 text-start text-sm font-medium text-[#22D3EE] transition-colors hover:bg-[#1B2547]"
                >
                  <span>{lang === 'ar' ? 'بوابة العميل' : 'Client Portal'}</span>
                  <NavArrow className="h-4 w-4" />
                </Link>
                <Link
                  to="/resume"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-12 w-full items-center justify-between border-t border-[#6366F1]/15 px-4 text-start text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-[#1B2547] hover:text-[#22D3EE]"
                >
                  <span>{lang === 'ar' ? 'الملف التعريفي (PDF)' : 'Portfolio PDF'}</span>
                  <NavArrow className="h-4 w-4 text-[#64748B]" />
                </Link>
              </div>

              <button
                type="button"
                onClick={() => handleAnchorClick('contact')}
                className="mt-1 flex h-12 items-center justify-center rounded-2xl brand-gradient-bg px-4 text-sm font-semibold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 cursor-pointer"
              >
                {UI_TEXT.nav.contact[lang]}
              </button>

              <div className="pt-1">
                <PWAInstallButton fullWidth />
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smooth scroll progress indicator (mobile + desktop) */}
      <motion.div
        aria-hidden="true"
        style={{
          scaleX: smoothProgress,
          transformOrigin: isRTL ? 'right center' : 'left center',
        }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#6366F1] via-[#818CF8] to-[#22D3EE]"
      />
    </header>
  );
};
