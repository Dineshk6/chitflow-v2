'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Database,
  RefreshCw,
  Trash2,
  AlertTriangle,
  HardDrive,
  Layers,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { cn } from '@/lib/utils';

interface CollectionStat {
  name: string;
  count: number;
  dataBytes: number;
  storageBytes: number;
  indexBytes: number;
  totalBytes: number;
}

interface GroupItem {
  id: string;
  name: string;
  totalAmount: number;
  duration: number;
  _count: {
    members: number;
    payments: number;
    auctions: number;
  };
}

interface UserItem {
  id: string;
  name: string;
  phone: string | null;
  role: string;
}

interface DbStatsResponse {
  dbName: string;
  totalCollections: number;
  totalObjects: number;
  dataSize: number;
  storageSize: number;
  indexSize: number;
  totalDiskBytes: number;
  collections: CollectionStat[];
  groups: GroupItem[];
  users: UserItem[];
}

type ConfirmAction =
  | {
      action: 'CLEAR_NOTIFICATIONS' | 'CLEAR_TRANSACTIONS' | 'CLEAR_ALL_CHITS' | 'FACTORY_RESET' | 'DELETE_GROUP' | 'DELETE_USER';
      title: string;
      description: string;
      requireText?: string;
      targetId?: string;
      dangerLabel: string;
    }
  | null;

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export default function SuperAgentDbPanel() {
  const [stats, setStats] = useState<DbStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmAction>(null);
  const [confirmInput, setConfirmInput] = useState('');

  const applyDbStats = (data: DbStatsResponse) => {
    setStats(data);
    setSelectedGroupId((prev) =>
      prev && data.groups.some((g) => g.id === prev) ? prev : data.groups[0]?.id || ''
    );
    setSelectedUserId((prev) =>
      prev && data.users.some((u) => u.id === prev) ? prev : data.users[0]?.id || ''
    );
  };

  const fetchDbStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/db-tools', { cache: 'no-store' });
      if (!res.ok) {
        setStats(null);
        return;
      }
      const data: DbStatsResponse = await res.json();
      applyDbStats(data);
    } catch {
      toast.error('Failed to load database stats');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/admin/db-tools', { cache: 'no-store' });
        if (!res.ok) {
          if (!cancelled) setStats(null);
          return;
        }
        const data: DbStatsResponse = await res.json();
        if (!cancelled) applyDbStats(data);
      } catch {
        if (!cancelled) toast.error('Failed to load database stats');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runAction = async () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.requireText && confirmInput.trim().toUpperCase() !== pendingConfirm.requireText) {
      toast.error(`Type ${pendingConfirm.requireText} to confirm`);
      return;
    }
    setExecuting(true);
    try {
      const res = await fetch('/api/admin/db-tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: pendingConfirm.action,
          targetId: pendingConfirm.targetId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Action failed');
        return;
      }
      toast.success(data.message || 'Database updated');
      setPendingConfirm(null);
      setConfirmInput('');
      await fetchDbStats();
    } catch {
      toast.error('Something went wrong');
    } finally {
      setExecuting(false);
    }
  };

  const openConfirm = (cfg: ConfirmAction) => {
    setConfirmInput('');
    setPendingConfirm(cfg);
  };

  const selectedGroup = stats?.groups.find((g) => g.id === selectedGroupId);
  const selectedUser = stats?.users.find((u) => u.id === selectedUserId);
  const atlasRefPct = stats ? Math.min(100, (stats.totalDiskBytes / (512 * 1024 * 1024)) * 100) : 0;

  return (
    <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] p-5 sm:p-7 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ECEEF2]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
            <Database size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-extrabold text-[#181A20] text-base">Database Storage &amp; Cleanup</h3>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF3EC] border border-[#FFD9C4] text-[#FF5200] text-[10px] font-extrabold uppercase tracking-wider">
                6305593326 Only
              </span>
            </div>
            <p className="text-xs text-[#686B78]">
              Live MongoDB usage, collection counts, and safe delete / clear tools.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchDbStats}
          disabled={loading}
          className="h-9 px-3.5 rounded-xl border border-[#ECEEF2] bg-[#F8F9FB] hover:bg-[#F4F5F7] text-xs font-extrabold text-[#181A20] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {loading && !stats ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold text-[#686B78]">
          <Loader2 size={16} className="animate-spin text-[#FF5200]" />
          Loading MongoDB usage...
        </div>
      ) : !stats ? (
        <div className="py-6 text-center text-xs font-semibold text-[#686B78]">
          Unable to read live database metrics.
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2]">
              <p className="text-[11px] font-bold text-[#686B78]">Total Records</p>
              <p className="text-lg font-extrabold text-[#181A20] tabular-nums mt-0.5">
                {stats.totalObjects.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] font-semibold text-[#686B78]">{stats.totalCollections} collections</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2]">
              <p className="text-[11px] font-bold text-[#686B78]">Document Data</p>
              <p className="text-lg font-extrabold text-[#181A20] tabular-nums mt-0.5">
                {formatBytes(stats.dataSize)}
              </p>
              <p className="text-[11px] font-semibold text-[#686B78]">{stats.dataSize.toLocaleString('en-IN')} bytes</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2]">
              <p className="text-[11px] font-bold text-[#686B78]">Disk + Indexes</p>
              <p className="text-lg font-extrabold text-[#FF5200] tabular-nums mt-0.5">
                {formatBytes(stats.totalDiskBytes)}
              </p>
              <p className="text-[11px] font-semibold text-[#686B78]">
                {formatBytes(stats.storageSize)} store + {formatBytes(stats.indexSize)} idx
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2]">
              <p className="text-[11px] font-bold text-[#686B78]">512 MB M0 Ref</p>
              <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {atlasRefPct.toFixed(2)}%
              </p>
              <div className="w-full h-1.5 rounded-full bg-[#ECEEF2] overflow-hidden mt-1.5">
                <div
                  className="h-full rounded-full bg-[#FF5200]"
                  style={{ width: `${Math.max(2, atlasRefPct)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Collection Breakdown */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#181A20]">
              <Layers size={14} className="text-[#FF5200]" />
              Collections in <span className="font-mono text-[#686B78]">{stats.dbName}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {stats.collections.map((c) => (
                <div
                  key={c.name}
                  className="px-3 py-2.5 rounded-2xl border border-[#ECEEF2] bg-white flex flex-col justify-between gap-0.5"
                >
                  <span className="text-[11px] font-extrabold text-[#181A20] truncate">{c.name}</span>
                  <div className="flex items-baseline justify-between gap-1 text-[11px] text-[#686B78] tabular-nums">
                    <span className="font-bold text-[#FF5200]">{c.count} docs</span>
                    <span>{formatBytes(c.dataBytes)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Selective Delete Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[#ECEEF2]">
            {/* Delete a Specific Chit Group */}
            <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] space-y-3">
              <div>
                <p className="text-xs font-extrabold text-[#181A20]">Delete Chit Group</p>
                <p className="text-[11px] text-[#686B78]">
                  Removes the selected chit group along with its payments, auctions, bids, and enrollments.
                </p>
              </div>
              <CustomSelect
                value={selectedGroupId}
                onChange={setSelectedGroupId}
                placeholder="No chit groups found"
                disabled={stats.groups.length === 0}
                options={stats.groups.map((g) => ({
                  value: g.id,
                  label: `${g.name} (${g._count.members}m · ${g._count.payments}p)`,
                }))}
              />
              <button
                type="button"
                disabled={!selectedGroup || executing}
                onClick={() =>
                  selectedGroup &&
                  openConfirm({
                    action: 'DELETE_GROUP',
                    targetId: selectedGroup.id,
                    title: `Delete "${selectedGroup.name}"?`,
                    description: `This permanently deletes "${selectedGroup.name}", ${selectedGroup._count.members} enrollments, ${selectedGroup._count.payments} payments, and ${selectedGroup._count.auctions} auctions.`,
                    dangerLabel: 'Delete Chit Group',
                  })
                }
                className="w-full h-10 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 size={14} />
                Delete Selected Chit
              </button>
            </div>

            {/* Delete a Specific Member / User */}
            <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] space-y-3">
              <div>
                <p className="text-xs font-extrabold text-[#181A20]">Delete Member / User Account</p>
                <p className="text-[11px] text-[#686B78]">
                  Deletes the selected user and all their enrollments, payments, bids, and notifications.
                </p>
              </div>
              <CustomSelect
                value={selectedUserId}
                onChange={setSelectedUserId}
                placeholder="No other users found"
                disabled={stats.users.length === 0}
                options={stats.users.map((u) => ({
                  value: u.id,
                  label: `${u.name || 'Unnamed'} (${u.phone || 'No phone'} · ${u.role})`,
                }))}
              />
              <button
                type="button"
                disabled={!selectedUser || executing}
                onClick={() =>
                  selectedUser &&
                  openConfirm({
                    action: 'DELETE_USER',
                    targetId: selectedUser.id,
                    title: `Delete user "${selectedUser.name || selectedUser.phone}"?`,
                    description: `This permanently deletes this ${selectedUser.role} account (${selectedUser.phone || 'no phone'}) along with linked records.`,
                    dangerLabel: 'Delete User',
                  })
                }
                className="w-full h-10 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 size={14} />
                Delete Selected User
              </button>
            </div>
          </div>

          {/* Bulk Clear Actions */}
          <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/60 space-y-3">
            <div className="flex items-center gap-2 text-rose-800">
              <ShieldAlert size={16} className="shrink-0" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Bulk Clear &amp; Reset Data</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                type="button"
                disabled={executing}
                onClick={() =>
                  openConfirm({
                    action: 'CLEAR_NOTIFICATIONS',
                    title: 'Clear All Notifications?',
                    description: 'Deletes every row from the Notification collection while keeping chits, payments, and users.',
                    dangerLabel: 'Clear Notifications',
                  })
                }
                className="h-11 px-3 rounded-xl bg-white border border-[#ECEEF2] hover:border-rose-300 text-xs font-extrabold text-[#181A20] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={13} className="text-[#FF5200]" />
                Clear Alerts
              </button>

              <button
                type="button"
                disabled={executing}
                onClick={() =>
                  openConfirm({
                    action: 'CLEAR_TRANSACTIONS',
                    title: 'Clear Payments & Auctions?',
                    description: 'Deletes all Payments, Auctions, Bids, and Notifications. Chit groups and member accounts stay intact.',
                    requireText: 'DELETE',
                    dangerLabel: 'Clear Transactions',
                  })
                }
                className="h-11 px-3 rounded-xl bg-white border border-rose-200 hover:bg-rose-100/60 text-xs font-extrabold text-rose-700 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <HardDrive size={13} />
                Clear Payments
              </button>

              <button
                type="button"
                disabled={executing}
                onClick={() =>
                  openConfirm({
                    action: 'CLEAR_ALL_CHITS',
                    title: 'Delete All Chits & Data?',
                    description: 'Deletes all Chit Groups, Enrollments, Payments, Auctions, Bids, and Alerts. Login user accounts remain.',
                    requireText: 'DELETE',
                    dangerLabel: 'Delete All Chits',
                  })
                }
                className="h-11 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={13} />
                Clear All Chits
              </button>

              <button
                type="button"
                disabled={executing}
                onClick={() =>
                  openConfirm({
                    action: 'FACTORY_RESET',
                    title: 'Factory Reset Whole DB?',
                    description: 'Deletes ALL chits, payments, auctions, bids, notifications, AND all other user accounts. Only agent 6305593326 stays.',
                    requireText: 'DELETE',
                    dangerLabel: 'Factory Reset DB',
                  })
                }
                className="h-11 px-3 rounded-xl bg-[#181A20] hover:bg-black text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle size={13} className="text-[#FF5200]" />
                Reset Whole DB
              </button>
            </div>
          </div>
        </>
      )}

      {/* Confirmation Bottom Sheet / Modal */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px] sm:p-4">
          <div className="bg-white rounded-t-[28px] sm:rounded-[28px] max-w-md w-full shadow-2xl border border-[#ECEEF2] p-6 space-y-4">
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-[#181A20]">{pendingConfirm.title}</h4>
                  <p className="text-xs text-[#686B78] mt-0.5">{pendingConfirm.description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="w-8 h-8 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {pendingConfirm.requireText && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#181A20] block">
                  Type <span className="font-mono text-rose-600">{pendingConfirm.requireText}</span> to confirm
                </label>
                <input
                  type="text"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder={pendingConfirm.requireText}
                  className="w-full h-11 px-3.5 rounded-2xl border border-[#E2E5EC] bg-[#F8F9FB] text-sm font-extrabold text-[#181A20] focus:bg-white focus:border-rose-500 outline-none"
                />
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={executing}
                onClick={() => setPendingConfirm(null)}
                className="flex-1 h-11 rounded-2xl bg-[#F4F5F7] text-[#686B78] text-xs font-extrabold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  executing ||
                  (Boolean(pendingConfirm.requireText) &&
                    confirmInput.trim().toUpperCase() !== pendingConfirm.requireText)
                }
                onClick={runAction}
                className="flex-[1.5] h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {executing ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={14} />}
                {pendingConfirm.dangerLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
