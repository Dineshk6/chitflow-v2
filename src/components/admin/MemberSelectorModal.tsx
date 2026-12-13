'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, UserPlus, Loader2, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';

interface MemberSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (userId: string, chitCount: number) => void;
  isSubmitting: boolean;
}

export default function MemberSelectorModal({ isOpen, onClose, onSelect, isSubmitting }: MemberSelectorModalProps) {
  const [search, setSearch] = React.useState('');
  const [members, setMembers] = React.useState<any[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [chitCounts, setChitCounts] = React.useState<{ [userId: string]: number }>({});

  React.useEffect(() => {
    if (isOpen) {
      fetchMembers();
    }
  }, [isOpen]);

  const fetchMembers = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/customers');
      const data = await res.json();
      setMembers(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setIsLoading(false);
    }
  };

  const getChitCount = (userId: string) => chitCounts[userId] || 1;

  const updateChitCount = (userId: string, delta: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setChitCounts((prev) => {
      const curr = prev[userId] || 1;
      const next = Math.max(1, Math.min(20, curr + delta));
      return { ...prev, [userId]: next };
    });
  };

  const filtered = members.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      (m.email && m.email.toLowerCase().includes(search.toLowerCase())) ||
      (m.phone && m.phone.includes(search)) ||
      (m.mobile && m.mobile.includes(search))
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4">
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
            className="relative w-full sm:max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[88dvh]"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mt-3 sm:hidden shrink-0" />

            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#181A20]">Add Member to Group</h2>
                <p className="text-xs text-[#686B78] mt-0.5">Choose member and chit count.</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F5F7] hover:bg-slate-200 text-[#686B78] flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 border-b border-[#ECEEF2] bg-[#F8F9FB]">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78]" size={16} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, email, or mobile..."
                  className="w-full h-11 pl-10 pr-4 rounded-2xl bg-white border border-[#E2E5EC] focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 outline-none transition-all text-sm font-semibold text-[#181A20]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2 min-h-[280px]">
              {isLoading ? (
                <div className="flex items-center justify-center h-40">
                  <Loader2 className="animate-spin text-[#FF5200]" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-10 text-[#686B78] text-sm font-semibold">No members found</div>
              ) : (
                filtered.map((member) => {
                  const count = getChitCount(member.id);
                  return (
                    <div
                      key={member.id}
                      className="p-3.5 flex items-center justify-between rounded-2xl border border-[#ECEEF2] bg-white hover:border-[#FFD9C4] transition-all gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center font-extrabold text-sm shrink-0">
                          {member.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="text-left min-w-0">
                          <p className="text-sm font-extrabold text-[#181A20] truncate">{member.name}</p>
                          <p className="text-xs text-[#686B78] font-medium truncate">
                            {member.phone || member.mobile || member.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center bg-[#F4F5F7] border border-[#ECEEF2] rounded-xl p-1">
                          <button
                            type="button"
                            onClick={(e) => updateChitCount(member.id, -1, e)}
                            disabled={count <= 1}
                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-white text-[#181A20] disabled:opacity-40 active:scale-95 cursor-pointer"
                          >
                            <Minus size={13} strokeWidth={2.5} />
                          </button>
                          <span className="w-8 text-center text-xs font-extrabold text-[#181A20] select-none tabular-nums">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => updateChitCount(member.id, 1, e)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-white text-[#181A20] active:scale-95 cursor-pointer"
                          >
                            <Plus size={13} strokeWidth={2.5} />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => onSelect(member.id, count)}
                          className="h-9 px-3.5 rounded-xl bg-[#FF5200] hover:bg-[#E64A00] text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                        >
                          <UserPlus size={14} />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
