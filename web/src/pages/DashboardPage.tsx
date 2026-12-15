import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  Building2,
  IndianRupee,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  TrendingUp,
  Calendar,
  Briefcase,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { api, formatDate, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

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

const HERO_SLIDES = [
  {
    tag: 'Highways & Flyovers',
    sub: "Here's what's happening across your active road & flyover sites today",
  },
  {
    tag: 'Drainage & Stormwater',
    sub: 'Track stormwater networks, culverts & municipal compliance in real time',
  },
  {
    tag: 'Buildings & Civic Towers',
    sub: 'Monitor hospital annexes, court complexes & polytechnic builds',
  },
  {
    tag: 'Smart City & Bridges',
    sub: 'Live physical vs financial progress across all government work orders',
  },
];

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    api<DashboardData>('/dashboard')
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  if (error) return <div className="p-4 bg-red-50 text-red-700 rounded-xl text-sm">{error}</div>;
  if (!data) return <div className="p-8 text-center text-neutral-500 text-sm">Loading ERP dashboard...</div>;

  const { kpis } = data;

  const cardStyle =
    'bg-gradient-to-br from-orange-500/20 via-white/80 to-orange-100/70 border-orange-300/70 text-neutral-950 shadow-orange-500/10';
  const iconStyle = 'bg-orange-500 text-white';
  const subStyle = 'text-neutral-700';

  const cards = [
    {
      label: 'Total Tenders',
      value: kpis.totalTenders,
      sub: `${kpis.wonTenders} won · ${kpis.openTenders} open`,
      icon: FileSpreadsheet,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
    {
      label: 'Active Projects',
      value: kpis.activeProjects,
      sub: `${kpis.delayedProjects} delayed · ${kpis.totalProjects} total`,
      icon: Building2,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
    {
      label: 'Total Contract Value',
      value: formatINR(kpis.totalContractValue),
      sub: `Phys ${kpis.avgPhysicalProgress}% · Fin ${kpis.avgFinancialProgress}%`,
      icon: IndianRupee,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
    {
      label: 'Pending EMD Refunds',
      value: kpis.pendingEmdCount,
      sub: formatINR(kpis.pendingEmdAmount),
      icon: Clock,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
    {
      label: 'Pending Bills & Payments',
      value: kpis.pendingBillsCount,
      sub: `Outstanding ${formatINR(kpis.outstandingPayments)}`,
      icon: TrendingUp,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
    {
      label: 'Incomplete Checklists',
      value: kpis.incompleteChecklistProjects,
      sub: 'Sites with RED/PENDING items',
      icon: AlertTriangle,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
    {
      label: 'Delayed Projects',
      value: kpis.delayedProjects,
      sub: 'Requires PM intervention',
      icon: AlertTriangle,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
    {
      label: 'Attendance Today',
      value: `${kpis.presentToday} / ${kpis.totalEmployees}`,
      sub: `${kpis.markedToday} marked today`,
      icon: Users,
      glass: cardStyle,
      iconCls: iconStyle,
      subCls: subStyle,
    },
  ];

  const firstName = user?.fullName?.split(' ')[0] || 'Sir';
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const activeSlide = HERO_SLIDES[slideIdx];

  return (
    <div className="space-y-6">
      {/* Unique Auto-Scrolling Personalized Greeting Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-white/85 backdrop-blur-xl border border-orange-300/65 shadow-lg shadow-orange-500/10 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="relative z-10 space-y-4 max-w-2xl">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-neutral-950 tracking-tight">
              {getGreeting()}, {firstName}! 👋
            </h2>
            <p key={slideIdx} className="text-xs sm:text-sm text-neutral-600 mt-1 font-medium animate-page-in">
              {activeSlide.sub}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-200 text-xs font-semibold text-neutral-800 shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-orange-500" />
              {todayFormatted}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-200 text-xs font-semibold text-neutral-800 shadow-sm">
              <Briefcase className="w-3.5 h-3.5 text-orange-500" />
              {kpis.totalProjects} Work Orders
            </span>
            <span
              key={`tag-${slideIdx}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-500 text-white text-xs font-bold shadow-sm animate-page-in"
            >
              <Building2 className="w-3.5 h-3.5" />
              {activeSlide.tag}
            </span>
          </div>

          {/* Carousel Controls & Auto-Progress Dots */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setSlideIdx((s) => (s - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
              className="p-1.5 rounded-full bg-white border border-neutral-200 text-neutral-700 hover:border-orange-500 hover:text-orange-600 transition focus:outline-none"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5">
              {HERO_SLIDES.map((s, idx) => (
                <button
                  key={s.tag}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 focus:outline-none ${
                    idx === slideIdx ? 'w-6 bg-orange-500' : 'w-2 bg-neutral-300 hover:bg-neutral-400'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSlideIdx((s) => (s + 1) % HERO_SLIDES.length)}
              className="p-1.5 rounded-full bg-white border border-neutral-200 text-neutral-700 hover:border-orange-500 hover:text-orange-600 transition focus:outline-none"
              aria-label="Next slide"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Side: Dynamic Per-Slide Black & Orange Architectural Illustrations */}
        <div className="hidden md:flex items-center gap-4 bg-neutral-950 text-white rounded-2xl p-4 border-b-4 border-orange-500 shadow-xl shrink-0">
          <div key={`svg-${slideIdx}`} className="animate-page-in">
            {slideIdx === 0 && (
              /* Slide 0: Highways & Flyovers */
              <svg width="190" height="104" viewBox="0 0 190 104" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 26H190M0 52H190M0 78H190M48 0V104M96 0V104M144 0V104" stroke="#FFFFFF" strokeOpacity="0.06" />
                <path d="M8 72C52 38 138 38 182 72" stroke="#F97316" strokeWidth="4" strokeLinecap="round" />
                <path d="M16 74C56 44 134 44 174 74" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="6 5" />
                <rect x="44" y="56" width="10" height="34" rx="2" fill="#171717" stroke="#F97316" strokeWidth="1.5" />
                <rect x="90" y="48" width="10" height="42" rx="2" fill="#171717" stroke="#F97316" strokeWidth="1.5" />
                <rect x="136" y="56" width="10" height="34" rx="2" fill="#171717" stroke="#F97316" strokeWidth="1.5" />
                <path d="M6 90H184" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
                <circle cx="32" cy="36" r="3" fill="#F97316" />
                <circle cx="158" cy="36" r="3" fill="#F97316" />
              </svg>
            )}
            {slideIdx === 1 && (
              /* Slide 1: Drainage & Stormwater */
              <svg width="190" height="104" viewBox="0 0 190 104" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 26H190M0 52H190M0 78H190M48 0V104M96 0V104M144 0V104" stroke="#FFFFFF" strokeOpacity="0.06" />
                <rect x="18" y="30" width="154" height="58" rx="6" fill="#171717" stroke="#F97316" strokeWidth="1.8" />
                <circle cx="56" cy="59" r="18" fill="#0A0A0A" stroke="#F97316" strokeWidth="2.5" />
                <circle cx="56" cy="59" r="10" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
                <circle cx="134" cy="59" r="18" fill="#0A0A0A" stroke="#F97316" strokeWidth="2.5" />
                <circle cx="134" cy="59" r="10" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
                <path d="M26 22H164" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2" strokeDasharray="5 5" />
                <path d="M84 59H106" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            )}
            {slideIdx === 2 && (
              /* Slide 2: Buildings & Civic Towers */
              <svg width="190" height="104" viewBox="0 0 190 104" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 26H190M0 52H190M0 78H190M48 0V104M96 0V104M144 0V104" stroke="#FFFFFF" strokeOpacity="0.06" />
                <rect x="22" y="42" width="38" height="48" rx="3" fill="#171717" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.5" />
                <rect x="68" y="20" width="48" height="70" rx="3" fill="#171717" stroke="#F97316" strokeWidth="2" />
                <rect x="78" y="32" width="10" height="10" rx="1.5" fill="#F97316" />
                <rect x="96" y="32" width="10" height="10" rx="1.5" fill="#FFFFFF" fillOpacity="0.85" />
                <rect x="78" y="50" width="10" height="10" rx="1.5" fill="#FFFFFF" fillOpacity="0.85" />
                <rect x="96" y="50" width="10" height="10" rx="1.5" fill="#F97316" />
                <path d="M138 90V12H178" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M138 26L158 12" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.5" />
                <circle cx="176" cy="20" r="4" fill="#F97316" />
                <path d="M8 90H182" stroke="#F97316" strokeWidth="3" strokeLinecap="round" />
              </svg>
            )}
            {slideIdx === 3 && (
              /* Slide 3: Smart City & Bridges */
              <svg width="190" height="104" viewBox="0 0 190 104" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 26H190M0 52H190M0 78H190M48 0V104M96 0V104M144 0V104" stroke="#FFFFFF" strokeOpacity="0.06" />
                <path d="M62 88L72 16L82 88" stroke="#F97316" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M72 20L18 82M72 20L36 82M72 20L108 82M72 20L128 82" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" />
                <rect x="132" y="34" width="38" height="54" rx="3" fill="#171717" stroke="#F97316" strokeWidth="1.5" />
                <rect x="140" y="44" width="8" height="8" rx="1.5" fill="#F97316" />
                <rect x="154" y="44" width="8" height="8" rx="1.5" fill="#FFFFFF" fillOpacity="0.85" />
                <rect x="140" y="58" width="8" height="8" rx="1.5" fill="#FFFFFF" fillOpacity="0.85" />
                <rect x="154" y="58" width="8" height="8" rx="1.5" fill="#F97316" />
                <path d="M6 88H184" stroke="#F97316" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M14 94H176" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="6 6" />
              </svg>
            )}
          </div>
          <div className="pr-2 border-l border-white/15 pl-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-orange-400">
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
              Live Operations
            </div>
            <div className="text-lg font-black text-white">{formatINR(kpis.totalContractValue)}</div>
            <div className="text-[11px] text-neutral-400 font-medium">
              Avg Phys <span className="text-white font-bold">{kpis.avgPhysicalProgress}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Light Colorful Frosted-Glass KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c, idx) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              style={{ animationDelay: `${idx * 65}ms` }}
              className={`group rounded-2xl p-4 border backdrop-blur-xl shadow-lg animate-card-in ${c.glass}`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className={`text-sm font-extrabold tracking-tight ${c.subCls}`}>{c.label}</div>
                  <div className="text-3xl font-black mt-1.5">{c.value}</div>
                </div>
                <div className={`p-3 rounded-full shadow-md ${c.iconCls}`}>
                  <Icon className="w-5 h-5 transition-transform duration-700 ease-in-out group-hover:rotate-[360deg]" />
                </div>
              </div>
              <div className={`text-xs mt-2.5 font-semibold ${c.subCls}`}>{c.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Site-wise Project Status & Pending Activities */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 glass-white rounded-2xl overflow-hidden">
          <div className="px-5 py-4 bg-white/40 border-b border-white/60 flex items-center justify-between">
            <h3 className="font-bold text-sm text-neutral-950">Site-wise Project Status & Checklist Health</h3>
            <Link to="/projects" className="text-xs font-bold text-orange-600 hover:underline">
              View All Sites →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-950 text-white uppercase">
                <tr>
                  <th className="px-4 py-3">Work Order / Site</th>
                  <th className="px-4 py-3">Contract</th>
                  <th className="px-4 py-3">Physical vs Financial</th>
                  <th className="px-4 py-3">Checklist</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {data.siteStatuses.map((s) => (
                  <tr key={s.id} className="hover:bg-orange-50/50 transition">
                    <td className="px-4 py-3">
                      <Link to={`/projects/${s.id}`} className="font-bold text-neutral-950 hover:text-orange-600">
                        {s.work_order_number} · {s.site_location}
                      </Link>
                      <div className="text-[11px] text-neutral-500 truncate max-w-[230px]">{s.name}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-neutral-900">{formatINR(s.contract_amount)}</td>
                    <td className="px-4 py-3 min-w-[150px]">
                      <div className="flex justify-between text-[11px] mb-1 font-semibold">
                        <span className="text-orange-600">Phys {s.physical_progress}%</span>
                        <span className="text-neutral-700">Fin {s.financial_progress}%</span>
                      </div>
                      <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-orange-500 rounded-full"
                          style={{ width: `${s.physical_progress}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={s.checklist_health} />
                        <span className="text-[11px] text-neutral-600 font-semibold">
                          {s.completed_required_count}/{s.required_checklist_count}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <div className="glass-white rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="p-1.5 rounded-lg bg-orange-500 text-white">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <h3 className="font-bold text-sm text-neutral-950">Pending Required Checklists</h3>
            </div>
            <div className="space-y-2.5">
              {data.pendingChecklists.length === 0 ? (
                <p className="text-xs text-emerald-600 font-medium">All required checklists are GREEN!</p>
              ) : (
                data.pendingChecklists.map((pc) => (
                  <Link
                    key={pc.id}
                    to={`/projects/${pc.project_id}`}
                    className="block p-2.5 rounded-xl bg-orange-500/10 backdrop-blur-sm border border-orange-500/25 hover:border-orange-500 transition"
                  >
                    <div className="text-xs font-bold text-neutral-950">{pc.title}</div>
                    <div className="text-[11px] text-neutral-600 mt-0.5">
                      {pc.work_order_number} · {pc.assignee_name || 'Unassigned'}
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="glass-white rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-neutral-950">Upcoming Tender Deadlines</h3>
              <Link to="/tenders" className="text-xs font-bold text-orange-600 hover:underline">
                All
              </Link>
            </div>
            <div className="space-y-2.5">
              {data.upcomingTenders.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl bg-white/50 backdrop-blur-sm border border-white/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-950">{t.tender_number}</span>
                    <StatusBadge value={t.emd_status} />
                  </div>
                  <div className="text-[11px] text-neutral-700 truncate mt-0.5">{t.title}</div>
                  <div className="text-[11px] text-orange-600 font-bold mt-1">
                    Due {formatDate(t.submission_deadline)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
