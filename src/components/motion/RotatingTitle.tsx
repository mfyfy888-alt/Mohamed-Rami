import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import type {Language} from '../../data/portfolioData';

const ROTATING_TITLES: Record<Language, string[]> = {
  en: [
    'Web & Systems Developer',
    'Clinic & Doctor Systems',
    'Student Management Systems',
    'Restaurant & POS Systems',
    'Custom Dashboards & ERP',
  ],
  ar: [
    'مطوّر مواقع وأنظمة إدارة',
    'سيستم عيادات وأطباء',
    'سيستم إدارة طلاب ومدارس',
    'أنظمة مطاعم ومنيو رقمي',
    'لوحات تحكم ومخازن ومبيعات',
  ],
};

export const RotatingTitle: React.FC<{lang: Language}> = ({lang}) => {
  const prefersReducedMotion = useReducedMotion();
  const titles = ROTATING_TITLES[lang];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [lang]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % titles.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, titles.length]);

  if (prefersReducedMotion) {
    return (
      <span className="inline-block brand-gradient-text font-semibold">
        {titles[0]}
      </span>
    );
  }

  return (
    <span className="relative inline-flex min-h-[1.35em] items-center overflow-hidden align-middle">
      <AnimatePresence mode="wait">
        <motion.span
          key={`${lang}-${index}`}
          initial={{opacity: 0, y: 18, filter: 'blur(4px)'}}
          animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
          exit={{opacity: 0, y: -18, filter: 'blur(4px)'}}
          transition={{duration: 0.42, ease: [0.16, 1, 0.3, 1]}}
          className="brand-gradient-text inline-block font-semibold"
        >
          {titles[index]}
        </motion.span>
      </AnimatePresence>
      <motion.span
        aria-hidden="true"
        animate={{opacity: [1, 0.15, 1]}}
        transition={{duration: 1.0, repeat: Infinity, ease: 'easeInOut'}}
        className="ms-1.5 inline-block h-[0.9em] w-[2px] rounded-full bg-[#22D3EE]"
      />
    </span>
  );
};
