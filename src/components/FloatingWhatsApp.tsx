import React from 'react';
import {useLocation} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {WhatsAppIcon} from './SocialIcons';
import {isAdminPathname} from '../lib/adminRoute';

export const FloatingWhatsApp: React.FC = () => {
  const {lang} = useLanguage();
  const {settings, buildDynamicWhatsAppUrl} = useSiteData();
  const {pathname} = useLocation();

  // Hide floating WhatsApp button inside the private /admin dashboard
  if (isAdminPathname(pathname)) {
    return null;
  }

  const whatsappUrl = buildDynamicWhatsAppUrl(
    settings.contact.defaultWhatsappMessage[lang],
  );

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={lang === 'ar' ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'}
      title={lang === 'ar' ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'}
      className="whatsapp-float-attn fixed bottom-5 end-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-[#0B1020] shadow-lg shadow-black/50 transition-transform duration-200 hover:scale-105 hover:bg-[#1DA851] focus-visible:outline-[#818CF8] sm:h-13 sm:w-auto sm:gap-2 sm:px-5"
    >
      <WhatsAppIcon className="h-6 w-6 shrink-0" />
      <span className="hidden text-sm font-semibold whitespace-nowrap sm:inline">
        {lang === 'ar' ? 'واتساب' : 'WhatsApp'}
      </span>
    </a>
  );
};
