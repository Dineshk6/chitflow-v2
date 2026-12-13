import React from 'react';
import { cn } from '@/lib/utils';

interface ChitFlowLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export function ChitFlowMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <rect width="44" height="44" rx="13" fill="#FF5200" />
      <rect x="2" y="2" width="40" height="20" rx="11" fill="#FFFFFF" fillOpacity="0.1" />
      {/* Open cycle ring representing revolving chit rounds */}
      <path
        d="M 30.8 14.2 A 12 12 0 1 0 30.8 29.8"
        stroke="#FFFFFF"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      {/* Stylized rupee / ledger glyph inside center */}
      <path
        d="M 18.2 16.8 H 26.8 M 18.2 21.4 H 26 M 20.6 16.8 C 23.8 16.8 24.4 21.4 20.4 23.8 L 26.2 29.4"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Active round pulse dot */}
      <circle cx="33.2" cy="22" r="2.5" fill="#FFFFFF" />
    </svg>
  );
}

export function ChitFlowLogo({
  size = 34,
  showWordmark = true,
  subtitle,
  className,
}: ChitFlowLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 min-w-0', className)}>
      <ChitFlowMark size={size} />
      {showWordmark && (
        <div className="min-w-0">
          <p className="text-[17px] font-extrabold tracking-tight text-[#181A20] leading-none">
            Chit<span className="text-[#FF5200]">Flow</span>
          </p>
          {subtitle && (
            <p className="text-[10px] font-bold text-[#686B78] uppercase tracking-wider mt-1 truncate">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
