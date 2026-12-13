'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Layers,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { ChitFlowLogo } from '@/components/brand/ChitFlowLogo';
import InstallAppButton from '@/components/pwa/InstallAppButton';
import ShareAppButton from '@/components/pwa/ShareAppButton';

export default function LandingPage() {
  return (
    <main className="min-h-dvh bg-[#F4F5F7] text-[#181A20] flex flex-col">
      {/* Clean Pure White Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#ECEEF2]">
        <div className="mx-auto max-w-5xl px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <ChitFlowLogo size={34} subtitle="Chit Fund Ledger" className="min-w-0" />

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ShareAppButton className="hidden sm:inline-flex" />
            <InstallAppButton className="hidden sm:inline-flex" />
            <Link
              href="/auth/member/login"
              className="min-h-10 px-3 sm:px-4 py-2 rounded-full bg-[#F4F5F7] text-[#181A20] text-xs font-bold inline-flex items-center justify-center whitespace-nowrap shrink-0 hover:bg-[#EAECEF] transition-colors"
            >
              Member
            </Link>
            <Link
              href="/auth/admin/login"
              className="min-h-10 px-3 sm:px-4 py-2 rounded-full bg-[#FF5200] text-white text-xs font-bold inline-flex items-center justify-center whitespace-nowrap shrink-0 shadow-xs shadow-[#FF5200]/20 hover:bg-[#E64A00] transition-colors"
            >
              Agent Login
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:py-8 space-y-4 sm:space-y-5">
        {/* Clean White Welcome Card */}
        <section className="rounded-[24px] bg-white border border-[#ECEEF2] px-5 py-6 sm:px-8 sm:py-8 shadow-[0_2px_10px_rgba(17,24,39,0.03)]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3EC] border border-[#FFD9C4] px-3 py-1 text-[11px] font-extrabold text-[#FF5200]">
            Simple &amp; Clear Chit Management
          </span>

          <h1 className="mt-3.5 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#181A20] leading-tight max-w-2xl">
            Every chit payment, receipt &amp; schedule in one clean place.
          </h1>

          <p className="mt-2.5 text-sm sm:text-base text-[#686B78] leading-relaxed max-w-xl">
            Members check their passbook with just a mobile number. Agents manage collections, arrears, winners, and WhatsApp reminders effortlessly.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {[
              { icon: CheckCircle2, label: 'Live Due Status' },
              { icon: MessageCircle, label: 'WhatsApp Alerts' },
              { icon: FileText, label: 'PDF Passbook' },
            ].map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9FB] border border-[#ECEEF2] px-3 py-1.5 text-xs font-semibold text-[#181A20]"
              >
                <item.icon size={13} className="text-[#FF5200]" />
                {item.label}
              </span>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:hidden">
            <InstallAppButton label="Download App" />
            <ShareAppButton label="Share App" />
          </div>
        </section>

        {/* Clean Two-Card Portal Chooser */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Member Card */}
          <div className="bg-white rounded-[24px] border border-[#ECEEF2] p-5 sm:p-7 shadow-[0_2px_10px_rgba(17,24,39,0.03)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center">
                  <Smartphone size={20} />
                </div>
                <span className="text-[11px] font-bold text-[#686B78] bg-[#F4F5F7] px-3 py-1 rounded-full">
                  No password needed
                </span>
              </div>

              <h2 className="mt-4 text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
                Member Passbook
              </h2>
              <p className="mt-1.5 text-sm text-[#686B78] leading-relaxed">
                Check monthly dues, paid history, auction lifts, and contact your agent using your registered mobile number.
              </p>
            </div>

            <div className="mt-6">
              <Link
                href="/auth/member/login"
                className="w-full min-h-12 px-6 py-3.5 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#FF5200]/20 transition-all active:scale-[0.98]"
              >
                Member Sign In
                <ArrowRight size={17} />
              </Link>
            </div>
          </div>

          {/* Agent Card */}
          <div className="bg-white rounded-[24px] border border-[#ECEEF2] p-5 sm:p-7 shadow-[0_2px_10px_rgba(17,24,39,0.03)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="w-11 h-11 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center">
                  <Layers size={20} />
                </div>
                <span className="text-[11px] font-bold text-[#686B78] bg-[#F4F5F7] px-3 py-1 rounded-full">
                  For Organizers
                </span>
              </div>

              <h2 className="mt-4 text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20]">
                Agent Console
              </h2>
              <p className="mt-1.5 text-sm text-[#686B78] leading-relaxed">
                Create chit groups, track monthly payments, handle arrears automatically, declare winners, and download PDFs.
              </p>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Link
                href="/auth/admin/login"
                className="w-full sm:flex-1 min-h-12 px-6 py-3.5 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#FF5200]/20 transition-all active:scale-[0.98]"
              >
                Agent Sign In
                <ArrowRight size={17} />
              </Link>
              <Link
                href="/auth/admin/register"
                className="w-full sm:w-auto min-h-12 px-6 py-3.5 rounded-2xl border border-[#E2E5EC] bg-white hover:bg-[#F8F9FB] text-[#181A20] font-bold text-sm flex items-center justify-center transition-all active:scale-[0.98]"
              >
                Create Account
              </Link>
            </div>
          </div>
        </section>

        {/* Clean Footer Strip */}
        <section className="rounded-2xl bg-white border border-[#ECEEF2] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[#686B78]">
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-[#FF5200]" />
            <span>Private group ledger &amp; automated installment tracking</span>
          </div>
          <div className="flex items-center gap-2">
            <Users size={15} className="text-[#FF5200]" />
            <span>Built for clear mobile &amp; desktop access</span>
          </div>
          <div className="flex items-center gap-2">
            <InstallAppButton className="sm:hidden" />
            <ShareAppButton className="sm:hidden" />
          </div>
        </section>
      </div>
    </main>
  );
}
