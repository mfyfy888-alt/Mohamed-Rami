import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {useLanguage} from '../context/LanguageContext';

const LOGO_SRC = '/assets/aistudio/image_5cc226d6.png';
const SPLASH_SESSION_KEY = 'mr_intro_splash_seen_v1';

export const LogoIntroSplash: React.FC = () => {
  const {lang} = useLanguage();
  const prefersReducedMotion = useReducedMotion();

  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }

    const duration = prefersReducedMotion ? 300 : 1450;
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, duration);

    return () => window.clearTimeout(timer);
  }, [visible, prefersReducedMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="logo-intro-splash"
          initial={{opacity: 1}}
          exit={{opacity: 0, transition: {duration: 0.42, ease: [0.16, 1, 0.3, 1]}}}
          onClick={() => setVisible(false)}
          role="presentation"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0B1020] cursor-pointer select-none overflow-hidden"
        >
          {/* Ambient radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(99,102,241,0.22) 0%, rgba(34,211,238,0.08) 32%, rgba(11,16,32,0) 68%)',
            }}
          />

          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, scale: 0.84, y: 12}}
            animate={{opacity: 1, scale: 1, y: 0}}
            transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
            className="relative flex flex-col items-center gap-4 px-6 text-center"
          >
            {/* Orbiting gradient ring around logo */}
            <div className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
              <motion.span
                aria-hidden="true"
                animate={prefersReducedMotion ? undefined : {rotate: 360}}
                transition={{duration: 2.8, repeat: Infinity, ease: 'linear'}}
                className="absolute inset-0 rounded-full p-[2px]"
                style={{
                  background:
                    'conic-gradient(from 0deg, rgba(34,211,238,0.95), rgba(99,102,241,0.65), rgba(99,102,241,0.08), rgba(34,211,238,0.95))',
                  WebkitMask:
                    'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                  WebkitMaskComposite: 'xor',
                  maskComposite: 'exclude',
                }}
              />
              <img
                src={LOGO_SRC}
                alt={lang === 'ar' ? 'محمد رامي' : 'Mohamed Rami'}
                className="h-20 w-20 rounded-full border border-[#6366F1]/35 bg-[#121A33] object-cover shadow-[0_0_40px_-8px_rgba(34,211,238,0.45)] sm:h-24 sm:w-24"
              />
            </div>

            <div className="space-y-1">
              <h1 className="font-display text-2xl font-extrabold tracking-tight brand-gradient-text sm:text-3xl">
                {lang === 'ar' ? 'محمد رامي' : 'Mohamed Rami'}
              </h1>
              <p className="text-xs font-medium tracking-wide text-[#94A3B8] sm:text-sm">
                {lang === 'ar' ? 'مطوّر مواقع وتطبيقات ويب' : 'Web Developer'}
              </p>
            </div>

            {/* Minimal loading bar */}
            <div className="mt-2 h-1 w-36 overflow-hidden rounded-full bg-[#1B2547]">
              <motion.div
                initial={{scaleX: 0}}
                animate={{scaleX: 1}}
                transition={{
                  duration: prefersReducedMotion ? 0.2 : 1.25,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{transformOrigin: 'left'}}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#22D3EE]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
