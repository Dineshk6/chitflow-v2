'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { clearAllAuthSessions } from '@/lib/auth-client';
import { Screen } from '@/components/public/Screen';

export default function MemberLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (localStorage.getItem('memberSession')) router.replace('/member/dashboard');
  }, [router]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^\d{10}$/.test(phone)) {
      setError('Enter the 10-digit mobile your agent saved.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch('/api/member/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'That number is not in a group yet.');
        return;
      }
      await clearAllAuthSessions();
      localStorage.setItem('memberSession', JSON.stringify({ phone, memberId: data.memberId, name: data.name }));
      toast.success(`Welcome back, ${data.name}`);
      router.push('/member/dashboard');
    } catch {
      setError('Something went wrong. Try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Screen
      showHome={true}
      kicker="Member"
      headline="Your live chit passbook."
      detail="View monthly dues, payment status, and auction wins in one tap with your mobile number."
    >
      <form onSubmit={handleLogin}>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#181A20]">Member sign in</h1>
        <p className="mt-1 text-sm text-[#686B78]">Use the 10-digit mobile number saved by your agent.</p>

        <label className="mt-5 block">
          <span className="text-xs font-bold text-[#181A20]">Mobile number</span>
          <div className="mt-1.5 flex items-center h-12 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] focus-within:bg-white focus-within:border-[#FF5200] focus-within:ring-3 focus-within:ring-[#FF5200]/15 transition-all overflow-hidden">
            <span className="px-3.5 h-full flex items-center text-sm font-extrabold text-[#686B78] border-r border-[#E2E5EC] bg-[#F1F3F6]">
              +91
            </span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={10}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                setError('');
              }}
              placeholder="9876543210"
              className="h-full flex-1 bg-transparent px-3.5 text-base font-bold tracking-wide text-[#181A20] outline-none placeholder:text-sm placeholder:font-normal placeholder:text-slate-400"
            />
          </div>
        </label>
        {error && <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p>}

        <button
          type="submit"
          disabled={isLoading}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-sm font-bold text-white shadow-sm shadow-[#FF5200]/20 transition-all active:scale-[0.98] disabled:opacity-70 cursor-pointer"
        >
          {isLoading ? <Loader2 className="animate-spin" size={20} /> : <>Open My Passbook <ArrowRight size={17} /></>}
        </button>

        <p className="mt-5 pt-4 border-t border-[#ECEEF2] text-center text-xs font-semibold text-[#686B78]">
          Are you an agent?{' '}
          <Link href="/auth/admin/login" className="font-bold text-[#FF5200] hover:underline">
            Agent sign in
          </Link>
        </p>
      </form>
    </Screen>
  );
}
