import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { ChitFlowLogo, ChitFlowMark } from '@/components/brand/ChitFlowLogo';

export function Screen({
  children,
  kicker,
  headline,
  detail,
  showHome = true,
}: {
  children: ReactNode;
  kicker: string;
  headline: string;
  detail: string;
  showHome?: boolean;
}) {
  return (
    <div className="min-h-dvh bg-[#F4F5F7] flex flex-col">
      {/* Clean White Sticky Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-[#ECEEF2]">
        <div className="mx-auto max-w-5xl px-4 h-14 flex items-center justify-between">
          {showHome ? (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#F4F5F7] text-xs font-bold text-[#181A20] hover:bg-[#EAECEF] transition-colors"
            >
              <ArrowLeft size={15} />
              Home
            </Link>
          ) : (
            <ChitFlowLogo size={28} />
          )}
          <span className="rounded-full bg-[#FFF3EC] border border-[#FFD9C4] px-3 py-1 text-[11px] font-extrabold text-[#FF5200]">
            {kicker}
          </span>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-10 flex items-center justify-center">
        <div className="w-full grid gap-5 lg:grid-cols-12 items-stretch max-w-4xl">
          {/* Desktop Clean Info Card */}
          <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between rounded-[24px] bg-white border border-[#ECEEF2] p-8 shadow-[0_2px_10px_rgba(17,24,39,0.03)]">
            <div className="flex items-center gap-2.5">
              <ChitFlowMark size={36} />
              <p className="text-lg font-extrabold tracking-tight text-[#181A20]">
                Chit<span className="text-[#FF5200]">Flow</span>
              </p>
            </div>

            <div className="my-8">
              <span className="inline-block rounded-full bg-[#FFF3EC] px-3 py-1 text-[11px] font-extrabold text-[#FF5200]">
                {kicker} Portal
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#181A20] leading-tight">
                {headline}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#686B78]">
                {detail}
              </p>
            </div>

            <div className="pt-4 border-t border-[#ECEEF2] flex items-center gap-2 text-xs font-semibold text-[#686B78]">
              <ShieldCheck size={15} className="text-[#FF5200]" />
              <span>Secure chit fund ledger</span>
            </div>
          </aside>

          {/* Form Card */}
          <div className="lg:col-span-7 flex items-center justify-center">
            <div className="w-full max-w-md bg-white rounded-[24px] p-5 sm:p-8 shadow-[0_2px_14px_rgba(17,24,39,0.04)] border border-[#ECEEF2]">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const inputClass =
  'h-12 w-full rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] px-4 text-sm font-semibold text-[#181A20] outline-none placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 transition-all focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15';
