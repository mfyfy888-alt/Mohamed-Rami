import React, {Suspense, lazy, useEffect, useState} from 'react';
import {motion, useReducedMotion} from 'framer-motion';
import {ArrowDown, ArrowLeft, ArrowRight, ChevronDown} from 'lucide-react';
import {SITE_CONFIG, UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {AuroraBackground} from '../motion/AuroraBackground';
import {ParticleFieldCanvas} from '../motion/ParticleFieldCanvas';
import {RotatingTitle} from '../motion/RotatingTitle';
import {MagneticButton} from '../motion/MagneticButton';

const HeroScene3D = lazy(() => import('../motion/HeroScene3D'));

function HeroFallbackOrb() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-full w-full items-center justify-center"
    >
      <div
        className="hidden sm:block absolute h-64 w-64 rounded-full border border-[#6366F1]/20 lg:h-[21rem] lg:w-[21rem]"
      />
      <div
        className="h-36 w-36 rounded-full sm:h-60 sm:w-60 lg:h-72 lg:w-72"
        style={{
          background:
            'radial-gradient(circle at 32% 30%, rgba(34, 211, 238, 0.28), rgba(99, 102, 241, 0.2) 48%, rgba(18, 26, 51, 0.06) 78%)',
          border: '1px solid rgba(129, 140, 248, 0.24)',
          boxShadow:
            '0 0 60px rgba(99, 102, 241, 0.18), inset 0 0 28px rgba(34, 211, 238, 0.1)',
        }}
      />
      <div
        className="hidden sm:block absolute h-52 w-52 rounded-full border border-[#22D3EE]/22 lg:h-64 lg:w-64"
        style={{transform: 'rotate(24deg) scaleY(0.36)'}}
      />
    </div>
  );
}

export const HeroSection: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const [enable3D, setEnable3D] = useState(false);
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (prefersReducedMotion) {
      setEnable3D(false);
      return;
    }
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const memory = (navigator as unknown as {deviceMemory?: number}).deviceMemory ?? 4;
    setEnable3D(isDesktop && cores > 2 && memory > 2);
  }, [prefersReducedMotion]);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth'});
  };

  return (
    <section
      id="hero"
      className="relative flex min-h-[calc(100svh-4rem)] items-center overflow-hidden bg-[#0B1020] py-8 sm:py-16 lg:py-24"
    >
      <AuroraBackground />
      <ParticleFieldCanvas />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-12 lg:grid-cols-12">
          <div className="max-w-2xl lg:col-span-7">
            <motion.p
              initial={false}
              animate={{opacity: 1, y: 0}}
              className="text-xs font-medium tracking-wide text-[#22D3EE] sm:text-sm"
            >
              {UI_TEXT.hero.kicker[lang]}
            </motion.p>

            <motion.h1
              initial={false}
              animate={{opacity: 1, y: 0}}
              className="font-display mt-2.5 inline-block py-1 pb-2 pe-1 text-[2.1rem] font-bold leading-[1.42] tracking-normal text-[#F1F5F9] sm:mt-3.5 sm:text-5xl sm:leading-[1.3] ltr:tracking-tight lg:text-6xl"
            >
              {SITE_CONFIG.name[lang]}
            </motion.h1>

            <motion.div
              initial={false}
              animate={{opacity: 1, y: 0}}
              className="mt-1 text-lg sm:mt-2 sm:text-2xl lg:text-3xl"
            >
              <RotatingTitle lang={lang} />
            </motion.div>

            <motion.p
              initial={false}
              animate={{opacity: 1, y: 0}}
              className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#94A3B8] sm:mt-5 sm:text-lg"
            >
              {UI_TEXT.hero.intro[lang]}
            </motion.p>

            <motion.div
              initial={false}
              animate={{opacity: 1, y: 0}}
              className="mt-6 flex flex-col gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5"
            >
              <MagneticButton>
                <button
                  type="button"
                  onClick={() => scrollTo('custom-project')}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-bold text-[#F1F5F9] shadow-md shadow-[#6366F1]/25 transition-opacity hover:opacity-95 whitespace-nowrap cursor-pointer sm:w-auto sm:rounded-lg"
                >
                  <span>
                    {lang === 'ar' ? 'اطلب مشروعك أو السيستم الآن' : 'Request Website or System'}
                  </span>
                  <ArrowIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </MagneticButton>

              <MagneticButton>
                <button
                  type="button"
                  onClick={() => scrollTo('projects')}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#6366F1]/30 bg-transparent px-5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:border-[#22D3EE]/60 hover:text-[#22D3EE] whitespace-nowrap cursor-pointer sm:w-auto sm:rounded-lg"
                >
                  <span>{UI_TEXT.hero.ctaPrimary[lang]}</span>
                  <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </MagneticButton>
            </motion.div>

            <motion.p
              initial={false}
              animate={{opacity: 1}}
              className="mt-4 text-xs leading-relaxed font-medium text-[#94A3B8]"
            >
              {lang === 'ar'
                ? 'مواقع ويب · سيستم عيادات · إدارة طلاب · مطاعم · مخازن ومبيعات'
                : 'Websites · Clinic Systems · Student Systems · Restaurant POS · Inventory'}
            </motion.p>
          </div>

          {/* Right/End visual: Lazy-loaded Three.js 3D object on desktop, calm subtle orb on mobile */}
          <motion.div
            initial={false}
            animate={{opacity: 1, scale: 1}}
            className="mx-auto aspect-square w-full max-w-[180px] sm:max-w-[300px] lg:col-span-5 lg:max-w-[420px]"
          >
            {enable3D ? (
              <Suspense fallback={<HeroFallbackOrb />}>
                <HeroScene3D />
              </Suspense>
            ) : (
              <HeroFallbackOrb />
            )}
          </motion.div>
        </div>
      </div>

      {/* Minimalist static scroll cue */}
      <button
        type="button"
        onClick={() => scrollTo('projects')}
        aria-label={lang === 'ar' ? 'انتقل إلى المشاريع' : 'Scroll to projects'}
        className="group absolute bottom-5 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 text-[11px] font-medium text-[#94A3B8] transition-colors hover:text-[#22D3EE] cursor-pointer sm:flex"
      >
        <span>{lang === 'ar' ? 'استكشف الأعمال' : 'Explore'}</span>
        <ChevronDown
          className="h-4 w-4 text-[#22D3EE] transition-transform duration-200 group-hover:translate-y-0.5"
          aria-hidden="true"
        />
      </button>
    </section>
  );
};
