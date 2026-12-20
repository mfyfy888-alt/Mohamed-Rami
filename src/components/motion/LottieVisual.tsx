import React from 'react';
import {Lottie} from 'lottie-react';
import {useReducedMotion} from 'framer-motion';

/**
 * Lightweight inline Lottie vector animation (rotating indigo/cyan orbital pulse)
 * Zero external JSON/network dependencies.
 */
const ORBIT_PULSE_LOTTIE = {
  v: '5.7.4',
  fr: 60,
  ip: 0,
  op: 180,
  w: 120,
  h: 120,
  nm: 'orbit-pulse',
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'outer-ring',
      sr: 1,
      ks: {
        o: {a: 0, k: 75},
        r: {
          a: 1,
          k: [
            {t: 0, s: [0]},
            {t: 180, s: [360]},
          ],
        },
        p: {a: 0, k: [60, 60, 0]},
        a: {a: 0, k: [0, 0, 0]},
        s: {a: 0, k: [100, 100, 100]},
      },
      shapes: [
        {
          ty: 'el',
          d: 1,
          s: {a: 0, k: [88, 88]},
          p: {a: 0, k: [0, 0]},
          nm: 'circle',
        },
        {
          ty: 'st',
          c: {a: 0, k: [0.388, 0.4, 0.945, 1]},
          o: {a: 0, k: 90},
          w: {a: 0, k: 3},
          lc: 2,
          d: [
            {n: 'd', nm: 'dash', v: {a: 0, k: 18}},
            {n: 'g', nm: 'gap', v: {a: 0, k: 12}},
          ],
        },
      ],
      ip: 0,
      op: 180,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: 'inner-ring',
      sr: 1,
      ks: {
        o: {a: 0, k: 90},
        r: {
          a: 1,
          k: [
            {t: 0, s: [360]},
            {t: 180, s: [0]},
          ],
        },
        p: {a: 0, k: [60, 60, 0]},
        a: {a: 0, k: [0, 0, 0]},
        s: {
          a: 1,
          k: [
            {t: 0, s: [92, 92, 100]},
            {t: 90, s: [106, 106, 100]},
            {t: 180, s: [92, 92, 100]},
          ],
        },
      },
      shapes: [
        {
          ty: 'el',
          d: 1,
          s: {a: 0, k: [52, 52]},
          p: {a: 0, k: [0, 0]},
          nm: 'inner-circle',
        },
        {
          ty: 'st',
          c: {a: 0, k: [0.133, 0.827, 0.933, 1]},
          o: {a: 0, k: 100},
          w: {a: 0, k: 3},
          lc: 2,
          d: [
            {n: 'd', nm: 'dash', v: {a: 0, k: 26}},
            {n: 'g', nm: 'gap', v: {a: 0, k: 14}},
          ],
        },
      ],
      ip: 0,
      op: 180,
      st: 0,
    },
    {
      ddd: 0,
      ind: 3,
      ty: 4,
      nm: 'core-diamond',
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            {t: 0, s: [65]},
            {t: 90, s: [100]},
            {t: 180, s: [65]},
          ],
        },
        r: {a: 0, k: 45},
        p: {a: 0, k: [60, 60, 0]},
        a: {a: 0, k: [0, 0, 0]},
        s: {a: 0, k: [100, 100, 100]},
      },
      shapes: [
        {
          ty: 'rc',
          d: 1,
          s: {a: 0, k: [18, 18]},
          p: {a: 0, k: [0, 0]},
          r: {a: 0, k: 4},
        },
        {
          ty: 'fl',
          c: {a: 0, k: [0.506, 0.549, 0.973, 1]},
          o: {a: 0, k: 100},
        },
      ],
      ip: 0,
      op: 180,
      st: 0,
    },
  ],
};

export const LottieOrbitBadge: React.FC<{className?: string}> = ({
  className = 'h-16 w-16',
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className={className} aria-hidden="true">
      <Lottie
        src={ORBIT_PULSE_LOTTIE}
        loop={!prefersReducedMotion}
        autoplay={!prefersReducedMotion}
        className="h-full w-full"
      />
    </div>
  );
};
