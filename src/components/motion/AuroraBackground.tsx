import React from 'react';

export const AuroraBackground: React.FC = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {/* Deep base radial gradient */}
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(99, 102, 241, 0.14) 0%, rgba(11, 16, 32, 0) 68%)',
      }}
    />

    {/* GPU-friendly drifting Indigo mesh blob */}
    <div
      className="aurora-blob-a absolute -top-24 start-[10%] h-[28rem] w-[28rem] rounded-full sm:h-[38rem] sm:w-[38rem]"
      style={{
        background:
          'radial-gradient(circle, rgba(99, 102, 241, 0.42) 0%, rgba(79, 70, 229, 0.16) 45%, transparent 72%)',
        filter: 'blur(72px)',
      }}
    />

    {/* GPU-friendly drifting Cyan mesh blob */}
    <div
      className="aurora-blob-b absolute top-[18%] end-[8%] h-[22rem] w-[22rem] rounded-full sm:h-[30rem] sm:w-[30rem]"
      style={{
        background:
          'radial-gradient(circle, rgba(34, 211, 238, 0.28) 0%, rgba(99, 102, 241, 0.12) 48%, transparent 72%)',
        filter: 'blur(68px)',
      }}
    />

    {/* Subtle architectural perspective grid fading at edges */}
    <div
      className="absolute inset-0 opacity-[0.14]"
      style={{
        backgroundImage:
          'linear-gradient(rgba(129, 140, 248, 0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(129, 140, 248, 0.18) 1px, transparent 1px)',
        backgroundSize: '64px 64px',
        maskImage: 'radial-gradient(ellipse 75% 65% at 50% 42%, black 20%, transparent 80%)',
        WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 42%, black 20%, transparent 80%)',
      }}
    />

    {/* Bottom fade into canvas */}
    <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0B1020] to-transparent" />
  </div>
);
