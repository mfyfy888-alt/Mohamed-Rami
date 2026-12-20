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
  y = 22,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{opacity: 0, y, scale: 0.985}}
      whileInView={{opacity: 1, y: 0, scale: 1}}
      viewport={{once: true, amount: 'some'}}
      transition={{
        duration: 0.48,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
      style={{willChange: 'transform, opacity'}}
      className={className}
    >
      {children}
    </motion.div>
  );
};
