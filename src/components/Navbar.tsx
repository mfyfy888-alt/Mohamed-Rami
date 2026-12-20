import React, {useEffect, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {Menu, X} from 'lucide-react';
import {AnimatePresence, motion} from 'framer-motion';
import {SITE_CONFIG, UI_TEXT} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {PWAInstallButton} from './PWAControls';

export const Navbar: React.FC = () => {
  const {lang, toggleLang} = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleAnchorClick = (hash: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({behavior: 'smooth'});
      }, 120);
      return;
    }
    document.getElementById(hash)?.scrollIntoView({behavior: 'smooth'});
  };

  const navItems = [
    {id: 'projects', label: UI_TEXT.nav.projects[lang]},
    {id: 'about', label: UI_TEXT.nav.about[lang]},
    {id: 'packages', label: UI_TEXT.nav.packages[lang]},
    {id: 'faq', label: UI_TEXT.nav.faq[lang]},
  ];

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'border-b border-[#6366F1]/20 bg-[#0B1020]/92 backdrop-blur-md'
          : 'border-b border-transparent bg-[#0B1020]/70 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          to="/"
          onClick={() => {
            if (location.pathname === '/') {
              window.scrollTo({top: 0, behavior: 'smooth'});
            }
          }}
          className="font-display text-lg font-bold tracking-tight brand-gradient-text whitespace-nowrap shrink-0 sm:text-xl"
        >
          {SITE_CONFIG.name[lang]}
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
          className="hidden items-center gap-6 md:flex lg:gap-7"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleAnchorClick(item.id)}
              className="group relative py-1 text-sm font-medium text-[#CBD5E1] transition-colors hover:text-[#818CF8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-0.5 h-px origin-center scale-x-0 bg-[#6366F1] transition-transform duration-200 group-hover:scale-x-100"
              />
            </button>
          ))}
        </nav>

        {/* Zone 3: Language switcher + single primary Contact action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={UI_TEXT.nav.switchLangLabel[lang]}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3 text-xs font-semibold text-[#818CF8] transition-colors hover:border-[#6366F1] hover:bg-[#1B2547] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {UI_TEXT.nav.switchLang[lang]}
          </button>

          <button
            type="button"
            onClick={() => handleAnchorClick('contact')}
            className="hidden h-9 items-center justify-center rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] transition-opacity hover:opacity-90 sm:inline-flex whitespace-nowrap shrink-0 cursor-pointer"
          >
            {UI_TEXT.nav.contact[lang]}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={lang === 'ar' ? 'فتح القائمة' : 'Toggle menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#121A33] text-[#F1F5F9] transition-colors hover:border-[#6366F1]/60 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{opacity: 0, y: -8}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -8}}
            transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
            className="border-b border-[#6366F1]/20 bg-[#0F162B] md:hidden"
          >
            <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAnchorClick(item.id)}
                  className="flex h-11 items-center rounded-lg px-3 text-start text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-[#1B2547] hover:text-[#818CF8] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleAnchorClick('contact')}
                className="mt-2 flex h-11 items-center justify-center rounded-lg brand-gradient-bg px-4 text-sm font-semibold text-[#F1F5F9] cursor-pointer"
              >
                {UI_TEXT.nav.contact[lang]}
              </button>
              <div className="pt-2">
                <PWAInstallButton fullWidth />
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
