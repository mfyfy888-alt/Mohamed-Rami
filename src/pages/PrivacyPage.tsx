import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight} from 'lucide-react';
import {SITE_CONFIG, UI_TEXT} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSEO} from '../hooks/useSEO';

export const PrivacyPage: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  useSEO({
    title: `${UI_TEXT.privacy.title[lang]} | ${SITE_CONFIG.name[lang]}`,
    description: UI_TEXT.privacy.sections[1].body[lang],
    lang,
    path: '/privacy',
  });

  return (
    <section className="bg-[#0B1020] py-16 lg:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6366F1] transition-colors hover:text-[#818CF8]"
        >
          <BackArrow className="h-4 w-4" aria-hidden="true" />
          <span>{UI_TEXT.nav.backHome[lang]}</span>
        </Link>

        <h1 className="font-display mt-6 text-3xl font-bold text-[#F1F5F9] sm:text-4xl">
          {UI_TEXT.privacy.title[lang]}
        </h1>
        <p className="mt-2 text-sm text-[#94A3B8]">{UI_TEXT.privacy.updated[lang]}</p>

        <div className="theme-divider my-8" />

        <div className="space-y-8">
          {UI_TEXT.privacy.sections.map((section, idx) => (
            <div key={idx}>
              <h2 className="text-lg font-semibold text-[#818CF8]">
                {section.heading[lang]}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                {section.body[lang]}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PrivacyPage;
