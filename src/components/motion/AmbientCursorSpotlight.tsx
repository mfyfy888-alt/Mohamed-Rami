import React, {useEffect, useRef} from 'react';
import {useReducedMotion} from 'framer-motion';

/**
 * Ultra-lightweight cursor-following ambient spotlight rendered strictly via
 * GPU-composited transform (zero React re-renders on mouse move).
 */
export const AmbientCursorSpotlight: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer) return;

    let rafId = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.3;
    let currentX = targetX;
    let currentY = targetY;
    let active = false;

    const tick = () => {
      currentX += (targetX - currentX) * 0.11;
      currentY += (targetY - currentY) * 0.11;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${currentX - 280}px, ${currentY - 280}px, 0)`;
        glowRef.current.style.opacity = active ? '1' : '0';
      }
      if (
        Math.abs(targetX - currentX) > 0.3 ||
        Math.abs(targetY - currentY) > 0.3
      ) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e: PointerEvent) => {
      active = true;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onLeave = () => {
      active = false;
      if (glowRef.current) glowRef.current.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, {passive: true});
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion]);

  if (prefersReducedMotion) return null;

  return (
    <div
      ref={glowRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[35] h-[520px] w-[520px] rounded-full opacity-0 mix-blend-screen transition-opacity duration-500"
      style={{
        background:
          'radial-gradient(circle, rgba(99, 102, 241, 0.16) 0%, rgba(34, 211, 238, 0.08) 38%, transparent 68%)',
        willChange: 'transform, opacity',
      }}
    />
  );
};
