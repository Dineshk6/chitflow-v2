'use client';

import React, { useState } from 'react';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import SuperAgentDbPanel from '@/components/settings/SuperAgentDbPanel';
import {
  User,
  Lock,
  Shield,
  Loader2,
  Save,
  Phone,
  Mail,
  CheckCircle2,
  KeyRound,
  QrCode,
} from 'lucide-react';

export default function SettingsView() {
  const { data: session, update } = useSession();
  const [isUpdating, setIsUpdating] = useState(false);

  const [formData, setFormData] = useState({
    name: session?.user?.name || '',
    email: session?.user?.email || '',
    phone: '',
    upiId: '',
  });

  React.useEffect(() => {
    if (session?.user) {
      let ph = (session.user as any).phone || '';
      if (ph.startsWith('no-phone')) ph = '';
      setFormData({
        name: session.user.name || '',
        email: session.user.email || '',
        phone: ph,
        upiId: (session.user as any).upiId || '',
      });
    }
  }, [session]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.phone) {
      const phoneRegex = /^[6-9]\d{9}$/;
      if (!phoneRegex.test(formData.phone)) {
        toast.error('Please enter a valid 10-digit mobile number');
        return;
      }
    } else {
      toast.error('Mobile number is required');
      return;
    }

    setIsUpdating(true);
    try {
      const res = await fetch('/api/user/update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        toast.success('Profile updated successfully!');
        await update({
          name: formData.name,
          phone: formData.phone,
          upiId: formData.upiId,
        });
      } else {
        toast.error('Something went wrong');
      }
    } catch {
      toast.error('Something went wrong');
    } finally {
      setIsUpdating(false);
    }
  };

  const initials =
    formData.name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '?';

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Clean White Profile Summary Card */}
      <div className="rounded-[22px] bg-white border border-[#ECEEF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(17,24,39,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center font-extrabold text-xl sm:text-2xl shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#181A20] truncate">
                {formData.name || 'Agent'}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wider">
                <CheckCircle2 size={10} /> Active Agent
              </span>
            </div>
            <p className="text-[#686B78] text-xs mt-1 font-semibold truncate">{formData.email}</p>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <span className="text-[10px] font-extrabold text-[#686B78] uppercase tracking-widest block">
            Portal Role
          </span>
          <span className="text-sm font-bold text-[#181A20] mt-0.5 block">
            {session?.user?.role === 'ADMIN' ? 'System Administrator' : 'Group Agent'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Profile Card */}
        <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] p-5 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 pb-4 border-b border-[#ECEEF2]">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] flex items-center justify-center text-[#FF5200]">
                <User size={18} />
              </div>
              <div>
                <h3 className="font-extrabold text-[#181A20] text-base">Profile Information</h3>
                <p className="text-xs text-[#686B78]">Your name and mobile number shown to members.</p>
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4 mt-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter full name"
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-sm font-semibold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="email"
                    disabled
                    value={formData.email}
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F4F5F7] border border-[#ECEEF2] text-sm text-slate-400 font-semibold cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">Mobile Number</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })
                    }
                    placeholder="Enter 10-digit mobile number"
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-sm font-semibold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">
                  UPI ID for Member Payments <span className="text-[#686B78] font-medium">(Optional)</span>
                </label>
                <div className="relative">
                  <QrCode className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    value={formData.upiId}
                    onChange={(e) => setFormData({ ...formData, upiId: e.target.value.trim() })}
                    placeholder="yourname@okaxis / 9876543210@ybl"
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-sm font-semibold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all"
                  />
                </div>
                <p className="text-[11px] text-[#686B78]">Members see a direct UPI Pay button and can submit UTR numbers for verification.</p>
              </div>

              <div className="pt-3 border-t border-[#ECEEF2]">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="w-full h-12 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold uppercase tracking-wider active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm shadow-[#FF5200]/20 disabled:opacity-70 cursor-pointer"
                >
                  {isUpdating ? <Loader2 className="animate-spin" size={16} /> : <><Save size={16} /> Save Profile</>}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Password Card */}
        <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] p-5 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 pb-4 border-b border-[#ECEEF2]">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] flex items-center justify-center text-[#FF5200]">
                <KeyRound size={18} />
              </div>
              <div>
                <h3 className="font-extrabold text-[#181A20] text-base">Password &amp; Security</h3>
                <p className="text-xs text-[#686B78]">Keep your agent login credentials secure.</p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const target = e.target as any;
                const currentPassword = target.currentPassword.value;
                const newPassword = target.newPassword.value;

                if (!currentPassword || !newPassword) return toast.error('Please fill all fields');

                try {
                  const res = await fetch('/api/user/change-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ currentPassword, newPassword }),
                  });
                  if (res.ok) {
                    toast.success('Password updated successfully!');
                    target.reset();
                  } else {
                    const data = await res.json();
                    toast.error(data.error || 'Failed to update password');
                  }
                } catch {
                  toast.error('Something went wrong');
                }
              }}
              className="space-y-4 mt-5"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">Current Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    name="currentPassword"
                    type="password"
                    placeholder="Enter current password"
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-sm font-semibold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">New Password</label>
                <div className="relative">
                  <Shield className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    name="newPassword"
                    type="password"
                    placeholder="Enter new password"
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] text-sm font-semibold text-[#181A20] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="hidden lg:block h-[68px]" />

              <div className="pt-3 border-t border-[#ECEEF2]">
                <button
                  type="submit"
                  className="w-full h-12 rounded-2xl bg-[#181A20] hover:bg-black text-white text-xs font-extrabold uppercase tracking-wider active:scale-[0.98] transition-all cursor-pointer"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {session?.user?.role === 'ADMIN' &&
        (session.user.phone || '').replace(/\D/g, '').slice(-10) === '6305593326' && (
          <SuperAgentDbPanel />
        )}
    </div>
  );
}
