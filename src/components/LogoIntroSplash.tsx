import React, {useCallback, useEffect, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {useLocation} from 'react-router-dom';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {isAdminPathname} from '../lib/adminRoute';

const LOGO_SRC = '/assets/aistudio/image_5cc226d6.png';

export const LogoIntroSplash: React.FC = () => {
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const {lang} = useLanguage();

  const shouldSkip = isAdminPathname(location.pathname) || Boolean(prefersReducedMotion);
  const [phase, setPhase] = useState<'hold' | 'split' | 'done'>(shouldSkip ? 'done' : 'hold');

  const dismiss = useCallback(() => {
    setPhase((prev) => (prev === 'done' ? 'done' : 'split'));
  }, []);

  useEffect(() => {
    if (shouldSkip) {
      setPhase('done');
      return;
    }

    const splitTimer = window.setTimeout(() => setPhase('split'), 780);
    const doneTimer = window.setTimeout(() => setPhase('done'), 1820);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        setPhase('done');
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(splitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shouldSkip]);

  // Prevent background scroll flash during the brief splash
  useEffect(() => {
    if (phase !== 'hold') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [phase]);

  if (phase === 'done') {
    return null;
  }

  const isSplitting = phase === 'split';

  return (
    <AnimatePresence>
      <div
        role="presentation"
        onClick={dismiss}
        className="fixed inset-0 z-[70] flex items-center justify-center overflow-hidden select-none cursor-pointer"
        aria-label={lang === 'ar' ? 'شاشة ترحيب الموقع' : 'Site welcome intro'}
      >
        {/* Left parting curtain */}
        <motion.div
          initial={{x: '0%'}}
          animate={isSplitting ? {x: '-102%'} : {x: '0%'}}
          transition={{duration: 0.92, ease: [0.76, 0, 0.24, 1]}}
          className="absolute inset-y-0 left-0 w-1/2 bg-[#070B18]"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_100%_50%,rgba(99,102,241,0.22),transparent_60%)]" />
          <div className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-[#22D3EE]/80 to-transparent" />
        </motion.div>

        {/* Right parting curtain */}
        <motion.div
          initial={{x: '0%'}}
          animate={isSplitting ? {x: '102%'} : {x: '0%'}}
          transition={{duration: 0.92, ease: [0.76, 0, 0.24, 1]}}
          className="absolute inset-y-0 right-0 w-1/2 bg-[#070B18]"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_50%,rgba(34,211,238,0.18),transparent_60%)]" />
          <div className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-[#6366F1]/80 to-transparent" />
        </motion.div>

        {/* Vertical center energy seam flash on split */}
        <motion.div
          initial={{scaleY: 0, opacity: 0}}
          animate={
            isSplitting
              ? {scaleY: [0.4, 1, 1], opacity: [0.9, 1, 0], scaleX: [1, 3, 0.5]}
              : {scaleY: 0.2, opacity: 0}
          }
          transition={{duration: 0.72, ease: 'easeOut'}}
          className="pointer-events-none relative z-10 h-full w-[3px] bg-gradient-to-b from-transparent via-[#22D3EE] to-transparent shadow-[0_0_28px_#22D3EE]"
        />

        {/* Centered split-open logo frame */}
        <div className="pointer-events-none absolute z-20 flex flex-col items-center gap-6">
          <div className="relative h-36 w-36 sm:h-44 sm:w-44">
            {/* Ambient radial halo */}
            <motion.div
              initial={{scale: 0.6, opacity: 0}}
              animate={
                isSplitting
                  ? {scale: 1.85, opacity: 0}
                  : {scale: [0.85, 1.08, 1], opacity: [0, 0.85, 0.7]}
              }
              transition={{duration: isSplitting ? 0.65 : 0.75, ease: [0.16, 1, 0.3, 1]}}
              className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.45),rgba(34,211,238,0.22),transparent_70%)] blur-xl"
            />

            {/* LEFT HALF of framed M logo */}
            <motion.div
              initial={{scale: 0.72, opacity: 0, x: -16, filter: 'blur(8px)'}}
              animate={
                isSplitting
                  ? {x: '-72vw', rotate: -10, scale: 1.12, opacity: 0}
                  : {scale: 1, opacity: 1, x: 0, rotate: 0, filter: 'blur(0px)'}
              }
              transition={
                isSplitting
                  ? {duration: 0.88, ease: [0.76, 0, 0.24, 1]}
                  : {duration: 0.56, ease: [0.16, 1, 0.3, 1]}
              }
              style={{clipPath: 'inset(0 50% 0 0)'}}
              className="absolute inset-0 flex items-center justify-center"
            >
              <div className="relative h-full w-full overflow-hidden rounded-[28px] p-[2px] bg-gradient-to-br from-[#22D3EE] via-[#6366F1] to-[#4F46E5] shadow-[0_0_40px_rgba(99,102,241,0.5)]">
                <div className="relative h-full w-full overflow-hidden rounded-[26px] bg-[#0B1020]">
                  <img
                    src={LOGO_SRC}
                    alt={SITE_CONFIG.name[lang]}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </motion.div>

            {/* RIGHT HALF of framed M logo */}
            <motion.div
              initial={{scale: 0.72, opacity: 0, x: 16, filter: 'blur(8px)'}}
              animate={
                isSplitting
                  ? {x: '72vw', rotate: 10, scale: 1.12, opacity: 0}
                  : {scale: 1, opacity: 1, x: 0, rotate: 0, filter: 'blur(0px)'}
              }
              transition={
                isSplitting
                  ? {duration: 0.88, ease: [0.76, 0, 0.24, 1]}
                  : {duration: 0.56, ease: [0.16, 1, 0.3, 1]}
              }
              style={{clipPath: 'inset(0 0 0 50%)'}}
              className="absolute inset-0 flex items-center justify-center"
            >
              <div className="relative h-full w-full overflow-hidden rounded-[28px] p-[2px] bg-gradient-to-br from-[#22D3EE] via-[#6366F1] to-[#4F46E5] shadow-[0_0_40px_rgba(34,211,238,0.45)]">
                <div className="relative h-full w-full overflow-hidden rounded-[26px] bg-[#0B1020]">
                  <img
                    src={LOGO_SRC}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </motion.div>

            {/* Rotating glowing corner ring while holding */}
            <motion.div
              initial={{opacity: 0, rotate: 0, scale: 0.9}}
              animate={
                isSplitting
                  ? {opacity: 0, scale: 1.65, rotate: 90}
                  : {opacity: 1, rotate: 360, scale: 1}
              }
              transition={
                isSplitting
                  ? {duration: 0.45}
                  : {rotate: {duration: 3.5, repeat: Infinity, ease: 'linear'}, opacity: {duration: 0.4}}
              }
              className="pointer-events-none absolute -inset-2.5 rounded-[34px] border border-dashed border-[#22D3EE]/50"
            />
          </div>

          {/* Kinetic brand title */}
          <motion.div
            initial={{opacity: 0, y: 14}}
            animate={isSplitting ? {opacity: 0, y: -12, scale: 0.96} : {opacity: 1, y: 0, scale: 1}}
            transition={{duration: isSplitting ? 0.36 : 0.48, delay: isSplitting ? 0 : 0.16}}
            className="text-center"
          >
            <p className="font-display text-2xl font-extrabold tracking-tight brand-gradient-text sm:text-3xl">
              {SITE_CONFIG.name[lang]}
            </p>
            <p className="mt-1 text-xs font-medium tracking-widest text-[#94A3B8] uppercase">
              {lang === 'ar' ? 'تطوير مواقع وتطبيقات ويب' : 'Web Developer'}
            </p>
          </motion.div>
        </div>

        {/* Subtle skip button */}
        {!isSplitting && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPhase('done');
            }}
            className="absolute bottom-6 z-30 rounded-full border border-[#6366F1]/30 bg-[#121A33]/70 px-4 py-1.5 text-[11px] font-medium text-[#CBD5E1] backdrop-blur-md transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
          >
            {lang === 'ar' ? 'تخطي' : 'Skip'}
          </button>
        )}
      </div>
    </AnimatePresence>
  );
};
