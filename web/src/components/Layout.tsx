import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Building2,
  IndianRupee,
  Users,
  ShieldCheck,
  Bell,
  LogOut,
  Menu,
  X,
  HardHat,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, UserRole } from '../lib/api';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tenders', label: 'Tenders & EMD', icon: FileSpreadsheet, roles: ['SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT'] },
  { to: '/projects', label: 'Projects & Sites', icon: Building2 },
  { to: '/finance', label: 'Finance & Billing', icon: IndianRupee, roles: ['SUPER_ADMIN', 'ACCOUNTANT', 'PROJECT_MANAGER'] },
  { to: '/attendance', label: 'Site Attendance', icon: Users },
  { to: '/audit', label: 'Audit & Alerts', icon: ShieldCheck, roles: ['SUPER_ADMIN', 'ACCOUNTANT'] },
];

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: string;
  is_read: boolean;
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    api<NotificationItem[]>('/reports/notifications')
      .then(setNotifications)
      .catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const activeNav =
    visibleNav.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to))) ||
    visibleNav[0];

  async function markRead(id: string) {
    await api(`/reports/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const DrawerContent = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="flex flex-col h-full bg-white/75 backdrop-blur-xl text-neutral-900 border-r border-white/60 shadow-xl">
      <div className="h-16 flex items-center justify-between px-5 bg-neutral-950/95 backdrop-blur-xl text-white border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center text-white">
            <HardHat className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-sm tracking-wide text-white">CIVIL ERP</div>
            <div className="text-[11px] text-orange-400 font-medium">Gov. Infrastructure</div>
          </div>
        </div>
        {onNavigate && (
          <button onClick={onNavigate} className="p-1.5 rounded-lg text-neutral-300 hover:bg-neutral-800">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  isActive
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-neutral-800 hover:bg-orange-50 hover:text-orange-600'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-orange-500'}`} />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Compact User & Sign Out Card at Bottom of Fixed Sidebar */}
      <div className="p-3 border-t border-neutral-200/70 shrink-0">
        <div className="p-2.5 rounded-xl bg-neutral-950 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-orange-500 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
              {user?.fullName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{user?.fullName}</div>
              <div className="text-[10px] text-orange-400 font-semibold truncate">
                {user?.role.replace(/_/g, ' ')}
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-orange-500 text-white transition shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex text-neutral-900">
      {/* Perfectly Stable Fixed Desktop Side Drawer */}
      <aside className="hidden lg:block lg:w-64 shrink-0 lg:sticky lg:top-0 lg:h-screen">
        <DrawerContent />
      </aside>

      {/* Slide-out Side Drawer (Mobile & Tablet) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] z-10 shadow-2xl">
            <DrawerContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Transparent Glass Orange Top Navbar */}
        <header className="h-16 bg-orange-500/85 backdrop-blur-xl border-b border-white/30 text-white flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition"
              aria-label="Open side drawer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
              {activeNav?.label || 'Government Civil Contractor ERP'}
            </h1>
          </div>

          <div className="flex items-center gap-3 relative">
            <span className="hidden md:inline-flex items-center px-3 py-1 rounded-full bg-neutral-950 text-white text-[11px] font-bold tracking-wide">
              {user?.role.replace(/_/g, ' ')}
            </span>

            <button
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl bg-white/20 hover:bg-white/30 text-white transition"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-neutral-950 text-orange-400 text-[10px] font-extrabold flex items-center justify-center border-2 border-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white text-neutral-900 rounded-2xl shadow-2xl border border-neutral-200 p-3 z-30">
                <div className="text-xs font-bold text-neutral-900 uppercase tracking-wider mb-2">
                  Reminders & Alerts
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-2">No notifications.</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => markRead(n.id)}
                        className={`p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                          n.is_read
                            ? 'bg-neutral-50 border-neutral-200 text-neutral-500'
                            : 'bg-orange-50 border-orange-200 text-neutral-900'
                        }`}
                      >
                        <div className="font-bold">{n.title}</div>
                        <div className="mt-0.5 text-[11px]">{n.message}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-white/30">
              <div className="w-8 h-8 rounded-full bg-white text-neutral-950 text-xs font-extrabold flex items-center justify-center">
                {user?.fullName.slice(0, 2).toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        <main key={location.pathname} className="flex-1 p-2 sm:p-3 w-full animate-page-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
