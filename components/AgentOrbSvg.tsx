'use client';

import { motion, useReducedMotion } from 'motion/react';

interface AgentOrbSvgProps {
  active?: boolean;
  size?: 'lg' | 'sm';
}

export default function AgentOrbSvg({ active = false, size = 'lg' }: AgentOrbSvgProps) {
  const prefersReduced = useReducedMotion();
  const dimension = size === 'lg' ? 168 : 28;

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: dimension, height: dimension }}
      aria-hidden="true"
    >
      {size === 'lg' && (
        <div
          className="pointer-events-none absolute inset-3 rounded-full blur-2xl opacity-30"
          style={{
            background:
              'radial-gradient(circle, rgba(245,158,11,0.32) 0%, rgba(250,250,250,0.06) 55%, transparent 75%)',
          }}
        />
      )}

      <svg
        viewBox="0 0 200 200"
        width={dimension}
        height={dimension}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id="clawAmber" x1="25" y1="25" x2="175" y2="175" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#FAFAFA" />
            <stop offset="100%" stopColor="#71717A" />
          </linearGradient>
          <linearGradient id="clawSteel" x1="180" y1="20" x2="20" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E4E4E7" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#3F3F46" stopOpacity="0.2" />
          </linearGradient>
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FAFAFA" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer calibrated ring */}
        <circle
          cx="100"
          cy="100"
          r="88"
          stroke="#27272A"
          strokeWidth={size === 'lg' ? 1.2 : 3}
          strokeDasharray="3 7"
        />

        {/* Rotating precision claw arcs */}
        <motion.g
          style={{ transformOrigin: '100px 100px' }}
          animate={
            prefersReduced
              ? undefined
              : {
                  rotate: active ? 360 : [0, 360],
                }
          }
          transition={{
            duration: active ? 4.5 : 28,
            repeat: Infinity,
            ease: 'linear',
          }}
        >
          <path
            d="M 100 18 A 82 82 0 0 1 174 64"
            stroke="url(#clawAmber)"
            strokeWidth={size === 'lg' ? 2.4 : 6}
            strokeLinecap="round"
          />
          <path
            d="M 171 141 A 82 82 0 0 1 94 182"
            stroke="url(#clawSteel)"
            strokeWidth={size === 'lg' ? 2.2 : 6}
            strokeLinecap="round"
          />
          <path
            d="M 28 139 A 82 82 0 0 1 43 41"
            stroke="url(#clawSteel)"
            strokeWidth={size === 'lg' ? 2.2 : 6}
            strokeLinecap="round"
          />
        </motion.g>

        {/* Counter-rotating inner orbital blades */}
        <motion.g
          style={{ transformOrigin: '100px 100px' }}
          animate={
            prefersReduced
              ? undefined
              : {
                  rotate: active ? -360 : [0, -360],
                }
          }
          transition={{
            duration: active ? 3.2 : 20,
            repeat: Infinity,
            ease: 'linear',
          }}
        >
          <circle
            cx="100"
            cy="100"
            r="56"
            stroke="#3F3F46"
            strokeWidth={size === 'lg' ? 1 : 3}
          />
          {/* Three articulated claw talons */}
          <path
            d="M 100 36 L 112 62 L 100 54 L 88 62 Z"
            fill="#FAFAFA"
            fillOpacity="0.9"
          />
          <path
            d="M 155 132 L 128 128 L 139 122 L 138 110 Z"
            fill="#F59E0B"
            fillOpacity="0.9"
          />
          <path
            d="M 45 132 L 62 110 L 61 122 L 72 128 Z"
            fill="#A1A1AA"
            fillOpacity="0.85"
          />
        </motion.g>

        {/* Central faceted prism core */}
        <motion.g
          style={{ transformOrigin: '100px 100px' }}
          animate={
            prefersReduced
              ? undefined
              : {
                  scale: active ? [1, 1.09, 1] : [1, 1.03, 1],
                }
          }
          transition={{
            duration: active ? 1.4 : 4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          <circle cx="100" cy="100" r="30" fill="url(#coreGlow)" opacity="0.55" />
          <polygon
            points="100,72 124,100 100,128 76,100"
            fill="#18181B"
            stroke="url(#clawAmber)"
            strokeWidth={size === 'lg' ? 1.8 : 5}
          />
          <polygon
            points="100,85 112,100 100,115 88,100"
            fill="#FAFAFA"
            fillOpacity="0.92"
          />
        </motion.g>
      </svg>
    </div>
  );
}
