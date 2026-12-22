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
        className="orbital-ring absolute h-52 w-52 rounded-full border border-dashed border-[#22D3EE]/35 sm:h-76 sm:w-76 lg:h-[22rem] lg:w-[22rem]"
      />
      <div
        className="h-44 w-44 rounded-full sm:h-68 sm:w-68 lg:h-76 lg:w-76"
        style={{
          background:
            'radial-gradient(circle at 32% 30%, rgba(34, 211, 238, 0.42), rgba(99, 102, 241, 0.28) 46%, rgba(18, 26, 51, 0.08) 76%)',
          border: '1px solid rgba(129, 140, 248, 0.35)',
          boxShadow:
            '0 0 90px rgba(99, 102, 241, 0.34), inset 0 0 42px rgba(34, 211, 238, 0.18)',
        }}
      />
      <div
        className="absolute h-40 w-40 rounded-full border border-[#22D3EE]/35 sm:h-60 sm:w-60 lg:h-68 lg:w-68"
        style={{transform: 'rotate(28deg) scaleY(0.38)'}}
      />
      <div
        className="absolute h-40 w-40 rounded-full border border-[#818CF8]/35 sm:h-60 sm:w-60 lg:h-68 lg:w-68"
        style={{transform: 'rotate(-32deg) scaleY(0.38)'}}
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
      <ParticleFieldCanvas />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-12">
          <div className="max-w-2xl lg:col-span-7">
            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span>{lang === 'ar' ? 'متاح لمشاريع جديدة' : 'Available for new projects'}</span>
              </span>
              <span aria-hidden="true" className="text-[#6366F1]/50">·</span>
              <p className="font-medium tracking-wide text-[#22D3EE]">
                {UI_TEXT.hero.kicker[lang]}
              </p>
            </motion.div>

            <motion.h1
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.06, ease: [0.16, 1, 0.3, 1]}}
              className="font-display hero-sheen-text mt-3.5 text-balance text-4xl font-bold leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl"
            >
              {SITE_CONFIG.name[lang]}
            </motion.h1>

            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.12, ease: [0.16, 1, 0.3, 1]}}
              className="mt-2.5 text-xl sm:text-2xl lg:text-3xl"
            >
              <RotatingTitle lang={lang} />
            </motion.div>

            <motion.p
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1]}}
              className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg"
            >
              {UI_TEXT.hero.intro[lang]}
            </motion.p>

            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.55, delay: 0.24, ease: [0.16, 1, 0.3, 1]}}
              className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5"
            >
              <MagneticButton>
                <button
                  type="button"
                  onClick={() => scrollTo('contact')}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/30 transition-all hover:opacity-95 whitespace-nowrap cursor-pointer sm:w-auto sm:rounded-lg"
                >
                  <span>{UI_TEXT.hero.ctaSecondary[lang]}</span>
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
              initial={prefersReducedMotion ? false : {opacity: 0}}
              animate={{opacity: 1}}
              transition={{duration: 0.5, delay: 0.34}}
              className="mt-4 text-xs font-medium text-[#94A3B8]"
            >
              {lang === 'ar'
                ? 'استشارة مبدئية مجانية · رد سريع وتواصل مباشر بدون وسطاء'
                : 'Free initial consultation · Fast direct response'}
            </motion.p>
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

      {/* Minimalist interactive scroll cue */}
      <motion.button
        type="button"
        onClick={() => scrollTo('projects')}
        initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
        animate={{opacity: 1, y: 0}}
        transition={{delay: 0.65, duration: 0.5}}
        aria-label={lang === 'ar' ? 'انتقل إلى المشاريع' : 'Scroll to projects'}
        className="absolute bottom-5 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 text-[11px] font-medium text-[#94A3B8] transition-colors hover:text-[#22D3EE] cursor-pointer sm:flex"
      >
        <span>{lang === 'ar' ? 'استكشف الأعمال' : 'Explore'}</span>
        <motion.span
          animate={prefersReducedMotion ? undefined : {y: [0, 5, 0]}}
          transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
        >
          <ChevronDown className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
        </motion.span>
      </motion.button>
    </section>
  );
};
