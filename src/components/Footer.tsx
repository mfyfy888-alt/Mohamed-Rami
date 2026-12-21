import React from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {SITE_CONFIG, UI_TEXT} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {FacebookIcon, WhatsAppIcon} from './SocialIcons';
import {PWAInstallButton} from './PWAControls';

export const Footer: React.FC = () => {
  const {lang} = useLanguage();
  const {settings, buildDynamicWhatsAppUrl} = useSiteData();
  const location = useLocation();
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const scrollToElement = (hash: string) => {
    const el = document.getElementById(hash);
    if (!el) return;
    const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 64;
    const y = el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;
    window.scrollTo({top: Math.max(0, y), behavior: 'smooth'});
    try {
      window.history.replaceState(null, '', `#${hash}`);
    } catch {
      // Ignore history errors
    }
  };

  const handleAnchorClick = (hash: string) => {
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        scrollToElement(hash);
      }, 320);
      return;
    }
    scrollToElement(hash);
  };

  const whatsappUrl = buildDynamicWhatsAppUrl(
    settings.contact.defaultWhatsappMessage[lang],
  );
  const phoneHref = `tel:${settings.contact.phoneDisplay.replace(/[^\d+]/g, '')}`;

  return (
    <footer className="border-t border-[#6366F1]/18 bg-[#0B1020]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Link to="/" className="inline-flex items-center gap-3">
              <img
                src="/assets/aistudio/image_5cc226d6.png"
                alt={SITE_CONFIG.name[lang]}
                className="h-10 w-10 rounded-full object-cover ring-1 ring-[#22D3EE]/50 shadow-[0_0_16px_rgba(34,211,238,0.25)]"
              />
              <span className="font-display text-2xl font-bold brand-gradient-text">
                {SITE_CONFIG.name[lang]}
              </span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
              {UI_TEXT.footer.tagline[lang]}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#121A33] text-[#25D366] transition-colors hover:border-[#25D366]"
              >
                <WhatsAppIcon className="h-5 w-5" />
              </a>
              <a
                href={settings.contact.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#121A33] text-[#818CF8] transition-colors hover:border-[#6366F1]"
              >
                <FacebookIcon className="h-5 w-5" />
              </a>
              <PWAInstallButton />
            </div>
          </div>

          <div className="flex flex-wrap gap-x-10 gap-y-6">
            <div className="flex flex-col gap-2.5 text-sm">
              <button
                type="button"
                onClick={() => handleAnchorClick('projects')}
                className="text-start text-[#94A3B8] transition-colors hover:text-[#818CF8] cursor-pointer"
              >
                {UI_TEXT.nav.projects[lang]}
              </button>
              <button
                type="button"
                onClick={() => handleAnchorClick('about')}
                className="text-start text-[#94A3B8] transition-colors hover:text-[#818CF8] cursor-pointer"
              >
                {UI_TEXT.nav.about[lang]}
              </button>
              <Link
                to="/blog"
                className="text-[#94A3B8] transition-colors hover:text-[#818CF8]"
              >
                {lang === 'ar' ? 'المدونة التقنية' : 'Blog'}
              </Link>
            </div>
            <div className="flex flex-col gap-2.5 text-sm">
              <button
                type="button"
                onClick={() => handleAnchorClick('packages')}
                className="text-start text-[#94A3B8] transition-colors hover:text-[#818CF8] cursor-pointer"
              >
                {UI_TEXT.nav.packages[lang]}
              </button>
              <Link
                to="/portal"
                className="text-[#94A3B8] transition-colors hover:text-[#22D3EE]"
              >
                {lang === 'ar' ? 'بوابة العميل' : 'Client Portal'}
              </Link>
              <Link
                to="/resume"
                className="text-[#94A3B8] transition-colors hover:text-[#818CF8]"
              >
                {lang === 'ar' ? 'الملف التعريفي PDF' : 'Portfolio PDF'}
              </Link>
              <button
                type="button"
                onClick={() => handleAnchorClick('faq')}
                className="text-start text-[#94A3B8] transition-colors hover:text-[#818CF8] cursor-pointer"
              >
                {UI_TEXT.nav.faq[lang]}
              </button>
              <Link
                to="/privacy"
                className="text-[#94A3B8] transition-colors hover:text-[#818CF8]"
              >
                {UI_TEXT.nav.privacy[lang]}
              </Link>
            </div>
          </div>
        </div>

        <div className="theme-divider my-8" />

        <div className="flex flex-col items-start justify-between gap-2 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
          <p className="tabular-nums">
            © {currentYear} {SITE_CONFIG.name[lang]}. {UI_TEXT.footer.rights[lang]}
          </p>
          <a
            href={phoneHref}
            dir="ltr"
            className="tabular-nums transition-colors hover:text-[#818CF8]"
          >
            {settings.contact.phoneDisplay}
          </a>
        </div>
      </div>
    </footer>
  );
};
