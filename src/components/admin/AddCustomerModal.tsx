'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Phone, Loader2, UserPlus, Hash } from 'lucide-react';
import { toast } from 'sonner';
import { CustomSelect } from '@/components/ui/CustomSelect';

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddCustomerModal({ isOpen, onClose, onSuccess }: AddCustomerModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    groupId: '',
    chitCount: 1,
  });

  useEffect(() => {
    if (!isOpen) return;
    setIsLoadingGroups(true);
    fetch('/api/groups')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setGroups(data);
          setFormData((prev) => ({
            ...prev,
            groupId: prev.groupId || (data[0]?.id ?? ''),
          }));
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingGroups(false));
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.groupId) {
      toast.error('Please select a chit group first');
      return;
    }
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/admin/customers/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok) {
        onSuccess();
        onClose();
        setFormData({ name: '', phone: '', groupId: groups[0]?.id || '', chitCount: 1 });
      } else {
        throw new Error(data.error || 'Failed to add member');
      }
    } catch (error: any) {
      toast.error(error.message || 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            className="relative w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-[#ECEEF2] max-h-[90dvh] flex flex-col"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mt-3 sm:hidden shrink-0" />

            <div className="px-6 py-4 sm:p-6 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#181A20]">Add New Member</h2>
                <p className="text-xs text-[#686B78] font-medium mt-0.5">Enroll member into a chit group</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-visible">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter member name"
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all text-sm font-semibold text-[#181A20]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">Mobile Number</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                  <input
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    placeholder="9876543210"
                    maxLength={10}
                    className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all text-sm font-semibold text-[#181A20]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-[#181A20] block">Chit Group</label>
                  <CustomSelect
                    disabled={isLoadingGroups || groups.length === 0}
                    value={formData.groupId}
                    onChange={(val) => setFormData({ ...formData, groupId: val })}
                    placeholder={isLoadingGroups ? 'Loading groups...' : 'No groups created yet'}
                    options={groups.map((g) => ({ value: g.id, label: g.name }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#181A20] block">Chits</label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={formData.chitCount}
                      onChange={(e) => setFormData({ ...formData, chitCount: Math.max(1, Number(e.target.value) || 1) })}
                      className="w-full h-12 pl-9 pr-3 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all text-sm font-bold text-[#181A20] tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-[#686B78]">
                Members sign in directly using their 10-digit mobile number from the Member Portal.
              </p>

              <div className="pt-2 flex gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-12 rounded-2xl border border-[#ECEEF2] font-bold text-[#686B78] hover:bg-[#F8F9FB] transition-all text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !formData.groupId}
                  className="flex-[2] h-12 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold shadow-md shadow-[#FF5200]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60 text-xs cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : <><UserPlus size={18} /> Add Member</>}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
