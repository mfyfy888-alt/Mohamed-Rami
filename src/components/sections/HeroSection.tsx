import React, {Suspense, lazy, useEffect, useState} from 'react';
import {motion, useReducedMotion} from 'framer-motion';
import {ArrowDown, ArrowLeft, ArrowRight} from 'lucide-react';
import {SITE_CONFIG, UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {AuroraBackground} from '../motion/AuroraBackground';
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
        className="h-48 w-48 rounded-full sm:h-72 sm:w-72 lg:h-80 lg:w-80"
        style={{
          background:
            'radial-gradient(circle at 35% 35%, rgba(34, 211, 238, 0.35), rgba(99, 102, 241, 0.25) 48%, rgba(18, 26, 51, 0.05) 75%)',
          border: '1px solid rgba(129, 140, 248, 0.25)',
          boxShadow: '0 0 80px rgba(99, 102, 241, 0.28)',
        }}
      />
      <div
        className="absolute h-40 w-40 rounded-full border border-[#22D3EE]/30 sm:h-56 sm:w-56 lg:h-64 lg:w-64"
        style={{transform: 'rotate(28deg) scaleY(0.42)'}}
      />
      <div
        className="absolute h-40 w-40 rounded-full border border-[#818CF8]/30 sm:h-56 sm:w-56 lg:h-64 lg:w-64"
        style={{transform: 'rotate(-32deg) scaleY(0.42)'}}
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
      className="relative flex min-h-[calc(100svh-4rem)] items-center overflow-hidden bg-[#0B1020] py-10 sm:py-16 lg:py-24"
    >
      <AuroraBackground />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-12">
          <div className="max-w-2xl lg:col-span-7">
            <motion.p
              initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.5, ease: [0.16, 1, 0.3, 1]}}
              className="text-xs font-medium tracking-wide text-[#22D3EE] sm:text-sm"
            >
              {UI_TEXT.hero.kicker[lang]}
            </motion.p>

            <motion.h1
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.06, ease: [0.16, 1, 0.3, 1]}}
              className="font-display mt-4 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#F1F5F9] sm:text-5xl lg:text-6xl"
            >
              {SITE_CONFIG.name[lang]}
            </motion.h1>

            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.12, ease: [0.16, 1, 0.3, 1]}}
              className="mt-3 text-xl sm:text-2xl lg:text-3xl"
            >
              <RotatingTitle lang={lang} />
            </motion.div>

            <motion.p
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1]}}
              className="mt-6 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg"
            >
              {UI_TEXT.hero.intro[lang]}
            </motion.p>

            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.24, ease: [0.16, 1, 0.3, 1]}}
              className="mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4"
            >
              <MagneticButton>
                <button
                  type="button"
                  onClick={() => scrollTo('projects')}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 transition-opacity hover:opacity-92 whitespace-nowrap cursor-pointer sm:w-auto sm:rounded-lg"
                >
                  <span>{UI_TEXT.hero.ctaPrimary[lang]}</span>
                  <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </MagneticButton>

              <MagneticButton>
                <button
                  type="button"
                  onClick={() => scrollTo('contact')}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#6366F1]/45 bg-[#121A33] px-6 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] whitespace-nowrap cursor-pointer sm:w-auto sm:rounded-lg"
                >
                  <span>{UI_TEXT.hero.ctaSecondary[lang]}</span>
                  <ArrowIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </MagneticButton>
            </motion.div>
          </div>

          {/* Right/End visual: Lazy-loaded Three.js 3D object on desktop, static gradient orb on mobile/low-power */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, scale: 0.94}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.7, delay: 0.15, ease: [0.16, 1, 0.3, 1]}}
            className="mx-auto aspect-square w-full max-w-[240px] sm:max-w-[340px] lg:col-span-5 lg:max-w-[440px]"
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
    </section>
  );
};
