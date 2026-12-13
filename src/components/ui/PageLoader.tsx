'use client';

import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageLoaderProps {
  label?: string;
  className?: string;
  fullScreen?: boolean;
}

export function PageLoader({ label = 'Loading…', className, fullScreen = true }: PageLoaderProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-center',
        fullScreen && 'min-h-[50vh] sm:min-h-[60vh]',
        className
      )}
    >
      <div className="text-center space-y-3 px-6">
        <div className="w-12 h-12 rounded-2xl bg-[#FF5200] flex items-center justify-center text-white font-extrabold text-lg mx-auto shadow-sm shadow-[#FF5200]/20">
          C
        </div>
        <Loader2 className="w-5 h-5 text-[#FF5200] animate-spin mx-auto" />
        <p className="text-xs font-bold text-[#686B78]">{label}</p>
      </div>
    </div>
  );
}
