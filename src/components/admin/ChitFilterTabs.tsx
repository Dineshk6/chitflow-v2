'use client';

import Link from 'next/link';
import { ExternalLink, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ChitTabGroup {
  id: string;
  name: string;
  duration?: number;
  currentMonth?: number;
}

interface ChitFilterTabsProps {
  groups: ChitTabGroup[];
  selectedGroupId: string;
  onSelect: (groupId: string) => void;
  selectedMonth?: number | 'ALL';
  onSelectMonth?: (month: number | 'ALL') => void;
  includeAllMonths?: boolean;
  allMonthsLabel?: string;
  activeMonths?: number[];
}

export function ChitFilterTabs({
  groups,
  selectedGroupId,
  onSelect,
  selectedMonth,
  onSelectMonth,
  includeAllMonths = true,
  allMonthsLabel = 'All',
  activeMonths = [],
}: ChitFilterTabsProps) {
  if (!groups || groups.length === 0) return null;

  const activeGroup = groups.find((g) => g.id === selectedGroupId) || groups[0];
  const duration = Math.max(1, Number(activeGroup?.duration) || 1);
  const activeSet = new Set(activeMonths);

  return (
    <div className="space-y-2">
      {/* Row 1: Only Existing Chits */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 min-w-0 flex-1">
          {groups.map((group) => {
            const isActive = group.id === activeGroup?.id;
            return (
              <div key={group.id} className="inline-flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => onSelect(group.id)}
                  className={cn(
                    'h-9 px-3.5 text-xs font-extrabold whitespace-nowrap border transition-all cursor-pointer max-w-[200px] truncate',
                    isActive
                      ? 'bg-[#FF5200] text-white border-[#FF5200] rounded-l-full shadow-xs'
                      : 'bg-white text-[#686B78] border-[#ECEEF2] hover:border-[#FFD9C4] hover:text-[#181A20] rounded-full'
                  )}
                >
                  {group.name}
                </button>
                {isActive && (
                  <Link
                    href={`/admin/groups/${group.id}`}
                    title={`Open ${group.name} details`}
                    className="h-9 pl-2 pr-3 rounded-r-full bg-[#E64A00] hover:bg-[#CC4200] text-white border border-l border-white/20 border-[#E64A00] text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors"
                  >
                    <ExternalLink size={12} />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Row 2: Month Picker for Selected Chit */}
      {activeGroup && onSelectMonth && selectedMonth !== undefined && (
        <div className="flex items-center gap-2 bg-white rounded-2xl border border-[#ECEEF2] px-3 py-2 shadow-2xs">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#686B78] shrink-0">
            <Calendar size={12} className="text-[#FF5200]" />
            Month
          </span>

          <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide flex-1 min-w-0">
            {includeAllMonths && (
              <button
                type="button"
                onClick={() => onSelectMonth('ALL')}
                className={cn(
                  'h-7 px-2.5 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0',
                  selectedMonth === 'ALL'
                    ? 'bg-[#181A20] text-white'
                    : 'bg-[#F4F5F7] text-[#686B78] hover:text-[#181A20]'
                )}
              >
                {allMonthsLabel}
              </button>
            )}

            {Array.from({ length: duration }, (_, idx) => idx + 1).map((m) => {
              const isSelected = selectedMonth === m;
              const hasActivity = activeSet.has(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectMonth(m)}
                  className={cn(
                    'relative h-7 min-w-[34px] px-2 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center gap-1',
                    isSelected
                      ? 'bg-[#FF5200] text-white'
                      : hasActivity
                        ? 'bg-[#FFF3EC] text-[#FF5200] hover:bg-[#FFE6D6]'
                        : 'bg-[#F4F5F7] text-[#686B78] hover:text-[#181A20]'
                  )}
                >
                  <span>M{m}</span>
                  {hasActivity && !isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
