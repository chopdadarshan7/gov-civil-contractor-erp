import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  FileSpreadsheet,
  IndianRupee,
  MoreHorizontal,
  TrendingUp,
  AlertCircle,
  Clock,
  Calendar,
  ChevronLeft,
  ChevronRight,
  HardHat,
} from 'lucide-react';
import { api, formatDate, formatINR } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

const HERO_SLIDES = [
  {
    label: 'Buildings & Civic Towers',
    short: 'Buildings',
    categories: ['BUILDING'],
    image: '/hero/buildings.jpg',
    alt: 'Buildings and civic towers construction',
  },
  {
    label: 'Highways & Flyovers',
    short: 'Highways',
    categories: ['ROAD', 'INFRASTRUCTURE'],
    image: '/hero/highways.jpg',
    alt: 'Highways and flyovers construction',
  },
  {
    label: 'Drainage & Box Culverts',
    short: 'Drainage',
    categories: ['DRAINAGE'],
    image: '/hero/drainage.jpg',
    alt: 'Drainage and box culverts construction',
  },
] as const;

interface DashboardData {
  kpis: {
    totalTenders: number;
    wonTenders: number;
    openTenders: number;
    activeProjects: number;
    totalProjects: number;
    delayedProjects: number;
    totalContractValue: number;
    avgPhysicalProgress: number;
    avgFinancialProgress: number;
    pendingEmdCount: number;
    pendingEmdAmount: number;
    pendingBillsCount: number;
    outstandingPayments: number;
    incompleteChecklistProjects: number;
    presentToday: number;
    markedToday: number;
    totalEmployees: number;
  };
  latestAttendanceSubmission?: {
    id: string;
    attendance_date: string;
    submitted_by_name: string;
    submitted_at: string;
    total_marked: number;
    present_count: number;
    half_count: number;
    absent_count: number;
    leave_count: number;
  } | null;
  siteStatuses: Array<{
    id: string;
    work_order_number: string;
    name: string;
    site_location: string;
    category: string;
    contract_amount: string;
    physical_progress: string;
    financial_progress: string;
    status: string;
    project_manager_name: string | null;
    required_checklist_count: number;
    completed_required_count: number;
    checklist_health: 'GREEN' | 'RED';
  }>;
  pendingChecklists: Array<{
    id: string;
    title: string;
    project_id: string;
    work_order_number: string;
    project_name: string;
    assignee_name: string | null;
    due_date: string | null;
  }>;
  upcomingTenders: Array<{
    id: string;
    tender_number: string;
    title: string;
    submission_deadline: string;
    emd_status: string;
  }>;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [activeBarIdx, setActiveBarIdx] = useState<number>(4);
  const [slideIdx, setSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<DashboardData>('/dashboard')
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, []);

  useEffect(() => {
    if (heroPaused) return;
    const timer = setTimeout(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearTimeout(timer);
  }, [heroPaused, slideIdx]);

  if (error) return <div className="p-4 bg-red-50 text-red-700 rounded-3xl text-sm">{error}</div>;
  if (!data) return <div className="p-8 text-center text-[#71716d] text-sm">Loading dashboard...</div>;

  const { kpis } = data;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.fullName?.split(' ')[0] || 'User';
  const todayLabel = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const activeSlide = HERO_SLIDES[slideIdx];
  const sectorSitesCount = data.siteStatuses.filter((s) =>
    (activeSlide.categories as readonly string[]).includes(s.category)
  ).length;

  const topCards = [
    {
      label: 'Total Projects',
      value: kpis.totalProjects,
      pill: `${kpis.activeProjects} Active`,
      pillGood: true,
      sub: `${kpis.delayedProjects} delayed · ${kpis.incompleteChecklistProjects} RED checklists`,
      icon: Building2,
      to: '/projects',
    },
    {
      label: 'Total Tenders',
      value: kpis.totalTenders,
      pill: `${kpis.wonTenders} Won`,
      pillGood: true,
      sub: `${kpis.openTenders} open · ${kpis.pendingEmdCount} EMD pending`,
      icon: FileSpreadsheet,
      to: '/tenders',
    },
    {
      label: 'Contract Value',
      value: formatINR(kpis.totalContractValue),
      pill: `${kpis.avgPhysicalProgress}% Phys`,
      pillGood: true,
      sub: `Outstanding ${formatINR(kpis.outstandingPayments)}`,
      icon: IndianRupee,
      to: '/finance',
    },
  ];

  // Top 7 sites as monthly/site execution bars matching the video's bar chart
  const chartBars = data.siteStatuses.slice(0, 7).map((s) => ({
    label: s.site_location.slice(0, 5),
    fullLabel: `${s.work_order_number} · ${s.site_location}`,
    pct: Math.max(12, Math.round(Number(s.physical_progress || 0))),
    amount: formatINR(s.contract_amount),
  }));

  const safeBarIdx = Math.min(activeBarIdx, Math.max(0, chartBars.length - 1));

  return (
    <div className="space-y-4">
      {/* Split Architectural Hero: Left Executive Greeting + Right Live Site Showcase */}
      <section
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4"
      >
        {/* Left 7 cols: Deep Forest & Charcoal Executive Card */}
        <div
          className="lg:col-span-7 rounded-3xl p-6 sm:p-7 text-white relative overflow-hidden flex flex-col justify-between gap-5 min-h-[220px] shadow-[0_6px_24px_rgba(20,26,22,0.10)]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(135deg, #141a16 0%, #1a4d3e 100%)',
            backgroundSize: '20px 20px, 100% 100%',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm text-xs font-medium text-white/90">
              <Calendar className="w-3.5 h-3.5 text-[#bbf7d0]" />
              {todayLabel}
            </span>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#bbf7d0]/15 border border-[#bbf7d0]/25 text-xs font-semibold text-[#bbf7d0] hover:bg-[#bbf7d0]/25 transition"
            >
              <Building2 className="w-3.5 h-3.5" />
              {kpis.totalProjects} Work Orders
            </Link>
          </div>

          <div>
            <h2 className="text-2xl sm:text-[30px] font-extrabold tracking-tight leading-tight">
              {greeting}, {firstName}! <span aria-hidden="true">👋</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/75 mt-1.5">
              Here&apos;s what&apos;s happening across your{' '}
              <span className="font-bold text-white">{kpis.activeProjects} active</span> projects today.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {HERO_SLIDES.map((slide, idx) => {
              const active = idx === slideIdx;
              return (
                <button
                  key={slide.label}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-[#141a16] shadow-sm'
                      : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white border border-white/10'
                  }`}
                >
                  <span className={`text-[10px] font-bold ${active ? 'text-[#1a4d3e]' : 'text-[#bbf7d0]'}`}>
                    0{idx + 1}
                  </span>
                  {slide.short}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right 5 cols: Framed Civil Engineering Visual Showcase */}
        <div className="lg:col-span-5 scandi-card relative overflow-hidden min-h-[220px] bg-white flex flex-col justify-between p-5">
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.label}
              src={slide.image}
              alt={slide.alt}
              className={`absolute inset-0 w-full h-full object-cover object-right transition-opacity duration-500 pointer-events-none select-none ${
                idx === slideIdx ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-white/75 via-white/15 to-transparent pointer-events-none"
          />

          <div className="relative z-10 flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-sm border border-[#e7e6e1] text-xs font-bold text-[#1a4d3e] shadow-sm">
              <HardHat className="w-3.5 h-3.5" />
              {activeSlide.label}
            </span>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2 mt-auto pt-12">
            <span className="px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-sm border border-[#e7e6e1] text-[11px] font-bold text-[#141a16]">
              {sectorSitesCount} {sectorSitesCount === 1 ? 'Site' : 'Sites'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                aria-label="Previous highlight"
                className="w-8 h-8 rounded-full bg-white/95 border border-[#e7e6e1] text-[#141a16] hover:bg-[#141a16] hover:text-white flex items-center justify-center transition shadow-sm"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
                aria-label="Next highlight"
                className="w-8 h-8 rounded-full bg-white/95 border border-[#e7e6e1] text-[#141a16] hover:bg-[#141a16] hover:text-white flex items-center justify-center transition shadow-sm"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[#f0efe9]">
            <div
              key={slideIdx}
              className="h-full bg-[#1a4d3e] animate-hero-progress"
              style={{ animationPlayState: heroPaused ? 'paused' : 'running' }}
            />
          </div>
        </div>
      </section>

      {/* Row 1: 3 Large Minimalist KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {topCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="scandi-card p-5 hover:border-[#141a16]/25 transition flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[#f4f3ef] flex items-center justify-center text-[#141a16]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-semibold text-[#141a16]">{c.label}</span>
                </div>
                <MoreHorizontal className="w-4 h-4 text-[#9c9b96]" />
              </div>

              <div className="flex flex-wrap items-baseline gap-2.5 mt-4">
                <span className="text-3xl font-bold tracking-tight text-[#141a16]">{c.value}</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-[11px] font-bold">
                  <TrendingUp className="w-3 h-3" />
                  {c.pill}
                </span>
                <span className="text-xs text-[#71716d]">{c.sub}</span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Row 2: Execution Bar Chart (7 cols) + Portfolio Breakdown (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 scandi-card p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#141a16]">Site Execution Progress</h3>
              <p className="text-xs text-[#71716d] mt-0.5">
                {formatINR(kpis.totalContractValue)} total contract · Avg {kpis.avgPhysicalProgress}% physical
              </p>
            </div>
            <Link
              to="/projects"
              className="px-3 py-1.5 rounded-full bg-[#f4f3ef] text-xs font-semibold text-[#141a16] hover:bg-[#e7e6e1] transition"
            >
              All Sites
            </Link>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-44 pt-8 px-0.5 sm:px-2">
            {chartBars.map((b, idx) => {
              const isSelected = idx === safeBarIdx;
              const tipPos =
                idx === 0
                  ? 'left-0'
                  : idx === chartBars.length - 1
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2';
              return (
                <button
                  key={b.fullLabel}
                  type="button"
                  onClick={() => setActiveBarIdx(idx)}
                  className="flex flex-col items-center h-full justify-end group relative focus:outline-none"
                >
                  {isSelected && (
                    <div className={`absolute -top-7 ${tipPos} whitespace-nowrap bg-[#141a16] text-white text-[10px] font-semibold px-2 sm:px-2.5 py-1 rounded-xl shadow-md z-10`}>
                      {b.pct}% · {b.amount}
                    </div>
                  )}
                  <div
                    className={`w-full max-w-[44px] rounded-xl transition-all duration-300 ${
                      isSelected ? 'bg-[#141a16]' : 'bg-[#eae9e4] group-hover:bg-[#d6d4cc]'
                    }`}
                    style={{ height: `${b.pct}%` }}
                  />
                  <span
                    className={`mt-2 text-[10px] sm:text-[11px] font-semibold truncate max-w-full ${
                      isSelected ? 'text-[#141a16]' : 'text-[#71716d]'
                    }`}
                  >
                    {b.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Card: Portfolio & Cost Breakdown (Semi-Gauge + Legend) */}
        <div className="lg:col-span-5 scandi-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#141a16]">Portfolio Breakdown</h3>
            <Link to="/finance" className="text-xs font-semibold text-[#71716d] hover:text-[#141a16]">
              See Detail
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 my-4">
            {/* Semi-Circle Arc Gauge */}
            <div className="relative w-40 h-24 flex items-end justify-center shrink-0">
              <svg viewBox="0 0 160 88" className="w-40 h-24">
                <path
                  d="M16 80 A64 64 0 0 1 144 80"
                  fill="none"
                  stroke="#eae9e4"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  d="M16 80 A64 64 0 0 1 144 80"
                  fill="none"
                  stroke="#1a4d3e"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray="201"
                  strokeDashoffset={201 - (201 * Math.min(100, kpis.avgPhysicalProgress)) / 100}
                />
              </svg>
              <div className="absolute bottom-1 text-center">
                <div className="text-xl font-bold text-[#141a16]">{kpis.avgPhysicalProgress}%</div>
                <div className="text-[10px] text-[#71716d] font-medium">Physical Avg</div>
              </div>
            </div>

            <div className="space-y-2.5 w-full sm:flex-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#52524e]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1a4d3e]" />
                  Financial Billed
                </span>
                <span className="font-bold text-[#141a16]">{kpis.avgFinancialProgress}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#52524e]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" />
                  Pending EMD
                </span>
                <span className="font-bold text-[#141a16]">{formatINR(kpis.pendingEmdAmount)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#52524e]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#141a16]" />
                  Attendance
                  {data.latestAttendanceSubmission && (
                    <Link
                      to="/attendance"
                      className="px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-[10px] font-bold hover:bg-[#1a4d3e] hover:text-white transition"
                    >
                      Arrived
                    </Link>
                  )}
                </span>
                <span className="font-bold text-[#141a16]">
                  {kpis.presentToday}/{kpis.totalEmployees}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#f0efe9] flex items-center justify-between text-xs text-[#71716d]">
            <span>Pending Bills: <strong className="text-[#141a16]">{kpis.pendingBillsCount}</strong></span>
            <span>Outstanding: <strong className="text-[#141a16]">{formatINR(kpis.outstandingPayments)}</strong></span>
          </div>
        </div>
      </div>

      {/* Row 3: Site-wise Project Status & Pending Checklists */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 scandi-card p-5 overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-[#141a16]">Site-wise Project Status</h3>
            <Link to="/projects" className="text-xs font-semibold text-[#71716d] hover:text-[#141a16]">
              See All
            </Link>
          </div>
          {/* Mobile Card View */}
          <div className="md:hidden space-y-2.5">
            {data.siteStatuses.slice(0, 6).map((s) => (
              <Link
                key={s.id}
                to={`/projects/${s.id}`}
                className="block p-3.5 rounded-2xl bg-[#faf9f6] border border-[#f0efe9] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#141a16]">
                      {s.work_order_number} · {s.site_location}
                    </div>
                    <div className="text-[11px] text-[#71716d] mt-0.5">{s.name}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge value={s.checklist_health} />
                    <span className="text-[11px] font-semibold text-[#71716d]">
                      {s.completed_required_count}/{s.required_checklist_count}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[#141a16]">{formatINR(s.contract_amount)}</span>
                  <span className="text-[#52524e]">
                    Phys {s.physical_progress}% · Fin {s.financial_progress}%
                  </span>
                </div>
                <div className="h-1.5 bg-[#eae9e4] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1a4d3e] rounded-full"
                    style={{ width: `${s.physical_progress}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[#71716d] border-b border-[#f0efe9]">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Site / Work Order</th>
                  <th className="py-2.5 px-3 font-medium">Contract</th>
                  <th className="py-2.5 px-3 font-medium">Progress</th>
                  <th className="py-2.5 pl-3 font-medium">Checklist</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f4f3ef]">
                {data.siteStatuses.slice(0, 6).map((s) => (
                  <tr key={s.id} className="hover:bg-[#faf9f6] transition">
                    <td className="py-3 pr-3">
                      <Link to={`/projects/${s.id}`} className="font-bold text-[#141a16] hover:text-[#1a4d3e]">
                        {s.work_order_number} · {s.site_location}
                      </Link>
                      <div className="text-[11px] text-[#71716d] truncate max-w-[220px]">{s.name}</div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#141a16]">{formatINR(s.contract_amount)}</td>
                    <td className="py-3 px-3 min-w-[130px]">
                      <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                        <span className="text-[#141a16]">Phys {s.physical_progress}%</span>
                        <span className="text-[#71716d]">Fin {s.financial_progress}%</span>
                      </div>
                      <div className="h-1.5 bg-[#eae9e4] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1a4d3e] rounded-full"
                          style={{ width: `${s.physical_progress}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={s.checklist_health} />
                        <span className="text-[11px] text-[#71716d]">
                          {s.completed_required_count}/{s.required_checklist_count}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 scandi-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#141a16]">Pending Checklists &amp; Bids</h3>
            <Link to="/tenders" className="text-xs font-semibold text-[#71716d] hover:text-[#141a16]">
              See All
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.pendingChecklists.slice(0, 4).map((pc) => (
              <Link
                key={pc.id}
                to={`/projects/${pc.project_id}`}
                className="flex items-start gap-3 p-3 rounded-2xl bg-[#f4f3ef]/70 hover:bg-[#eae9e4]/70 transition"
              >
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#dc2626] shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#141a16] truncate">{pc.title}</div>
                  <div className="text-[11px] text-[#71716d] mt-0.5">
                    {pc.work_order_number} · {pc.assignee_name || 'Unassigned'}
                  </div>
                </div>
              </Link>
            ))}
            {data.upcomingTenders.slice(0, 2).map((t) => (
              <Link
                key={t.id}
                to="/tenders"
                className="flex items-start gap-3 p-3 rounded-2xl bg-[#f4f3ef]/70 hover:bg-[#eae9e4]/70 transition"
              >
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#1a4d3e] shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#141a16] truncate">
                    {t.tender_number} · {t.title}
                  </div>
                  <div className="text-[11px] text-[#71716d] mt-0.5">
                    Due {formatDate(t.submission_deadline)} · EMD {t.emd_status}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
