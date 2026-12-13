'use client';

import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import { cn, formatTimeAgo } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  Send,
  Search,
  CheckCircle2,
  AlertCircle,
  Info,
  Loader2,
  Inbox,
  User,
  Megaphone,
  Trash2,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { CustomSelect } from '@/components/ui/CustomSelect';

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: string;
};

type GroupOption = { id: string; name: string };
type FilterTab = 'all' | 'unread' | 'members' | 'sent';

function getNotificationBadge(type: string) {
  switch (type) {
    case 'member_message':
      return {
        icon: <User size={16} />,
        label: 'Member',
        styles: 'bg-[#FFF3EC] text-[#FF5200] border-[#FFD9C4]',
        avatarBg: 'bg-[#FFF3EC] text-[#FF5200]',
      };
    case 'success':
      return {
        icon: <CheckCircle2 size={16} />,
        label: 'Success',
        styles: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        avatarBg: 'bg-emerald-50 text-emerald-700',
      };
    case 'warning':
      return {
        icon: <AlertCircle size={16} />,
        label: 'Reminder',
        styles: 'bg-amber-50 text-amber-800 border-amber-200',
        avatarBg: 'bg-amber-50 text-amber-800',
      };
    case 'error':
      return {
        icon: <AlertCircle size={16} />,
        label: 'Alert',
        styles: 'bg-rose-50 text-rose-700 border-rose-200',
        avatarBg: 'bg-rose-50 text-rose-700',
      };
    case 'auction':
      return {
        icon: <Megaphone size={16} />,
        label: 'Auction',
        styles: 'bg-[#FFF3EC] text-[#FF5200] border-[#FFD9C4]',
        avatarBg: 'bg-[#FFF3EC] text-[#FF5200]',
      };
    default:
      return {
        icon: <Info size={16} />,
        label: 'Update',
        styles: 'bg-[#F4F5F7] text-[#181A20] border-[#ECEEF2]',
        avatarBg: 'bg-[#F4F5F7] text-[#181A20]',
      };
  }
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isClearingAll, setIsClearingAll] = useState(false);

  const [broadcastGroupId, setBroadcastGroupId] = useState('all');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState('info');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [notifRes, groupsRes] = await Promise.all([
        fetch('/api/notifications'),
        fetch('/api/groups'),
      ]);
      const notifData = await notifRes.json();
      const groupsData = await groupsRes.json();

      if (notifRes.ok) {
        setNotifications(Array.isArray(notifData) ? notifData : []);
      }
      if (groupsRes.ok) {
        setGroups(Array.isArray(groupsData) ? groupsData : []);
      }
    } catch {
      toast.error('Failed to load messages');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      const matchesSearch =
        n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.message.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;
      if (filter === 'unread') return !n.read;
      if (filter === 'members') return n.type === 'member_message';
      if (filter === 'sent') return n.type !== 'member_message';
      return true;
    });
  }, [notifications, filter, searchQuery]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const memberMsgCount = notifications.filter((n) => n.type === 'member_message' && !n.read).length;

  const markAsRead = async (id: string) => {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      toast.success('Marked as read');
    } catch {
      toast.error('Could not mark as read');
    }
  };

  const clearAllMessages = async () => {
    if (notifications.length === 0) return;
    if (!window.confirm('Delete all messages from your inbox? This cannot be undone.')) return;

    setIsClearingAll(true);
    setNotifications([]);
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clearAll: true }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed');
      }
      toast.success('All messages cleared');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to clear messages');
      fetchData();
    } finally {
      setIsClearingAll(false);
    }
  };

  const sendBroadcast = async () => {
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) {
      toast.error('Enter a title and message');
      return;
    }
    setIsSending(true);
    try {
      const res = await fetch('/api/admin/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId: broadcastGroupId,
          title: broadcastTitle,
          message: broadcastMessage,
          type: broadcastType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success(data.message || 'Message sent to members');
      setBroadcastTitle('');
      setBroadcastMessage('');
      fetchData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-5 w-full min-w-0">
        {/* Clean White Header Card */}
        <div className="rounded-[22px] bg-white border border-[#ECEEF2] p-5 sm:p-6 shadow-[0_2px_10px_rgba(17,24,39,0.03)] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF3EC] text-[#FF5200] text-[11px] font-extrabold">
              <Bell size={12} />
              Messages Center
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#181A20]">
              Messages &amp; Broadcasts
            </h1>
            <p className="text-[#686B78] text-xs sm:text-sm">
              Send updates to any chit group and read member inquiries.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full md:w-auto">
            <div className="md:min-w-[115px] bg-[#F8F9FB] border border-[#ECEEF2] rounded-2xl p-3 text-center">
              <p className="text-2xl font-extrabold text-[#181A20] tabular-nums">{unreadCount}</p>
              <p className="text-[11px] font-bold text-[#686B78] mt-0.5">Unread</p>
            </div>
            <div className="md:min-w-[115px] bg-[#F8F9FB] border border-[#ECEEF2] rounded-2xl p-3 text-center">
              <p className="text-2xl font-extrabold text-[#FF5200] tabular-nums">{memberMsgCount}</p>
              <p className="text-[11px] font-bold text-[#686B78] mt-0.5">From Members</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Main Inbox */}
          <div className="lg:col-span-2 order-2 lg:order-1">
            <div className="bg-white rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)] overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[#ECEEF2] bg-[#F8F9FB] space-y-3">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide w-full sm:w-auto">
                    {(
                      [
                        { id: 'all' as FilterTab, label: 'All' },
                        { id: 'unread' as FilterTab, label: 'Unread' },
                        { id: 'members' as FilterTab, label: 'Members' },
                        { id: 'sent' as FilterTab, label: 'Sent Alerts' },
                      ] as const
                    ).map((tab) => {
                      const isActive = filter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFilter(tab.id)}
                          className={cn(
                            'h-9 px-3.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer border',
                            isActive
                              ? 'bg-[#FF5200] text-white border-[#FF5200]'
                              : 'bg-white text-[#686B78] border-[#ECEEF2] hover:border-[#FFD9C4]'
                          )}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllMessages}
                      disabled={isClearingAll}
                      className="text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all shrink-0 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      Clear Inbox
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78] pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search inbox by title or text..."
                    className="w-full h-11 pl-10 pr-16 rounded-2xl border border-[#E2E5EC] bg-white text-xs font-semibold text-[#181A20] focus:outline-none focus:ring-3 focus:ring-[#FF5200]/15 focus:border-[#FF5200]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs font-extrabold text-[#FF5200]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {isLoading ? (
                <div className="p-5 space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3 animate-pulse">
                      <div className="w-11 h-11 rounded-2xl bg-slate-100 shrink-0" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-4 bg-slate-100 rounded w-1/3" />
                        <div className="h-3 bg-slate-100 rounded w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="p-12 sm:p-20 text-center flex flex-col items-center justify-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center">
                    <Inbox size={26} />
                  </div>
                  <h3 className="text-sm font-extrabold text-[#181A20]">No messages found</h3>
                  <p className="text-xs text-[#686B78] max-w-xs leading-relaxed">
                    Direct member questions and sent group alerts appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  <AnimatePresence initial={false}>
                    {filteredNotifications.map((notif) => {
                      const badge = getNotificationBadge(notif.type);
                      return (
                        <motion.div
                          key={notif.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ duration: 0.18 }}
                          className={cn(
                            'p-4 sm:p-5 flex gap-3.5 transition-colors hover:bg-[#F8F9FB] relative',
                            !notif.read && 'bg-[#FFF8F4]/70 border-l-4 border-[#FF5200]'
                          )}
                        >
                          <div
                            className={cn(
                              'w-10 h-10 rounded-2xl text-xs font-extrabold flex items-center justify-center shrink-0',
                              badge.avatarBg
                            )}
                          >
                            {notif.type === 'member_message' ? notif.title.charAt(0).toUpperCase() : badge.icon}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border',
                                    badge.styles
                                  )}
                                >
                                  {badge.label}
                                </span>
                                {!notif.read && <span className="w-2 h-2 rounded-full bg-[#FF5200]" />}
                              </div>
                              <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                                {formatTimeAgo(notif.createdAt)}
                              </span>
                            </div>

                            <h4 className="text-sm font-extrabold text-[#181A20] mt-1.5 break-words">
                              {notif.title}
                            </h4>
                            <p className="text-xs sm:text-sm text-[#686B78] mt-1 leading-relaxed whitespace-pre-wrap break-words">
                              {notif.message}
                            </p>

                            {!notif.read && (
                              <button
                                type="button"
                                onClick={() => markAsRead(notif.id)}
                                className="mt-3 text-xs font-extrabold text-[#FF5200] hover:underline inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check size={14} />
                                Mark as read
                              </button>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* Broadcast Composer */}
          <div className="space-y-4 order-1 lg:order-2">
            <div className="bg-white p-5 sm:p-6 rounded-[22px] border border-[#ECEEF2] shadow-[0_2px_10px_rgba(17,24,39,0.03)]">
              <div className="flex items-center gap-3 pb-4 border-b border-[#ECEEF2]">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF3EC] text-[#FF5200] flex items-center justify-center shrink-0">
                  <Megaphone size={19} />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-[#181A20]">Compose Broadcast</h3>
                  <p className="text-xs text-[#686B78] font-medium">Notify group members instantly</p>
                </div>
              </div>

              <div className="space-y-3.5 mt-4">
                <div>
                  <label className="text-xs font-bold text-[#181A20] block mb-1.5">Target Group</label>
                  <CustomSelect
                    value={broadcastGroupId}
                    onChange={setBroadcastGroupId}
                    options={[
                      { value: 'all', label: 'All Active Groups' },
                      ...groups.map((g) => ({ value: g.id, label: g.name })),
                    ]}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#181A20] block mb-1.5">Alert Type</label>
                  <CustomSelect
                    value={broadcastType}
                    onChange={setBroadcastType}
                    options={[
                      { value: 'info', label: 'General Announcement' },
                      { value: 'success', label: 'Payment Confirmation' },
                      { value: 'warning', label: 'Payment Due Reminder' },
                      { value: 'auction', label: 'Chit Auction Alert' },
                    ]}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#181A20] block mb-1.5">Subject</label>
                  <input
                    type="text"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="e.g., Month 4 Chit Lift Winner"
                    className="w-full h-11 rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] px-3.5 text-xs font-semibold focus:outline-none focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 text-[#181A20]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#181A20] block mb-1.5">Message</label>
                  <textarea
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    rows={4}
                    className="w-full rounded-2xl bg-[#F8F9FB] border border-[#E2E5EC] p-3.5 text-xs font-medium focus:outline-none focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15 resize-none text-[#181A20] leading-relaxed"
                    placeholder="Write an update or due reminder for members..."
                  />
                </div>

                <button
                  type="button"
                  onClick={sendBroadcast}
                  disabled={isSending}
                  className="w-full h-11 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-extrabold transition-all flex items-center justify-center gap-2 disabled:opacity-60 shadow-sm shadow-[#FF5200]/20 active:scale-[0.98] cursor-pointer"
                >
                  {isSending ? <Loader2 size={16} className="animate-spin" /> : <Send size={14} />}
                  Send Broadcast
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
