'use client';

import React from 'react';
import { Search, Bell, Menu, MessageCircle, X } from 'lucide-react';
import { cn, formatTimeAgo } from '@/lib/utils';
import { useSession } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChitFlowMark } from '@/components/brand/ChitFlowLogo';

interface NavbarProps {
  onMenuClick?: () => void;
}

function getPageTitle(pathname: string): string {
  if (pathname.startsWith('/admin/groups')) return 'Group Details';
  if (pathname.startsWith('/admin/notifications')) return 'Messages';
  if (pathname.startsWith('/admin/customers')) return 'Members';
  if (pathname.startsWith('/admin/collections')) return 'Collections';
  if (pathname.startsWith('/admin/winners')) return 'Winners';
  if (pathname.startsWith('/admin/reports')) return 'Reports';
  if (pathname.startsWith('/admin/settings')) return 'Settings';
  return 'ChitFlow';
}

export default function Navbar({ onMenuClick }: NavbarProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [notifications, setNotifications] = React.useState<any[]>([]);
  const [isNotifOpen, setIsNotifOpen] = React.useState(false);
  const [navSearch, setNavSearch] = React.useState('');
  const notifRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (session) fetchNotifications();
  }, [session]);

  React.useEffect(() => {
    if (!isNotifOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setIsNotifOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsNotifOpen(false);
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isNotifOpen]);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      const data = await res.json();
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      /* ignore */
    }
  };

  const markAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) fetchNotifications();
    } catch {
      fetchNotifications();
    }
  };

  const clearAllMessages = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (notifications.length === 0) return;
    setNotifications([]);
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clearAll: true }),
      });
      if (!res.ok) fetchNotifications();
    } catch {
      fetchNotifications();
    }
  };

  React.useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 0);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = navSearch.trim();
    router.push(q ? `/admin/dashboard?q=${encodeURIComponent(q)}` : '/admin/dashboard');
  };

  const isAdmin = session?.user?.role === 'ADMIN';
  const unreadCount = notifications.filter((n) => !n.read).length;
  const memberMessages = notifications.filter((n) => n.type === 'member_message');
  const userName = session?.user?.name || 'Agent';
  const userInitials = userName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-14 lg:h-16 items-center gap-3 px-3.5 sm:px-6 bg-white border-b border-[#ECEEF2] transition-shadow safe-top',
        isScrolled && 'shadow-[0_4px_16px_rgba(17,24,39,0.04)]'
      )}
    >
      {/* Left — Menu + Mobile Title + Desktop Search */}
      <div className="flex flex-1 items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="w-10 h-10 rounded-2xl border border-[#ECEEF2] bg-[#F4F5F7] hover:bg-[#FFF3EC] hover:text-[#FF5200] hover:border-[#FFD9C4] flex items-center justify-center text-[#181A20] shrink-0 transition-all active:scale-95 cursor-pointer"
          aria-label="Toggle menu"
        >
          <Menu size={18} />
        </button>

        <div className="lg:hidden flex items-center gap-2.5 min-w-0">
          <ChitFlowMark size={28} />
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold tracking-tight text-[#181A20] truncate leading-none">
              {getPageTitle(pathname)}
            </p>
            <p className="text-[10px] font-semibold text-[#686B78] mt-0.5 truncate">
              Agent Console
            </p>
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="hidden md:flex relative w-full max-w-sm min-w-0">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686B78] pointer-events-none"
          />
          <input
            type="text"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder="Search groups..."
            className="w-full h-10 pl-10 pr-4 rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] text-[#181A20] text-xs font-semibold outline-none placeholder:text-slate-400 transition-all focus:bg-white focus:border-[#FF5200] focus:ring-3 focus:ring-[#FF5200]/15"
          />
        </form>
      </div>

      {/* Right — Notifications + User Avatar */}
      <div className="flex items-center gap-2.5 shrink-0" ref={notifRef}>
        <button
          type="button"
          onClick={() => setIsNotifOpen((open) => !open)}
          className={cn(
            'relative w-10 h-10 rounded-2xl border flex items-center justify-center transition-all active:scale-95 cursor-pointer',
            isNotifOpen
              ? 'bg-[#FFF3EC] border-[#FFD9C4] text-[#FF5200]'
              : 'bg-[#F4F5F7] border-[#ECEEF2] text-[#181A20] hover:bg-[#FFF3EC] hover:text-[#FF5200]'
          )}
          aria-label="Notifications"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#FF5200] text-white text-[10px] font-extrabold rounded-full flex items-center justify-center border-2 border-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* Notifications dropdown / mobile sheet */}
        {isNotifOpen && (
          <>
            <div className="fixed inset-0 sm:hidden bg-slate-900/35 z-40" aria-hidden />
            <div
              className="fixed left-3 right-3 top-[4.25rem] max-h-[min(28rem,calc(100dvh-6rem))] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[23rem] sm:max-h-[26rem] z-50 bg-white border border-[#ECEEF2] rounded-[22px] overflow-hidden flex flex-col shadow-2xl shadow-slate-900/10"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3.5 border-b border-[#ECEEF2] bg-[#F8F9FB] flex justify-between items-center shrink-0">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#181A20]">
                    Messages
                  </span>
                  {memberMessages.length > 0 && (
                    <p className="text-[11px] text-[#FF5200] font-bold mt-0.5">
                      {memberMessages.filter((m) => !m.read).length} unread from members
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllMessages}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsNotifOpen(false)}
                    className="w-7 h-7 rounded-full border border-[#ECEEF2] bg-white text-[#686B78] flex items-center justify-center hover:text-[#181A20] cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="py-12 px-4 text-center">
                    <MessageCircle size={28} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-xs text-[#686B78] font-bold">No messages yet</p>
                  </div>
                ) : (
                  notifications.slice(0, 8).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => markAsRead(n.id)}
                      className={cn(
                        'w-full px-4 py-3 text-left transition-colors block cursor-pointer hover:bg-[#F8F9FB]',
                        !n.read ? 'bg-[#FFF8F4]' : 'bg-white'
                      )}
                    >
                      {n.type === 'member_message' && (
                        <span className="text-[10px] font-extrabold uppercase text-[#FF5200] bg-[#FFF3EC] px-2 py-0.5 rounded-full mb-1.5 inline-block">
                          Member
                        </span>
                      )}
                      <p className="text-xs font-extrabold text-[#181A20]">{n.title}</p>
                      <p className="text-xs text-[#686B78] mt-0.5 leading-relaxed line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-slate-400 font-semibold mt-1">{formatTimeAgo(n.createdAt)}</p>
                    </button>
                  ))
                )}
              </div>

              {isAdmin && (
                <div className="p-3 border-t border-[#ECEEF2] bg-[#F8F9FB] shrink-0">
                  <Link
                    href="/admin/notifications"
                    onClick={() => setIsNotifOpen(false)}
                    className="flex items-center justify-center h-10 rounded-2xl bg-[#FF5200] hover:bg-[#E64A00] text-white text-xs font-bold transition-colors"
                  >
                    Open Messages Center
                  </Link>
                </div>
              )}
            </div>
          </>
        )}

        {/* User Avatar */}
        <Link
          href="/admin/settings"
          title={userName}
          className="w-10 h-10 rounded-2xl bg-[#FF5200] flex items-center justify-center text-white text-xs font-extrabold shrink-0 shadow-xs shadow-[#FF5200]/20"
        >
          {userInitials}
        </Link>
      </div>
    </header>
  );
}
