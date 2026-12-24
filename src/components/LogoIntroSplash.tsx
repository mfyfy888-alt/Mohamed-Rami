import React, {useCallback, useEffect, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {ChevronDown} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';

const LOGO_SRC = '/assets/aistudio/image_5cc226d6.png';
const SPLASH_SESSION_KEY = 'mr_intro_splash_seen_v2';

type SplashPhase = 'idle' | 'splitting' | 'done';

export const LogoIntroSplash: React.FC = () => {
  const {lang} = useLanguage();
  const prefersReducedMotion = useReducedMotion();

  const [phase, setPhase] = useState<SplashPhase>(() => {
    if (typeof window === 'undefined') return 'done';
    try {
      return window.sessionStorage.getItem(SPLASH_SESSION_KEY) === '1' ? 'done' : 'idle';
    } catch {
      return 'idle';
    }
  });

  // Interactive cursor/touch parallax for the center emblem
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, {stiffness: 180, damping: 22});
  const smoothY = useSpring(pointerY, {stiffness: 180, damping: 22});
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [10, -10]);
  const glowX = useTransform(smoothX, [-0.5, 0.5], [-28, 28]);
  const glowY = useTransform(smoothY, [-0.5, 0.5], [-28, 28]);

  const openCurtains = useCallback(() => {
    setPhase((prev) => {
      if (prev !== 'idle') return prev;
      try {
        window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      return 'splitting';
    });
  }, []);

  // Lock page scroll while splash is visible
  useEffect(() => {
    if (phase === 'done') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [phase]);

  // Auto-open quickly so site icons & content appear immediately on mobile
  useEffect(() => {
    if (phase !== 'idle') return;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const delay = prefersReducedMotion ? 160 : isMobile ? 420 : 750;
    const timer = window.setTimeout(openCurtains, delay);
    return () => window.clearTimeout(timer);
  }, [phase, prefersReducedMotion, openCurtains]);

  // Finish & unmount after the split animation completes
  useEffect(() => {
    if (phase !== 'splitting') return;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const exitDuration = prefersReducedMotion ? 160 : isMobile ? 320 : 480;
    const timer = window.setTimeout(() => {
      setPhase('done');
    }, exitDuration);
    return () => window.clearTimeout(timer);
  }, [phase, prefersReducedMotion]);

  // Allow keyboard (Enter / Space / Escape) or wheel scroll to trigger the split
  useEffect(() => {
    if (phase !== 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        openCurtains();
      }
    };
    const onWheel = () => openCurtains();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, {passive: true, once: true});
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [phase, openCurtains]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || phase !== 'idle') return;
    const {innerWidth, innerHeight} = window;
    if (!innerWidth || !innerHeight) return;
    pointerX.set(e.clientX / innerWidth - 0.5);
    pointerY.set(e.clientY / innerHeight - 0.5);
  };

  if (phase === 'done') return null;

  const isSplitting = phase === 'splitting';
  const doorTransition = prefersReducedMotion
    ? {duration: 0.2, ease: 'easeOut' as const}
    : {duration: 0.52, delay: 0.04, ease: [0.77, 0, 0.175, 1] as const};

  return (
    <div
      role="presentation"
      onPointerMove={handlePointerMove}
      onClick={openCurtains}
      className="fixed inset-0 z-[100] cursor-pointer select-none overflow-hidden"
    >
      {/* Left split curtain panel */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={
          prefersReducedMotion
            ? {opacity: isSplitting ? 0 : 1}
            : {x: isSplitting ? '-100%' : '0%'}
        }
        transition={doorTransition}
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 overflow-hidden bg-[#070B17]"
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(circle at 100% 50%, rgba(99,102,241,0.22) 0%, rgba(34,211,238,0.06) 35%, transparent 70%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,163,184,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.45) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        {/* Glowing inner seam edge */}
        <motion.span
          animate={{opacity: isSplitting ? 1 : 0.45}}
          transition={{duration: 0.25}}
          className="absolute inset-y-0 right-0 w-[2px] bg-gradient-to-b from-transparent via-[#22D3EE] to-transparent shadow-[0_0_18px_rgba(34,211,238,0.75)]"
        />
      </motion.div>

      {/* Right split curtain panel */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={
          prefersReducedMotion
            ? {opacity: isSplitting ? 0 : 1}
            : {x: isSplitting ? '100%' : '0%'}
        }
        transition={doorTransition}
        className="pointer-events-none absolute inset-y-0 right-0 w-1/2 overflow-hidden bg-[#070B17]"
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(circle at 0% 50%, rgba(34,211,238,0.2) 0%, rgba(99,102,241,0.07) 35%, transparent 70%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,163,184,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.45) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        {/* Glowing inner seam edge */}
        <motion.span
          animate={{opacity: isSplitting ? 1 : 0.45}}
          transition={{duration: 0.25}}
          className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-transparent via-[#6366F1] to-transparent shadow-[0_0_18px_rgba(99,102,241,0.75)]"
        />
      </motion.div>

      {/* Central seam flash when splitting */}
      <AnimatePresence>
        {isSplitting && !prefersReducedMotion && (
          <motion.div
            key="seam-flash"
            aria-hidden="true"
            initial={{opacity: 0, scaleY: 0.2}}
            animate={{opacity: [0, 1, 0], scaleY: [0.2, 1, 1.1]}}
            exit={{opacity: 0}}
            transition={{duration: 0.3, ease: [0.16, 1, 0.3, 1]}}
            className="pointer-events-none absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-gradient-to-b from-transparent via-[#22D3EE] to-transparent shadow-[0_0_32px_6px_rgba(34,211,238,0.65)]"
          />
        )}
      </AnimatePresence>

      {/* Interactive centered emblem & reveal cue */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6">
        <motion.div
          animate={
            isSplitting
              ? {opacity: 0, scale: prefersReducedMotion ? 1 : 1.15, filter: 'blur(6px)'}
              : {opacity: 1, scale: 1, filter: 'blur(0px)'}
          }
          transition={{duration: prefersReducedMotion ? 0.15 : 0.24, ease: [0.16, 1, 0.3, 1]}}
          style={
            prefersReducedMotion
              ? undefined
              : {rotateX, rotateY, transformPerspective: 900}
          }
          className="relative flex flex-col items-center gap-5 text-center"
        >
          {/* Floating ambient spotlight following pointer */}
          <motion.div
            aria-hidden="true"
            style={prefersReducedMotion ? undefined : {x: glowX, y: glowY}}
            className="absolute -inset-12 rounded-full bg-gradient-to-tr from-[#6366F1]/25 via-[#22D3EE]/18 to-transparent blur-3xl"
          />

          {/* Logo badge with rotating dual-ring border */}
          <motion.div
            initial={prefersReducedMotion ? false : {scale: 0.78, opacity: 0}}
            animate={{scale: 1, opacity: 1}}
            transition={{duration: 0.35, ease: [0.16, 1, 0.3, 1]}}
            className="relative flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32"
          >
            <motion.span
              aria-hidden="true"
              animate={prefersReducedMotion ? undefined : {rotate: 360}}
              transition={{duration: 6, repeat: Infinity, ease: 'linear'}}
              className="absolute inset-0 rounded-full border border-dashed border-[#22D3EE]/45"
            />
            <motion.span
              aria-hidden="true"
              animate={prefersReducedMotion ? undefined : {rotate: -360}}
              transition={{duration: 4.2, repeat: Infinity, ease: 'linear'}}
              className="absolute inset-1.5 rounded-full p-[2px]"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(34,211,238,0.95), rgba(99,102,241,0.5), transparent 55%, rgba(34,211,238,0.95))',
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
              }}
            />
            <img
              src={LOGO_SRC}
              alt={lang === 'ar' ? 'محمد رامي' : 'Mohamed Rami'}
              className="relative h-22 w-22 rounded-full border border-[#6366F1]/40 bg-[#0B1020] object-cover shadow-[0_0_45px_-6px_rgba(34,211,238,0.5)] sm:h-25 sm:w-25"
            />
          </motion.div>

          {/* Brand name & role */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.32, delay: 0.06, ease: [0.16, 1, 0.3, 1]}}
            className="relative space-y-1.5"
          >
            <h1 className="font-display inline-block py-1 pb-2 pe-1 text-3xl font-extrabold leading-[1.4] tracking-normal brand-gradient-text sm:text-4xl ltr:tracking-tight">
              {lang === 'ar' ? 'محمد رامي' : 'Mohamed Rami'}
            </h1>
            <p className="text-xs font-medium tracking-wider text-[#94A3B8] sm:text-sm">
              {lang === 'ar'
                ? 'مطوّر مواقع وأنظمة إدارة متكاملة'
                : 'Websites & Custom Management Systems'}
            </p>
          </motion.div>

          {/* Auto-open hairline progress + interactive tap hint */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.28, delay: 0.12}}
            className="relative mt-2 flex flex-col items-center gap-2.5"
          >
            <div className="h-[2px] w-40 overflow-hidden rounded-full bg-[#1E293B]">
              <motion.div
                initial={{scaleX: 0}}
                animate={{scaleX: 1}}
                transition={{
                  duration: prefersReducedMotion ? 0.2 : 0.88,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{transformOrigin: 'center'}}
                className="h-full w-full bg-gradient-to-r from-[#6366F1] via-[#22D3EE] to-[#6366F1]"
              />
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#CBD5E1]/85">
              <span>{lang === 'ar' ? 'اضغط أو مرّر لفتح الموقع' : 'Tap or scroll to enter'}</span>
              <motion.span
                aria-hidden="true"
                animate={prefersReducedMotion ? undefined : {y: [0, 3, 0]}}
                transition={{duration: 1.4, repeat: Infinity, ease: 'easeInOut'}}
                className="inline-flex"
              >
                <ChevronDown className="h-3.5 w-3.5 text-[#22D3EE]" />
              </motion.span>
            </span>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};
