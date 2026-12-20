import React, {useRef, useState} from 'react';
import {motion, useReducedMotion} from 'framer-motion';

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
}

export const TiltCard: React.FC<TiltCardProps> = ({children, className = ''}) => {
  const prefersReducedMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({rotateX: 0, rotateY: 0, glowX: 50, glowY: 50, hovering: false});

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !ref.current) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - py) * 6,
      rotateY: (px - 0.5) * 6,
      glowX: px * 100,
      glowY: py * 100,
      hovering: true,
    });
  };

  const handleLeave = () => {
    setTilt({rotateX: 0, rotateY: 0, glowX: 50, glowY: 50, hovering: false});
  };

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div style={{perspective: 1100}} className="h-full">
      <motion.div
        ref={ref}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        animate={{
          rotateX: tilt.rotateX,
          rotateY: tilt.rotateY,
        }}
        transition={{type: 'spring', stiffness: 260, damping: 24, mass: 0.5}}
        style={{transformStyle: 'preserve-3d'}}
        className={`relative h-full ${className}`}
      >
        {children}
        {/* Subtle cursor-following specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
          style={{
            opacity: tilt.hovering ? 1 : 0,
            background: `radial-gradient(420px circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(34, 211, 238, 0.11), rgba(99, 102, 241, 0.06) 40%, transparent 72%)`,
          }}
        />
      </motion.div>
    </div>
  );
};
