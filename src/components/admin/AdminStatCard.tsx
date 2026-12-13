'use client';

import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

type Tone = 'blue' | 'indigo' | 'emerald' | 'amber' | 'orange' | 'purple' | 'white';

interface AdminStatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: Tone;
  className?: string;
  delay?: number;
}

export function AdminStatCard({
  label,
  value,
  icon: Icon,
  className,
  delay = 0,
}: AdminStatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.25 }}
      className={cn(
        'bg-white rounded-[20px] border border-[#ECEEF2] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(17,24,39,0.03)] flex items-center gap-3 min-w-0',
        className
      )}
    >
      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
        <Icon size={19} strokeWidth={2.2} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-[#686B78] truncate">{label}</p>
        <p className="text-lg sm:text-xl font-extrabold text-[#181A20] mt-0.5 tabular-nums truncate tracking-tight">
          {value}
        </p>
      </div>
    </motion.div>
  );
}

export function AdminMetricCard({
  label,
  value,
  icon: Icon,
  iconClassName,
  delay = 0,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconClassName?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.22 }}
      className="bg-white rounded-[20px] border border-[#ECEEF2] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(17,24,39,0.03)] flex items-center gap-3 min-w-0"
    >
      <div
        className={cn(
          'w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0',
          iconClassName ?? 'bg-[#FFF3EC] text-[#FF5200]'
        )}
      >
        <Icon size={17} strokeWidth={2.2} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-[#686B78] truncate leading-tight">{label}</p>
        <p className="text-base sm:text-xl font-extrabold text-[#181A20] tabular-nums truncate leading-tight mt-0.5">
          {value}
        </p>
      </div>
    </motion.div>
  );
}
