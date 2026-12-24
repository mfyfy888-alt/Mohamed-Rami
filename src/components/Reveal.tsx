import React from 'react';
import {motion, useReducedMotion} from 'framer-motion';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

export const Reveal: React.FC<RevealProps> = ({
  children,
  className = '',
  delay = 0,
  y = 14,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{opacity: 0, y}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, amount: 'some'}}
      transition={{
        duration: 0.22,
        delay: Math.min(delay, 0.05),
        ease: [0.16, 1, 0.3, 1],
      }}
      style={{willChange: 'transform, opacity'}}
      className={className}
    >
      {children}
    </motion.div>
  );
};
