'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Screen, inputClass } from '@/components/public/Screen';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <Screen
      kicker="Agent"
      headline="Reset your password."
      detail="Enter the email registered on your agent account and we will send reset instructions."
    >
      {!submitted ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(true);
          }}
        >
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center mb-3">
            <Mail size={20} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#181A20]">Reset password</h1>
          <p className="mt-1 text-sm text-[#686B78]">Use the email on your agent account.</p>
          <label className="mt-5 block">
            <span className="text-xs font-bold text-[#181A20]">Email address</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              placeholder="you@email.com"
              className={`${inputClass} mt-1.5`}
            />
          </label>
          <button
            type="submit"
            className="mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-sm font-bold text-white shadow-sm shadow-[#FF5200]/20 transition-all active:scale-[0.98] cursor-pointer"
          >
            Send reset link
          </button>
          <p className="mt-4 text-center text-xs font-semibold text-[#686B78]">
            <Link href="/auth/admin/login" className="inline-flex items-center gap-1 font-bold text-[#FF5200] hover:underline">
              <ArrowLeft size={13} /> Back to sign in
            </Link>
          </p>
        </form>
      ) : (
        <div className="text-center py-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 size={24} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#181A20]">Check your email</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#686B78]">
            If that address is on an agent account, reset instructions are on the way.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/auth/admin/login"
              className="flex h-11 items-center justify-center rounded-2xl bg-[#FF5200] text-sm font-bold text-white"
            >
              Back to Sign In
            </Link>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="h-10 text-xs font-bold text-[#FF5200] hover:underline"
            >
              Try a different email
            </button>
          </div>
        </div>
      )}
    </Screen>
  );
}
