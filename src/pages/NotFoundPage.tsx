import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight} from 'lucide-react';
import {SITE_CONFIG, UI_TEXT} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSEO} from '../hooks/useSEO';

export const NotFoundPage: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  useSEO({
    title: `404 | ${SITE_CONFIG.name[lang]}`,
    description: UI_TEXT.notFound.description[lang],
    lang,
    path: '/404',
  });

  return (
    <section className="flex min-h-[75svh] items-center justify-center bg-[#0B1020] px-4 py-20">
      <div className="theme-card w-full max-w-lg rounded-2xl p-10 text-center">
        <p className="font-display text-sm font-semibold brand-gradient-text">
          {SITE_CONFIG.name[lang]}
        </p>
        <p className="font-display mt-3 text-7xl font-bold brand-gradient-text tabular-nums sm:text-8xl">
          {UI_TEXT.notFound.code}
        </p>
        <h1 className="mt-4 text-2xl font-bold text-[#F1F5F9]">
          {UI_TEXT.notFound.title[lang]}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
          {UI_TEXT.notFound.description[lang]}
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-7 text-sm font-semibold text-[#F1F5F9] transition-opacity hover:opacity-90"
        >
          <BackArrow className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{UI_TEXT.notFound.cta[lang]}</span>
        </Link>
      </div>
    </section>
  );
};

export default NotFoundPage;
