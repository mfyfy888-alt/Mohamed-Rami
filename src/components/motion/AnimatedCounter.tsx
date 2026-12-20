import React, {useEffect, useRef, useState} from 'react';
import {useInView, useReducedMotion} from 'framer-motion';

interface AnimatedCounterProps {
  value: string;
  className?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({value, className = ''}) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, {once: true, amount: 0.4});
  const prefersReducedMotion = useReducedMotion();

  const match = value.match(/^([^\d]*)(\d+(?:\.\d+)?)(.*)$/);
  const prefix = match?.[1] ?? '';
  const target = match ? parseFloat(match[2]) : NaN;
  const suffix = match?.[3] ?? '';
  const hasDecimal = Boolean(match?.[2]?.includes('.'));

  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView || prefersReducedMotion || Number.isNaN(target)) {
      setDisplay(value);
      return;
    }

    const duration = 1200;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = target * eased;
      const formatted = hasDecimal ? current.toFixed(1) : Math.round(current).toString();
      setDisplay(`${prefix}${formatted}${suffix}`);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, prefersReducedMotion, target, prefix, suffix, hasDecimal, value]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
};
