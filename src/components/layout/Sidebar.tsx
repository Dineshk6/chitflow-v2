'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, LogOut, Layers, Loader2, Settings, Users, Receipt, Trophy, BarChart3, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigation } from './NavigationProgress';
import { useSession } from 'next-auth/react';
import { clearAllAuthSessions } from '@/lib/auth-client';
import { ChitFlowMark } from '@/components/brand/ChitFlowLogo';

const springSmooth = { type: 'spring' as const, stiffness: 320, damping: 32 };

const primaryNav = [
  { name: 'Groups & Payments', icon: Layers, href: '/admin/dashboard' },
  { name: 'Member Directory', icon: Users, href: '/admin/customers' },
  { name: 'Messages', icon: Bell, href: '/admin/notifications' },
  { name: 'Settings', icon: Settings, href: '/admin/settings' },
];

const secondaryNav = [
  { name: 'Collections', icon: Receipt, href: '/admin/collections' },
  { name: 'Winners Hall', icon: Trophy, href: '/admin/winners' },
  { name: 'Reports', icon: BarChart3, href: '/admin/reports' },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
}

export default function Sidebar({ isOpen, onClose, collapsed = false }: SidebarProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const { startNavigation } = useNavigation();
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [showLogoutModal, setShowLogoutModal] = React.useState(false);

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await clearAllAuthSessions();
    } finally {
      setIsLoggingOut(false);
      setShowLogoutModal(false);
      router.push('/');
    }
  };

  const userName = session?.user?.name || 'Agent';
  const userInitials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const navigateTo = (href: string) => {
    startNavigation();
    setPendingHref(href);
    onClose?.();
    router.replace(href);
  };

  const renderNavList = (items: typeof primaryNav) =>
    items.map((item) => {
      const isActive =
        item.href === '/admin/dashboard'
          ? pathname.startsWith('/admin/dashboard') || pathname.startsWith('/admin/groups')
          : pathname.startsWith(item.href);
      const isPending = pendingHref === item.href;

      return (
        <button
          key={item.href}
          type="button"
          title={collapsed ? item.name : undefined}
          onClick={() => navigateTo(item.href)}
          disabled={isPending}
          className={cn(
            'w-full flex items-center gap-3 rounded-2xl border transition-all cursor-pointer text-left',
            collapsed ? 'justify-center p-2.5' : 'px-3.5 py-2.5',
            isActive
              ? 'bg-[#FFF3EC] border-[#FFD9C4] text-[#FF5200]'
              : 'bg-transparent border-transparent text-[#686B78] hover:bg-[#F8F9FB] hover:text-[#181A20]',
            isPending && 'opacity-60 cursor-not-allowed'
          )}
        >
          <item.icon
            size={18}
            strokeWidth={isActive ? 2.4 : 2}
            className={cn('shrink-0', isActive ? 'text-[#FF5200]' : 'text-[#686B78]')}
          />
          {!collapsed && (
            <span className={cn('text-[13px] truncate', isActive ? 'font-extrabold' : 'font-semibold')}>
              {item.name}
            </span>
          )}
          {!collapsed && isActive && (
            <span className="ml-auto w-2 h-2 rounded-full bg-[#FF5200] shrink-0" />
          )}
        </button>
      );
    });

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#ECEEF2] overflow-hidden">
      {/* Brand Header */}
      <div
        className={cn(
          'shrink-0 h-16 border-b border-[#ECEEF2] flex items-center justify-between transition-all',
          collapsed ? 'px-3 justify-center' : 'px-4'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ChitFlowMark size={collapsed ? 36 : 34} />
          <AnimatePresence mode="wait">
            {!collapsed && (
              <motion.div
                key="brand"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.12 }}
                className="min-w-0 overflow-hidden"
              >
                <p className="text-[#181A20] font-extrabold text-[17px] tracking-tight leading-none">
                  Chit<span className="text-[#FF5200]">Flow</span>
                </p>
                <p className="text-[#686B78] font-bold text-[10px] uppercase tracking-wider mt-1">
                  Agent Console
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden w-8 h-8 rounded-full bg-[#F4F5F7] text-[#686B78] flex items-center justify-center"
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className={cn('flex-1 overflow-y-auto flex flex-col gap-1', collapsed ? 'p-2.5' : 'p-3.5')}>
        {!collapsed && (
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 px-3 mb-1">
            Main
          </p>
        )}
        <div className="space-y-1">{renderNavList(primaryNav)}</div>

        {!collapsed && (
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 px-3 mt-5 mb-1">
            Insights
          </p>
        )}
        <div className={cn('space-y-1', collapsed && 'mt-3 pt-3 border-t border-slate-100')}>
          {renderNavList(secondaryNav)}
        </div>
      </nav>

      {/* Footer */}
      <div className={cn('shrink-0 border-t border-[#ECEEF2] flex flex-col gap-2', collapsed ? 'p-2.5' : 'p-3.5')}>
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2]',
            collapsed ? 'justify-center p-2' : 'p-2.5'
          )}
          title={collapsed ? userName : undefined}
        >
          <div className="w-8 h-8 rounded-xl bg-[#FF5200] flex items-center justify-center text-white text-xs font-extrabold shrink-0">
            {userInitials}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-[#181A20] text-xs font-extrabold truncate">{userName}</p>
              <p className="text-[#686B78] text-[10px] font-bold uppercase tracking-wider">Admin Agent</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          disabled={isLoggingOut}
          title={collapsed ? 'Sign out' : undefined}
          className="w-full h-10 flex items-center justify-center gap-2 rounded-2xl border border-[#E2E5EC] bg-white text-[#686B78] hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-xs font-bold transition-all cursor-pointer"
        >
          {isLoggingOut ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 252 }}
        transition={{ type: 'tween', duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="hidden lg:flex flex-col shrink-0 h-screen sticky top-0 z-20 overflow-hidden"
      >
        {SidebarContent}
      </motion.aside>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px] z-40 lg:hidden"
          />
        )}
        {isOpen && (
          <motion.aside
            key="mobile-sidebar"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={springSmooth}
            className="fixed inset-y-0 left-0 w-72 z-50 lg:hidden shadow-2xl flex flex-col"
          >
            {SidebarContent}
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLogoutModal && (
          <LogoutModal
            onClose={() => setShowLogoutModal(false)}
            onConfirm={handleLogout}
            isLoggingOut={isLoggingOut}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function LogoutModal({
  onClose,
  onConfirm,
  isLoggingOut,
}: {
  onClose: () => void;
  onConfirm: () => void;
  isLoggingOut: boolean;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="hidden"
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4"
    >
      <motion.div
        variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
      />
      <motion.div
        variants={{
          hidden: { opacity: 0, y: 24, scale: 0.98 },
          visible: { opacity: 1, y: 0, scale: 1 },
        }}
        transition={springSmooth}
        className="relative w-full sm:max-w-sm bg-white border border-[#ECEEF2] rounded-t-[28px] sm:rounded-[28px] p-6 text-center shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-4 sm:hidden" />
        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center mx-auto mb-4 text-rose-600">
          <LogOut size={22} />
        </div>
        <h3 className="text-[#181A20] text-lg font-extrabold tracking-tight">Sign out?</h3>
        <p className="text-[#686B78] text-sm mt-1.5 mb-6 leading-relaxed">
          You&apos;ll need to sign in again to access the agent workspace.
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoggingOut}
            className="h-11 rounded-2xl border border-[#E2E5EC] bg-white hover:bg-[#F4F5F7] text-[#181A20] text-sm font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoggingOut}
            className="h-11 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLoggingOut ? <Loader2 size={15} className="animate-spin" /> : 'Sign out'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
