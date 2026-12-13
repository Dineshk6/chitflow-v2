'use client';

import React from 'react';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import { motion, AnimatePresence } from 'framer-motion';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Layers, Receipt, Users, Bell } from 'lucide-react';
import { cn } from '@/lib/utils';

const mobileBottomNav = [
  { name: 'Groups', icon: Layers, href: '/admin/dashboard' },
  { name: 'Collect', icon: Receipt, href: '/admin/collections' },
  { name: 'Members', icon: Users, href: '/admin/customers' },
  { name: 'Messages', icon: Bell, href: '/admin/notifications' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  const handleMenuClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setCollapsed((c) => !c);
    } else {
      setIsSidebarOpen(true);
    }
  };

  React.useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/admin/login');
    }
  }, [status, router]);

  if (status === 'loading') {
    return (
      <div className="app-shell-bg min-h-screen flex">
        <div className="hidden lg:block w-64 border-r border-[#ECEEF2] bg-white animate-pulse" />
        <div className="flex-1 p-4 sm:p-6 space-y-5">
          <div className="h-14 bg-white rounded-2xl border border-[#ECEEF2] animate-pulse" />
          <div className="h-28 bg-white rounded-[20px] border border-[#ECEEF2] animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-white rounded-[20px] border border-[#ECEEF2] animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (status === 'authenticated' && session?.user?.role !== 'ADMIN') {
    return (
      <div className="app-shell-bg flex items-center justify-center min-h-screen p-4">
        <div className="surface-card max-w-md w-full p-7 text-center space-y-4">
          <h1 className="text-2xl font-extrabold text-rose-600">Access Denied</h1>
          <p className="text-[#686B78] text-sm">Your account does not have Agent permissions.</p>
          <button
            type="button"
            onClick={() => router.push('/auth/admin/login')}
            className="btn-primary w-full"
          >
            Switch Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen app-shell-bg">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} collapsed={collapsed} />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onMenuClick={handleMenuClick} />

        <main className="flex-1 px-3.5 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-5 md:p-6 lg:p-7 lg:pb-10 overflow-y-auto overflow-x-hidden min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="max-w-6xl xl:max-w-7xl mx-auto w-full min-w-0"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Swiggy-Clean Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#ECEEF2] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(17,24,39,0.05)]"
      >
        <div className="grid grid-cols-4 h-16 max-w-md mx-auto px-2">
          {mobileBottomNav.map((item) => {
            const isActive =
              item.href === '/admin/dashboard'
                ? pathname.startsWith('/admin/dashboard') || pathname.startsWith('/admin/groups')
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-1 rounded-2xl transition-colors active:scale-95',
                  isActive ? 'text-[#FF5200]' : 'text-[#686B78]'
                )}
              >
                {isActive && (
                  <span className="absolute top-1 w-6 h-1 rounded-full bg-[#FF5200]" />
                )}
                <item.icon size={19} strokeWidth={isActive ? 2.5 : 2} />
                <span className={cn('text-[11px] leading-none', isActive ? 'font-extrabold' : 'font-semibold')}>
                  {item.name}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
