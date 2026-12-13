'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import { Eye, EyeOff, Loader2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Screen, inputClass } from '@/components/public/Screen';

export default function AgentLoginPage() {
  const router = useRouter();
  const { status } = useSession();
  const [isLoading, setIsLoading] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string; general?: string }>({});

  useEffect(() => {
    if (status === 'authenticated') router.replace('/admin/dashboard');
  }, [status, router]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});
    const next: { identifier?: string; password?: string } = {};
    if (!identifier) next.identifier = 'Email or mobile is required';
    else if (!identifier.includes('@') && !/^\d{10}$/.test(identifier)) {
      next.identifier = 'Use a valid email or 10-digit mobile';
    }
    if (!password) next.password = 'Password is required';
    if (Object.keys(next).length) {
      setErrors(next);
      setIsLoading(false);
      return;
    }

    try {
      const result = await signIn('credentials', {
        identifier,
        password,
        expectedRole: 'ADMIN',
        redirect: false,
      });
      if (result?.error) {
        setErrors({ general: result.error === 'CredentialsSignin' ? 'Those details did not match.' : result.error });
        toast.error('Could not sign in');
      } else {
        localStorage.removeItem('memberSession');
        localStorage.setItem('userRole', 'admin');
        toast.success('Welcome back');
        router.push('/admin/dashboard');
      }
    } catch {
      setErrors({ general: 'Something went wrong.' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Screen
      kicker="Agent"
      headline="Manage every group clearly."
      detail="Sign in with your email or 10-digit mobile number to open your workspace."
    >
      <form onSubmit={handleLogin}>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#181A20]">Agent sign in</h1>
        <p className="mt-1 text-sm text-[#686B78]">Enter your email or mobile and password.</p>

        {errors.general && (
          <p className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
            {errors.general}
          </p>
        )}

        <label className="mt-5 block">
          <span className="text-xs font-bold text-[#181A20]">Email or mobile</span>
          <input
            type="text"
            inputMode="email"
            autoComplete="username"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (errors.identifier) setErrors({ ...errors, identifier: '' });
            }}
            placeholder="you@email.com or 9876543210"
            className={`${inputClass} mt-1.5`}
          />
          {errors.identifier && <span className="mt-1.5 block text-xs font-semibold text-rose-600">{errors.identifier}</span>}
        </label>

        <label className="mt-4 block">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#181A20]">Password</span>
            <Link href="/auth/forgot-password" className="text-xs font-bold text-[#FF5200] hover:underline">
              Forgot?
            </Link>
          </div>
          <span className="relative mt-1.5 block">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors({ ...errors, password: '' });
              }}
              placeholder="Enter password"
              className={`${inputClass} pr-11`}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
          {errors.password && <span className="mt-1.5 block text-xs font-semibold text-rose-600">{errors.password}</span>}
        </label>

        <div className="mt-6 space-y-3.5">
          <button
            type="submit"
            disabled={isLoading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-sm font-bold text-white shadow-sm shadow-[#FF5200]/20 transition-all active:scale-[0.98] disabled:opacity-70 cursor-pointer"
          >
            {isLoading ? <Loader2 className="animate-spin" size={20} /> : <>Continue <ArrowRight size={17} /></>}
          </button>

          <div className="pt-3 border-t border-[#ECEEF2] flex items-center justify-between text-xs font-semibold text-[#686B78]">
            <Link href="/auth/admin/register" className="font-bold text-[#FF5200] hover:underline">
              Create agent account
            </Link>
            <Link href="/auth/member/login" className="font-bold text-[#181A20] hover:underline">
              Member sign in →
            </Link>
          </div>
        </div>
      </form>
    </Screen>
  );
}
