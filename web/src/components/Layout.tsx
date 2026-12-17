import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  FileSpreadsheet,
  Building2,
  IndianRupee,
  Users,
  ShieldCheck,
  Bell,
  LogOut,
  Menu,
  X,
  Search,
  RefreshCw,
  HardHat,
  BookOpen,
  ChevronRight,
  CalendarDays,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, UserRole } from '../lib/api';
import { SpotlightTour, TourStep } from './SpotlightTour';

const APP_TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="nav-/tenders"]',
    route: '/tenders',
    badge: 'Step 1 · Tenders',
    title: 'Tenders & EMD (Comes First)',
    description:
      'Start here when a new government bid arrives. Track quotation, EMD, bid status, and click Award WO when won to create a project.',
  },
  {
    selector: '[data-tour="nav-/projects"]',
    route: '/projects',
    badge: 'Step 2 · Execution',
    title: 'Projects & Compliance Checklists',
    description:
      'Manage all 12+ sites. Open any project to complete its 13-point checklist (GREEN when all required items are done) and track Target vs Actual.',
  },
  {
    selector: '[data-tour="nav-/attendance"]',
    route: '/attendance',
    badge: 'Step 3 · Muster Roll',
    title: 'Site Attendance',
    description:
      'Site Manager marks Present/Half/Absent/Leave for all employees and clicks Submit Attendance. Site Staff sees only their own attendance.',
  },
  {
    selector: '[data-tour="nav-/finance"]',
    route: '/finance',
    badge: 'Step 4 · Billing',
    title: 'Finance & Billing',
    description:
      'Generate RA/Final bills, log client payments, expenses, EMD refunds, and export CSV or PDF reports.',
  },
  {
    selector: '[data-tour="nav-/"]',
    route: '/',
    badge: 'Step 5 · Overview',
    title: 'Main Dashboard',
    description:
      'See company-wide KPIs, execution bar chart, RED/GREEN checklist status, delayed sites, and live Attendance Arrived status.',
  },
  {
    selector: '[data-tour="nav-/audit"]',
    route: '/audit',
    badge: 'Step 6 · Audit',
    title: 'Audit & Operational Alerts',
    description:
      'Inspect every system action, user login, bill update, and attendance submission in chronological order.',
  },
  {
    selector: '[data-tour="global-search"]',
    badge: 'Quick Search',
    title: 'Search Anything',
    description:
      'Search across projects, employees, tenders, bills, or jump directly to any page from anywhere.',
  },
  {
    selector: '[data-tour="notifications"]',
    badge: 'Live Alerts',
    title: 'Reminders & Attendance Alerts',
    description:
      'Check pending EMD refunds, expiring compliance items, and Attendance Arrived alerts here.',
  },
];

interface NavItem {
  to: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Dashboard',
    subtitle: 'Explore information and activity across your construction sites',
    icon: LayoutGrid,
  },
  {
    to: '/tenders',
    label: 'Tenders',
    subtitle: 'Manage government bids, EMD payments, refunds, and work order awards',
    icon: FileSpreadsheet,
    roles: ['SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'PROJECT_MANAGER'],
  },
  {
    to: '/projects',
    label: 'Projects',
    subtitle: 'Multi-site work orders, physical vs financial progress & checklists',
    icon: Building2,
  },
  {
    to: '/finance',
    label: 'Finance & Billing',
    subtitle: 'EMD, BG, Security Deposit, RA/Final bills, expenses & calendar',
    icon: IndianRupee,
    roles: ['SUPER_ADMIN', 'ACCOUNTANT', 'PROJECT_MANAGER'],
  },
  {
    to: '/attendance',
    label: 'Site Attendance',
    subtitle: 'Daily employee muster roll and monthly site summaries',
    icon: Users,
  },
  {
    to: '/muster-register',
    label: 'Monthly Muster',
    subtitle: 'Full-month 1–31 attendance register & green/red calendar view',
    icon: CalendarDays,
    roles: ['SUPER_ADMIN', 'SITE_MANAGER'],
  },
  {
    to: '/audit',
    label: 'Audit & Alerts',
    subtitle: 'System audit logs and operational alerts',
    icon: ShieldCheck,
    roles: ['SUPER_ADMIN', 'ACCOUNTANT'],
  },
];

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: string;
  is_read: boolean;
  link?: string;
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [isRevealing, setIsRevealing] = useState(
    () => sessionStorage.getItem('civil_erp_just_logged_in') === '1'
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setNotifOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen]);

  useEffect(() => {
    if (isRevealing) return;
    if (localStorage.getItem('civil_erp_guide_seen') !== '1') {
      setGuideOpen(true);
    }
  }, [isRevealing]);

  function closeGuide() {
    localStorage.setItem('civil_erp_guide_seen', '1');
    setGuideOpen(false);
  }

  useEffect(() => {
    if (!isRevealing) return;
    const t = setTimeout(() => {
      sessionStorage.removeItem('civil_erp_just_logged_in');
      setIsRevealing(false);
    }, 1100);
    return () => clearTimeout(t);
  }, [isRevealing]);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [searchIndex, setSearchIndex] = useState<{
    projects: Array<{ id: string; work_order_number: string; name: string; site_location: string; client_department: string; project_manager_name?: string | null }>;
    tenders: Array<{ id: string; tender_number: string; title: string; department: string; location: string; emd_status: string }>;
    employees: Array<{ id: string; employee_code: string; full_name: string; designation: string; work_order_number?: string | null }>;
    bills: Array<{ id: string; bill_number: string; work_order_number: string; status: string }>;
  }>({ projects: [], tenders: [], employees: [], bills: [] });

  useEffect(() => {
    const refreshNotifs = () => {
      api<NotificationItem[]>('/reports/notifications')
        .then(setNotifications)
        .catch(() => {});
    };
    refreshNotifs();
    window.addEventListener('civil-erp-notifications-updated', refreshNotifs);

    Promise.all([
      api<typeof searchIndex.projects>('/projects').catch(() => []),
      api<typeof searchIndex.employees>('/attendance/employees').catch(() => []),
      user && ['SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'PROJECT_MANAGER'].includes(user.role)
        ? api<typeof searchIndex.tenders>('/tenders').catch(() => [])
        : Promise.resolve([]),
      user && ['SUPER_ADMIN', 'ACCOUNTANT', 'PROJECT_MANAGER'].includes(user.role)
        ? api<typeof searchIndex.bills>('/finance/bills').catch(() => [])
        : Promise.resolve([]),
    ]).then(([projects, employees, tenders, bills]) => {
      setSearchIndex({ projects, employees, tenders, bills });
    });

    return () => {
      window.removeEventListener('civil-erp-notifications-updated', refreshNotifs);
    };
  }, [user?.id, location.pathname]);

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

  function resolveNotificationRoute(n: NotificationItem): string {
    if (n.link) return n.link;
    const text = `${n.id} ${n.title} ${n.message}`.toLowerCase();
    if (text.includes('attendance') || n.id.startsWith('n-att')) return '/attendance';
    const woMatch = `${n.title} ${n.message}`.match(/WO-\d{4}-\d+/i);
    if (woMatch) {
      const matched = searchIndex.projects.find(
        (p) => p.work_order_number.toLowerCase() === woMatch[0].toLowerCase()
      );
      return matched ? `/projects/${matched.id}` : '/projects';
    }
    if (text.includes('checklist') || text.includes('project') || text.includes('site')) return '/projects';
    if (text.includes('bill') || text.includes('payment') || text.includes('expense') || text.includes('finance')) {
      return '/finance';
    }
    if (text.includes('emd') || text.includes('tender') || text.includes('bid') || text.includes('tnd-')) {
      return visibleNav.some((v) => v.to === '/tenders') ? '/tenders' : '/finance';
    }
    return visibleNav.some((v) => v.to === '/audit') ? '/audit' : '/';
  }

  function handleNotificationClick(n: NotificationItem) {
    const target = resolveNotificationRoute(n);
    setNotifOpen(false);
    if (!n.is_read) {
      markRead(n.id).catch(() => {});
    }
    navigate(target);
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const featureSuggestions = [
    ...visibleNav.map((n) => ({ label: n.label, sub: n.subtitle, to: n.to, kind: 'Page' })),
    ...(user && ['SUPER_ADMIN', 'TENDER_MANAGER'].includes(user.role)
      ? [{ label: 'Register New Tender', sub: 'Create government tender & EMD record', to: '/tenders', kind: 'Action' }]
      : []),
    ...(user && ['SUPER_ADMIN', 'ACCOUNTANT', 'PROJECT_MANAGER'].includes(user.role)
      ? [{ label: 'EMD, BG & Security Deposit', sub: 'Finance overview & calendar', to: '/finance', kind: 'Feature' }]
      : []),
    { label: 'Daily Attendance Muster', sub: 'Mark site staff present, half day, absent', to: '/attendance', kind: 'Feature' },
  ];

  const qLower = globalQuery.trim().toLowerCase();
  const matchedSuggestions = qLower
    ? [
        ...featureSuggestions
          .filter((f) => `${f.label} ${f.sub}`.toLowerCase().includes(qLower))
          .slice(0, 4),
        ...searchIndex.projects
          .filter((p) =>
            `${p.work_order_number} ${p.name} ${p.site_location} ${p.client_department} ${p.project_manager_name || ''}`
              .toLowerCase()
              .includes(qLower)
          )
          .slice(0, 4)
          .map((p) => ({
            label: `${p.work_order_number} · ${p.name}`,
            sub: `${p.site_location} · ${p.client_department}`,
            to: `/projects/${p.id}`,
            kind: 'Project',
          })),
        ...searchIndex.employees
          .filter((e) =>
            `${e.full_name} ${e.employee_code} ${e.designation} ${e.work_order_number || ''}`
              .toLowerCase()
              .includes(qLower)
          )
          .slice(0, 4)
          .map((e) => ({
            label: `${e.full_name} (${e.employee_code})`,
            sub: `${e.designation} · ${e.work_order_number || 'Unassigned'}`,
            to:
              user && ['SUPER_ADMIN', 'SITE_MANAGER'].includes(user.role)
                ? `/muster-register?emp=${encodeURIComponent(e.id)}`
                : `/attendance?q=${encodeURIComponent(e.full_name)}`,
            kind: 'Employee',
          })),
        ...searchIndex.tenders
          .filter((t) =>
            `${t.tender_number} ${t.title} ${t.department} ${t.location} ${t.emd_status}`
              .toLowerCase()
              .includes(qLower)
          )
          .slice(0, 4)
          .map((t) => ({
            label: `${t.tender_number} · ${t.title}`,
            sub: `${t.department} · EMD ${t.emd_status}`,
            to: `/tenders?q=${encodeURIComponent(t.tender_number)}`,
            kind: 'Tender',
          })),
        ...searchIndex.bills
          .filter((b) =>
            `${b.bill_number} ${b.work_order_number} ${b.status}`.toLowerCase().includes(qLower)
          )
          .slice(0, 3)
          .map((b) => ({
            label: `${b.bill_number} (${b.status})`,
            sub: `Work Order ${b.work_order_number}`,
            to: `/finance/bills/${encodeURIComponent(b.id)}`,
            kind: 'Bill',
          })),
      ]
    : featureSuggestions.slice(0, 6);

  function closeSearch() {
    setSearchFocused(false);
    searchInputRef.current?.blur();
  }

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    if (matchedSuggestions.length > 0 && qLower) {
      closeSearch();
      navigate(matchedSuggestions[0].to);
      return;
    }
    if (!globalQuery.trim()) return;
    closeSearch();
    navigate(`/projects?q=${encodeURIComponent(globalQuery.trim())}`);
  }

  return (
    <div
      className="min-h-screen relative"
      style={{
        background: 'radial-gradient(circle at 48% 48%, #283b32 0%, #141a16 70%)',
      }}
    >
      {/* Forest Green Civil Construction Backdrop visible while radial clip-path expands */}
      {isRevealing && (
        <div className="pointer-events-none fixed inset-0 z-0 flex items-start justify-start p-5">
          <div className="w-11 h-11 flex items-center justify-center animate-[spin_4s_linear_infinite]">
            <HardHat className="w-7 h-7 text-[#bbf7d0]" />
          </div>
        </div>
      )}

      <div className={`min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex bg-[#f4f3ef] text-[#141a16] relative z-10 ${isRevealing ? 'animate-app-reveal' : ''}`}>
      {/* Slim Floating Icon Rail / Expandable Drawer (Desktop) */}
      <aside
        className={`print:hidden hidden lg:flex flex-col sticky top-0 h-screen shrink-0 z-30 transition-all duration-200 ${
          sidebarExpanded ? 'w-64 p-3 pt-6' : 'w-20 py-5 px-3 items-center justify-between'
        }`}
      >
        {sidebarExpanded ? (
          <div className="flex-1 bg-white rounded-3xl border border-[#e7e6e1] shadow-[0_4px_20px_rgba(20,26,22,0.05)] p-3 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Top Civil ERP Header inside Drawer */}
              <div className="flex items-center justify-between px-2 pt-2 pb-3 border-b border-[#f0efe9]">
                <button
                  onClick={() => setSidebarExpanded(false)}
                  title="Collapse drawer"
                  className="flex items-center gap-2.5 text-[#1a4d3e] focus:outline-none"
                >
                  <HardHat className="w-5 h-5 shrink-0 text-[#1a4d3e]" />
                  <span className="text-sm font-extrabold text-[#141a16]">Civil ERP</span>
                </button>
                <button
                  onClick={() => setSidebarExpanded(false)}
                  title="Collapse drawer"
                  className="w-8 h-8 rounded-full bg-[#f4f3ef] flex items-center justify-center text-[#6c6b66] hover:text-[#141a16] focus:outline-none"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Links */}
              <nav className="flex flex-col gap-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      data-tour={`nav-${item.to}`}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition focus:outline-none ${
                          isActive
                            ? 'bg-[#141a16] text-white shadow-sm'
                            : 'text-[#6c6b66] hover:bg-[#f4f3ef] hover:text-[#141a16]'
                        }`
                      }
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            {/* Bottom User Profile & Sign Out */}
            <div className="pt-3 border-t border-[#f0efe9] flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#1a4d3e] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                  {user?.fullName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#141a16] truncate">{user?.fullName}</div>
                  <div className="text-[10px] text-[#71716d] font-semibold truncate">
                    {user?.role.replace(/_/g, ' ')}
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="w-8 h-8 rounded-full bg-[#f4f3ef] hover:bg-[#141a16] hover:text-white text-[#141a16] flex items-center justify-center transition shrink-0 focus:outline-none"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Top Civil Construction Icon (Click to Open Drawer) */}
            <button
              onClick={() => setSidebarExpanded(true)}
              className="group relative w-11 h-11 rounded-2xl bg-white border border-[#e7e6e1] shadow-sm flex items-center justify-center text-[#1a4d3e] hover:scale-105 transition focus:outline-none"
            >
              <HardHat className="w-5 h-5 shrink-0 text-[#1a4d3e]" />
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-14 z-50 whitespace-nowrap px-3 py-1.5 rounded-full bg-[#141a16] text-white text-xs font-semibold shadow-lg">
                Open Drawer
              </span>
            </button>

            {/* Center Floating Pill Nav Rail with Instant Hover Labels */}
            <nav className="bg-white rounded-full py-2.5 px-1.5 border border-[#e7e6e1] shadow-[0_4px_20px_rgba(20,26,22,0.05)] flex flex-col items-center gap-2">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    data-tour={`nav-${item.to}`}
                    className={({ isActive }) =>
                      `group relative w-10 h-10 rounded-full flex items-center justify-center transition focus:outline-none ${
                        isActive
                          ? 'bg-[#141a16] text-white shadow-sm'
                          : 'text-[#6c6b66] hover:bg-[#f4f3ef] hover:text-[#141a16]'
                      }`
                    }
                  >
                    <Icon className="w-[18px] h-[18px]" />
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-14 z-50 whitespace-nowrap px-3 py-1.5 rounded-full bg-[#141a16] text-white text-xs font-semibold shadow-lg">
                      {item.label}
                    </span>
                  </NavLink>
                );
              })}
            </nav>

            {/* Bottom Open Drawer, Logout & Avatar */}
            <div className="flex flex-col items-center gap-2.5">
              <button
                onClick={() => setSidebarExpanded(true)}
                className="group relative w-10 h-10 rounded-full bg-white border border-[#e7e6e1] text-[#6c6b66] hover:text-[#141a16] hover:border-[#141a16] flex items-center justify-center transition shadow-sm focus:outline-none"
              >
                <Menu className="w-4 h-4" />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-14 z-50 whitespace-nowrap px-3 py-1.5 rounded-full bg-[#141a16] text-white text-xs font-semibold shadow-lg">
                  Open Drawer
                </span>
              </button>
              <button
                onClick={handleLogout}
                className="group relative w-10 h-10 rounded-full bg-white border border-[#e7e6e1] text-[#6c6b66] hover:text-[#141a16] hover:border-[#141a16] flex items-center justify-center transition shadow-sm focus:outline-none"
              >
                <LogOut className="w-4 h-4" />
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-14 z-50 whitespace-nowrap px-3 py-1.5 rounded-full bg-[#141a16] text-white text-xs font-semibold shadow-lg">
                  Sign Out
                </span>
              </button>
              <div className="group relative w-10 h-10 rounded-full bg-[#1a4d3e] text-white text-xs font-extrabold flex items-center justify-center shadow-sm cursor-default">
                {user?.fullName.slice(0, 2).toUpperCase()}
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-14 z-50 whitespace-nowrap px-3 py-1.5 rounded-full bg-[#141a16] text-white text-xs font-semibold shadow-lg">
                  {user?.fullName} ({user?.role.replace(/_/g, ' ')})
                </span>
              </div>
            </div>
          </>
        )}
      </aside>

      {/* Mobile Slide-out Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#141a16]/45 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-64 bg-white h-full border-r border-[#e7e6e1] p-4 flex flex-col justify-between z-10 shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#e7e6e1]">
                <span className="font-extrabold text-sm text-[#141a16]">Civil Contractor ERP</span>
                <button onClick={() => setDrawerOpen(false)} className="p-1 text-[#6c6b66]">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setDrawerOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition ${
                          isActive
                            ? 'bg-[#141a16] text-white'
                            : 'text-[#52524e] hover:bg-[#f4f3ef]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </nav>
            </div>
            <button
              onClick={handleLogout}
              className="w-full py-2.5 rounded-2xl bg-[#141a16] text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Sign Out ({user?.fullName})
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden print:h-auto print:overflow-visible print:bg-white px-3 sm:px-5 lg:pl-1 pb-6 lg:pb-4 print:p-0">
        {/* Top Clean Header (Fixed on desktop) */}
        <header className="print:hidden shrink-0 z-20 bg-[#f4f3ef] pt-3 sm:pt-4 pb-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 px-0.5 sm:px-1">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 order-1">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden w-10 h-10 rounded-full bg-white border border-[#e7e6e1] flex items-center justify-center text-[#141a16] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#141a16] leading-tight truncate">
                {activeNav?.label}
              </h1>
              <p className="text-xs sm:text-sm text-[#71716d] mt-0.5 line-clamp-2 sm:truncate">{activeNav?.subtitle}</p>
            </div>
          </div>

          <div className="relative w-full max-w-2xl lg:max-w-none lg:w-[500px] xl:w-[580px] shrink-0 order-3 lg:order-2 mx-auto">
            <form
              data-tour="global-search"
              onSubmit={handleGlobalSearch}
              className="flex items-center bg-white rounded-full border border-[#e7e6e1] pl-5 pr-2 py-2 shadow-[0_2px_10px_rgba(20,26,22,0.04)] w-full"
            >
              <input
                ref={searchInputRef}
                type="text"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') closeSearch();
                }}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search pages, projects, employees, tenders..."
                className="flex-1 text-sm bg-transparent text-[#141a16] placeholder-[#9c9b96] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="w-10 h-10 rounded-full bg-[#141a16] text-white flex items-center justify-center hover:bg-[#1a4d3e] transition shrink-0"
              >
                <Search className="w-[18px] h-[18px]" />
              </button>
            </form>

            {searchFocused && (
              <div className="absolute left-0 right-0 top-14 bg-white rounded-3xl shadow-2xl border border-[#e7e6e1] p-2.5 z-50 max-h-80 overflow-y-auto">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#71716d]">
                  {qLower ? `Matches (${matchedSuggestions.length})` : 'Quick Pages & Features'}
                </div>
                {matchedSuggestions.length === 0 ? (
                  <div className="px-3 py-4 text-xs text-[#71716d] text-center">
                    No matches for &ldquo;{globalQuery}&rdquo;
                  </div>
                ) : (
                  <div className="space-y-1 mt-1">
                    {matchedSuggestions.map((item, idx) => (
                      <button
                        key={`${item.kind}-${item.label}-${idx}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setGlobalQuery('');
                          closeSearch();
                          navigate(item.to);
                        }}
                        className="w-full text-left px-3 py-2 rounded-2xl hover:bg-[#f4f3ef] transition flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#141a16] truncate">{item.label}</div>
                          <div className="text-[11px] text-[#71716d] truncate">{item.sub}</div>
                        </div>
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-[10px] font-bold">
                          {item.kind}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 relative lg:flex-1 order-2 lg:order-3">

            <button
              data-tour="guide-btn"
              type="button"
              onClick={() => setGuideOpen(true)}
              title="Step-by-step Guide"
              className="h-10 px-3.5 rounded-full bg-white border border-[#e7e6e1] flex items-center justify-center gap-1.5 text-[#141a16] hover:border-[#141a16] text-xs font-bold transition shadow-[0_2px_8px_rgba(20,26,22,0.03)] shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#1a4d3e]" />
              <span className="hidden sm:inline">Guide</span>
            </button>

            <button
              type="button"
              onClick={() => window.location.reload()}
              title="Refresh"
              className="w-10 h-10 rounded-full bg-white border border-[#e7e6e1] flex items-center justify-center text-[#141a16] hover:border-[#141a16] transition shadow-[0_2px_8px_rgba(20,26,22,0.03)] shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <div ref={notifContainerRef} className="relative">
              <button
                data-tour="notifications"
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative w-10 h-10 rounded-full bg-white border border-[#e7e6e1] flex items-center justify-center text-[#141a16] hover:border-[#141a16] transition shadow-[0_2px_8px_rgba(20,26,22,0.03)] shrink-0"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#dc2626] text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 w-[min(20rem,calc(100vw-1.5rem))] bg-white rounded-3xl shadow-xl border border-[#e7e6e1] p-4 z-30">
                  <div className="text-xs font-bold text-[#141a16] uppercase tracking-wider mb-2.5">
                    Reminders &amp; Alerts
                  </div>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#71716d] py-2">No notifications.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full text-left p-3 rounded-2xl border text-xs cursor-pointer transition flex items-center justify-between gap-2 group ${
                            n.is_read
                              ? 'bg-[#f4f3ef] border-transparent text-[#71716d] hover:bg-[#eae9e4]'
                              : 'bg-[#e8f5ee] border-[#bbf7d0] text-[#141a16] hover:border-[#1a4d3e]/40'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold">{n.title}</div>
                            <div className="mt-0.5 text-[11px]">{n.message}</div>
                          </div>
                          <ChevronRight className="w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main key={location.pathname} className="flex-1 min-h-0 lg:overflow-y-auto print:overflow-visible w-full animate-page-in">
          <Outlet />
        </main>
      </div>
      </div>

      {guideOpen && (
        <SpotlightTour
          steps={APP_TOUR_STEPS}
          onClose={closeGuide}
          onNavigate={(to) => navigate(to)}
        />
      )}
    </div>
  );
}
