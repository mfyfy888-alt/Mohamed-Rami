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
    }, 3400);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, titles.length]);

  if (prefersReducedMotion) {
    return (
      <span className="inline-block py-1 pb-1.5 pe-1 leading-[1.45] brand-gradient-text font-semibold">
        {titles[0]}
      </span>
    );
  }

  return (
    <span className="relative inline-flex min-h-[1.65em] items-center py-0.5 align-middle">
      <AnimatePresence mode="wait">
        <motion.span
          key={`${lang}-${index}`}
          initial={{opacity: 0, y: 8}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0, y: -8}}
          transition={{duration: 0.34, ease: [0.16, 1, 0.3, 1]}}
          className="brand-gradient-text inline-block py-0.5 pb-1.5 pe-1 leading-[1.45] font-semibold"
        >
          {titles[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};
