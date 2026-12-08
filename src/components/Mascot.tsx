import React from 'react';
import type { MascotExpression } from '../types';

interface MascotProps {
  expression?: MascotExpression;
  size?: number;
  className?: string;
}

export const Mascot: React.FC<MascotProps> = ({
  expression = 'neutral',
  size = 56,
  className = '',
}) => {
  const mouthPath =
    expression === 'happy'
      ? 'M23 39c2.5 3.5 7.5 3.5 10 0'
      : expression === 'encouraging'
        ? 'M24 39.5c2 2 6 2 8 0'
        : expression === 'thinking'
          ? 'M25 40h6'
          : 'M24 39.5c2 1.5 6 1.5 8 0';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      aria-label="Jarvis"
      className={`shrink-0 ${className}`}
    >
      <circle cx="28" cy="28" r="27" className="fill-[#E7ECFF] dark:fill-[#242D44]" />
      {/* Shoulders */}
      <path
        d="M12 50c3-7.5 9-11 16-11s13 3.5 16 11"
        className="fill-[#3B5BDB] dark:fill-[#7C9BFF]"
      />
      {/* Neck & Face */}
      <rect x="24" y="34" width="8" height="7" rx="3" fill="#F3D2B3" />
      <circle cx="28" cy="26" r="13.5" fill="#F6D9BD" />
      {/* Hair */}
      <path
        d="M14.5 24c0-7.5 6-13.5 13.5-13.5S41.5 16.5 41.5 24c-2-3.5-6-5-13.5-5s-11.5 1.5-13.5 5z"
        fill="#1B1F2A"
      />
      {/* Clear glasses */}
      <rect
        x="16.5"
        y="22"
        width="10"
        height="7"
        rx="2.5"
        fill="rgba(255,255,255,0.65)"
        stroke="#1B1F2A"
        strokeWidth="1.8"
      />
      <rect
        x="29.5"
        y="22"
        width="10"
        height="7"
        rx="2.5"
        fill="rgba(255,255,255,0.65)"
        stroke="#1B1F2A"
        strokeWidth="1.8"
      />
      <path d="M26.5 25.5h3" stroke="#1B1F2A" strokeWidth="1.8" strokeLinecap="round" />
      {/* Eyes */}
      <circle
        cx="21.5"
        cy={expression === 'thinking' ? '24.8' : '25.5'}
        r="1.4"
        fill="#1B1F2A"
      />
      <circle
        cx="34.5"
        cy={expression === 'thinking' ? '24.8' : '25.5'}
        r="1.4"
        fill="#1B1F2A"
      />
      {/* Eyebrows for thinking/encouraging */}
      {expression === 'thinking' && (
        <path d="M31 19.5l5-1" stroke="#1B1F2A" strokeWidth="1.5" strokeLinecap="round" />
      )}
      {expression === 'encouraging' && (
        <>
          <path d="M18.5 19.8c2-1 4-1 5.5 0" stroke="#1B1F2A" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M32 19.8c1.5-1 3.5-1 5.5 0" stroke="#1B1F2A" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {/* Mouth */}
      <path
        d={mouthPath}
        stroke="#1B1F2A"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
};
