'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DashboardCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: {
    value: string | number;
    isUp: boolean;
  };
  className?: string;
}

export default function DashboardCard({ 
  title, 
  value, 
  description, 
  icon: Icon, 
  trend,
  className 
}: DashboardCardProps) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className={cn(
        "app-card p-5 transition-all",
        className
      )}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center">
          <Icon size={20} strokeWidth={2.2} />
        </div>
        {trend && (
          <div className={cn(
            "flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full",
            trend.isUp 
              ? "bg-emerald-50 text-emerald-700" 
              : "bg-rose-50 text-rose-600"
          )}>
            <span>{trend.isUp ? '↑' : '↓'}</span>
            <span>{trend.value}</span>
          </div>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold text-[#686B78] mb-1">{title}</p>
        <h3 className="text-2xl font-extrabold text-[#181A20] tabular-nums">{value}</h3>
        {description && (
          <p className="text-xs text-slate-400 mt-1.5">{description}</p>
        )}
      </div>
    </motion.div>
  );
}
