'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Eye, EyeOff, Loader2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Screen, inputClass } from '@/components/public/Screen';

type FieldProps = {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
};

function Field({ id, label, error, children }: FieldProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-bold text-[#181A20]">{label}</span>
      <div className="mt-1.5">{children}</div>
      {error && <span className="mt-1 block text-xs font-semibold text-rose-600">{error}</span>}
    </label>
  );
}

export default function AgentRegisterPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    businessName: '',
    email: '',
    phone: '',
    password: '',
    inviteCode: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: string, val: string) => {
    setFormData((p) => ({ ...p, [key]: val }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev));
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});
    const err: Record<string, string> = {};
    if (!formData.firstName) err.firstName = 'First name is required';
    if (!formData.lastName) err.lastName = 'Last name is required';
    if (!formData.businessName) err.businessName = 'Business name is required';
    if (!formData.email) err.email = 'Email is required';
    else if (!formData.email.includes('@')) err.email = 'Enter a valid email';
    if (!formData.phone) err.phone = 'Mobile number is required';
    else if (!/^\d{10}$/.test(formData.phone)) err.phone = 'Enter a 10-digit number';
    if (!formData.password) err.password = 'Password is required';
    if (!formData.inviteCode) err.inviteCode = 'Access code is required';
    if (Object.keys(err).length > 0) {
      setErrors(err);
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${formData.firstName} ${formData.lastName}`,
          email: formData.email,
          phone: formData.phone,
          password: formData.password,
          role: 'ADMIN',
          inviteCode: formData.inviteCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors({ general: data.error || 'Something went wrong' });
        toast.error(data.error || 'Something went wrong');
      } else {
        localStorage.removeItem('memberSession');
        localStorage.setItem('userRole', 'admin');
        toast.success(data.message || 'Account created successfully!');
        const result = await signIn('credentials', {
          identifier: formData.email.trim().toLowerCase(),
          password: formData.password,
          expectedRole: 'ADMIN',
          redirect: false,
        });
        router.push(result?.ok ? '/admin/dashboard' : '/auth/admin/login');
      }
    } catch {
      setErrors({ general: 'Something went wrong' });
      toast.error('Something went wrong');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Screen
      kicker="New Agent"
      headline="Create your agent workspace."
      detail="Launch groups, add members by mobile number, and keep monthly payments clear."
    >
      <form onSubmit={handleRegister}>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#181A20]">Create an account</h1>
        <p className="mt-1 text-sm text-[#686B78]">For the organizer running the chit group.</p>

        {errors.general && (
          <p className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700">
            {errors.general}
          </p>
        )}

        <div className="mt-5 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field id="firstName" label="First name" error={errors.firstName}>
              <input
                id="firstName"
                type="text"
                autoComplete="given-name"
                value={formData.firstName}
                onChange={(e) => set('firstName', e.target.value)}
                placeholder="Rajesh"
                className={inputClass}
              />
            </Field>
            <Field id="lastName" label="Last name" error={errors.lastName}>
              <input
                id="lastName"
                type="text"
                autoComplete="family-name"
                value={formData.lastName}
                onChange={(e) => set('lastName', e.target.value)}
                placeholder="Kumar"
                className={inputClass}
              />
            </Field>
          </div>

          <Field id="businessName" label="Business name" error={errors.businessName}>
            <input
              id="businessName"
              type="text"
              autoComplete="organization"
              value={formData.businessName}
              onChange={(e) => set('businessName', e.target.value)}
              placeholder="Kumar Chit Funds"
              className={inputClass}
            />
          </Field>

          <Field id="email" label="Email" error={errors.email}>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={formData.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="you@email.com"
              className={inputClass}
            />
          </Field>

          <Field id="phone" label="Mobile number" error={errors.phone}>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={10}
              value={formData.phone}
              onChange={(e) => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="9876543210"
              className={inputClass}
            />
          </Field>

          <Field id="password" label="Password" error={errors.password}>
            <span className="relative block">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={formData.password}
                onChange={(e) => set('password', e.target.value)}
                placeholder="Create a strong password"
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
          </Field>

          <Field id="inviteCode" label="Access code" error={errors.inviteCode}>
            <input
              id="inviteCode"
              type="text"
              autoComplete="off"
              value={formData.inviteCode}
              onChange={(e) => set('inviteCode', e.target.value)}
              placeholder="Invite / setup code"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-6 space-y-3">
          <button
            type="submit"
            disabled={isLoading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-sm font-bold text-white shadow-sm shadow-[#FF5200]/20 transition-all active:scale-[0.98] disabled:opacity-70 cursor-pointer"
          >
            {isLoading ? <Loader2 className="animate-spin" size={20} /> : <>Create account <ArrowRight size={17} /></>}
          </button>
          <p className="text-center text-xs font-semibold text-[#686B78]">
            Already have an account?{' '}
            <Link href="/auth/admin/login" className="font-bold text-[#FF5200] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </form>
    </Screen>
  );
}
