import React, {useEffect, useState} from 'react';
import {useLocation} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';

interface SectionDef {
  id: string;
  ar: string;
  en: string;
}

const HOME_SECTIONS: SectionDef[] = [
  {id: 'hero', ar: 'البداية', en: 'Top'},
  {id: 'projects', ar: 'الأعمال', en: 'Projects'},
  {id: 'craft', ar: 'المقارنة', en: 'Showcase'},
  {id: 'about', ar: 'عني', en: 'About'},
  {id: 'packages', ar: 'الباقات', en: 'Packages'},
  {id: 'calculator', ar: 'حساب تكلفة المشروع', en: 'Project Cost'},
  {id: 'faq', ar: 'الأسئلة', en: 'FAQ'},
  {id: 'contact', ar: 'تواصل', en: 'Contact'},
];

export const SectionNavDots: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const location = useLocation();
  const [activeId, setActiveId] = useState<string>('hero');
  const [availableIds, setAvailableIds] = useState<string[]>([]);

  useEffect(() => {
    if (location.pathname !== '/') {
      setAvailableIds([]);
      return;
    }

    const detect = () => {
      const present = HOME_SECTIONS.filter((s) => document.getElementById(s.id)).map((s) => s.id);
      setAvailableIds(present);
    };

    detect();
    const timer = window.setTimeout(detect, 500);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {rootMargin: '-28% 0px -42% 0px', threshold: [0.1, 0.35, 0.6]},
    );

    HOME_SECTIONS.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    });

    const onScrollTop = () => {
      if (window.scrollY < 160) setActiveId('hero');
    };
    window.addEventListener('scroll', onScrollTop, {passive: true});

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('scroll', onScrollTop);
    };
  }, [location.pathname]);

  if (location.pathname !== '/' || availableIds.length < 3) return null;

  const sections = HOME_SECTIONS.filter((s) => availableIds.includes(s.id));

  const scrollTo = (id: string) => {
    if (id === 'hero') {
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }
    const el = document.getElementById(id);
    if (!el) return;
    const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 64;
    const y = el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;
    window.scrollTo({top: Math.max(0, y), behavior: 'smooth'});
  };

  return (
    <>
      {/* Desktop Vertical Dots Rail */}
      <nav
        aria-label={lang === 'ar' ? 'مؤشر أقسام الصفحة' : 'Section navigation'}
        className={`no-print fixed top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-3 xl:flex ${
          isRTL ? 'left-4' : 'right-4'
        }`}
      >
        {sections.map((sec) => {
          const isActive = activeId === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollTo(sec.id)}
              aria-label={sec[lang]}
              aria-current={isActive ? 'location' : undefined}
              className="group relative flex h-5 w-5 items-center justify-center cursor-pointer"
            >
              <span
                className={`block rounded-full transition-all duration-200 ${
                  isActive
                    ? 'h-3 w-3 bg-[#22D3EE] shadow-[0_0_12px_rgba(34,211,238,0.85)]'
                    : 'h-2 w-2 bg-[#6366F1]/45 group-hover:h-2.5 group-hover:w-2.5 group-hover:bg-[#818CF8]'
                }`}
              />
              <span
                className={`pointer-events-none absolute whitespace-nowrap rounded-md border border-[#6366F1]/30 bg-[#121A33] px-2 py-0.5 text-[11px] font-medium text-[#F1F5F9] opacity-0 shadow-lg transition-all duration-150 group-hover:opacity-100 ${
                  isRTL
                    ? 'left-7 translate-x-1 group-hover:translate-x-0'
                    : 'right-7 -translate-x-1 group-hover:translate-x-0'
                }`}
              >
                {sec[lang]}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
