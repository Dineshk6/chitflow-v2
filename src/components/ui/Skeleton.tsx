'use client';

import { cn } from "@/lib/utils";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-slate-200/75",
        className
      )}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-28 w-full rounded-[20px]" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-[20px]" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Skeleton className="lg:col-span-2 h-[340px] rounded-[20px]" />
        <Skeleton className="h-[340px] rounded-[20px]" />
      </div>
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex gap-3 justify-between">
        <Skeleton className="h-11 w-full max-w-md rounded-2xl" />
        <Skeleton className="h-11 w-24 rounded-2xl" />
      </div>
      <div className="rounded-[20px] border border-[#ECEEF2] overflow-hidden bg-white">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-16 w-full border-b border-slate-100 rounded-none" />
        ))}
      </div>
    </div>
  );
}

export function GroupsCatalogSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-[20px]" />
        ))}
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-52 rounded-[20px]" />
        ))}
      </div>
    </div>
  );
}

export function MemberDashboardSkeleton() {
  return (
    <div className="min-h-screen bg-[#F4F5F7]">
      <div className="h-16 border-b border-[#ECEEF2] bg-white px-4 flex items-center justify-between max-w-3xl mx-auto">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-10 rounded-2xl" />
          <Skeleton className="h-10 w-16 rounded-2xl" />
        </div>
      </div>
      <div className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        <Skeleton className="h-36 w-full rounded-[20px]" />
        <Skeleton className="h-12 w-full rounded-2xl" />
        <div className="flex gap-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-9 w-20 rounded-full" />
          ))}
        </div>
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-44 w-full rounded-[20px]" />
        ))}
      </div>
    </div>
  );
}

export function PaymentsTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-[20px] border border-[#ECEEF2] bg-white overflow-hidden animate-pulse">
      <Skeleton className="h-12 w-full rounded-none" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-none border-t border-slate-100" />
      ))}
    </div>
  );
}
