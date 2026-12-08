import React from 'react';

interface ProgressBarProps {
  value: number; // 0-100
  label?: string;
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  label,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={`w-full ${className}`}>
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progression'}
        className="w-full h-2 rounded-full bg-[#E2E5EA] dark:bg-[#262E3D] overflow-hidden"
      >
        <div
          className="h-full rounded-full bg-[#3B5BDB] dark:bg-[#7C9BFF] transition-transform duration-200 origin-left"
          style={{ transform: `scaleX(${clamped / 100})` }}
        />
      </div>
    </div>
  );
};
