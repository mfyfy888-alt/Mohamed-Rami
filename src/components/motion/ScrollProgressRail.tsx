import React from 'react';
import {motion, useReducedMotion, useScroll, useSpring} from 'framer-motion';

/**
 * Razor-thin top scroll progress indicator powered by Framer Motion scroll physics.
 */
export const ScrollProgressRail: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const {scrollYProgress} = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 32,
    restDelta: 0.001,
  });

  if (prefersReducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{scaleX, transformOrigin: '0% 50%'}}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] bg-gradient-to-r from-[#6366F1] via-[#818CF8] to-[#22D3EE] shadow-[0_0_12px_rgba(34,211,238,0.65)]"
    />
  );
};
