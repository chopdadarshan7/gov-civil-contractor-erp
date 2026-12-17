import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, MapPin, UserCheck, Search, Building2, LayoutGrid, List, ArrowRight, HardHat, Route, Droplets, Landmark } from 'lucide-react';
import { api, downloadExport, formatDate, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

interface Project {
  id: string;
  work_order_number: string;
  name: string;
  site_location: string;
  category: string;
  client_department: string;
  contract_amount: string;
  duration_months: number;
  completion_deadline: string;
  physical_progress: string;
  financial_progress: string;
  status: string;
  project_manager_name: string | null;
  assigned_staff_names?: string;
  site_employee_names?: string;
  required_checklist_count: number;
  completed_required_count: number;
  checklist_health: 'GREEN' | 'RED';
}

const CATEGORY_STYLES: Record<
  string,
  {
    icon: typeof Route;
    card: string;
    iconBg: string;
    bar: string;
  }
> = {
  ROAD: {
    icon: Route,
    card: 'bg-gradient-to-br from-white via-white to-[#e8f5ee]/85 border-[#bbf7d0] hover:border-[#1a4d3e]/50',
    iconBg: 'bg-[#1a4d3e] text-white',
    bar: 'bg-[#1a4d3e]',
  },
  BUILDING: {
    icon: Building2,
    card: 'bg-gradient-to-br from-white via-white to-[#fef2f2]/85 border-[#fecaca] hover:border-[#dc2626]/50',
    iconBg: 'bg-[#dc2626] text-white',
    bar: 'bg-[#dc2626]',
  },
  DRAINAGE: {
    icon: Droplets,
    card: 'bg-gradient-to-br from-white via-white to-[#eff6ff] border-[#bfdbfe] hover:border-[#0284c7]/50',
    iconBg: 'bg-[#0284c7] text-white',
    bar: 'bg-[#0284c7]',
  },
  INFRASTRUCTURE: {
    icon: Landmark,
    card: 'bg-gradient-to-br from-white via-white to-[#fff7ed] border-[#fed7aa] hover:border-[#ea580c]/50',
    iconBg: 'bg-[#ea580c] text-white',
    bar: 'bg-[#ea580c]',
  },
};

export function ProjectsPage() {
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'GREEN' | 'RED' | 'DELAYED'>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [error, setError] = useState('');

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) setSearch(qParam);
  }, [searchParams]);

  useEffect(() => {
    api<Project[]>('/projects')
      .then(setProjects)
      .catch((e) => setError((e as Error).message));
  }, []);

  const q = search.trim().toLowerCase();
  const filtered = projects.filter((p) => {
    if (healthFilter === 'GREEN' && p.checklist_health !== 'GREEN') return false;
    if (healthFilter === 'RED' && p.checklist_health !== 'RED') return false;
    if (healthFilter === 'DELAYED' && p.status !== 'DELAYED') return false;
    if (!q) return true;
    return [
      p.work_order_number,
      p.name,
      p.site_location,
      p.client_department,
      p.category,
      p.project_manager_name || '',
      p.assigned_staff_names || '',
      p.site_employee_names || '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const greenCount = projects.filter((p) => p.checklist_health === 'GREEN').length;
  const redCount = projects.filter((p) => p.checklist_health === 'RED').length;
  const delayedCount = projects.filter((p) => p.status === 'DELAYED').length;
  const activeCount = projects.filter((p) => p.status === 'ACTIVE').length;
  const totalCount = Math.max(1, projects.length);

  return (
    <div className="lg:h-full flex flex-col gap-3">
      {/* Portfolio Status Bar Card (Pinned at Top) */}
      <div className="shrink-0 scandi-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#141a16]">Where the portfolio stands</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#141a16]">{projects.length} sites</span>
            <button
              onClick={() => downloadExport('projects', 'xlsx')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-semibold text-[#141a16]"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={() => downloadExport('projects', 'pdf')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#141a16] text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
          </div>
        </div>

        {/* Multi-segment horizontal portfolio bar */}
        <div className="h-3 rounded-full bg-[#eae9e4] overflow-hidden flex gap-0.5">
          <div className="bg-[#1a4d3e] h-full" style={{ width: `${(greenCount / totalCount) * 100}%` }} />
          <div className="bg-[#4b7c6e] h-full" style={{ width: `${(activeCount / totalCount) * 100}%` }} />
          <div className="bg-[#d97706] h-full" style={{ width: `${(redCount / totalCount) * 100}%` }} />
          <div className="bg-[#d6d4cc] h-full" style={{ width: `${(delayedCount / totalCount) * 100}%` }} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-[#52524e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1a4d3e]" />
              GREEN Checklist <strong className="text-[#141a16]">{greenCount}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#52524e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4b7c6e]" />
              Active <strong className="text-[#141a16]">{activeCount}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#52524e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d97706]" />
              RED Checklist <strong className="text-[#141a16]">{redCount}</strong>
            </span>
            <span className="flex items-center gap-1.5 text-[#52524e]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#a8a7a0]" />
              Delayed <strong className="text-[#141a16]">{delayedCount}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#71716d] absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search site, client, or person..."
                className="pl-10 pr-4 py-2.5 text-sm bg-[#f4f3ef] rounded-full text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] w-full"
              />
            </div>
            {(['ALL', 'GREEN', 'RED', 'DELAYED'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setHealthFilter(f)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  healthFilter === f
                    ? 'bg-[#141a16] text-white'
                    : 'bg-[#f4f3ef] text-[#52524e] hover:text-[#141a16]'
                }`}
              >
                {f}
              </button>
            ))}
            <div className="flex items-center gap-1 bg-[#f4f3ef] p-1 rounded-full border border-[#e7e6e1]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Cards view"
                className={`p-1.5 rounded-full transition ${
                  viewMode === 'cards' ? 'bg-[#1a4d3e] text-white shadow-sm' : 'text-[#52524e] hover:text-[#141a16]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded-full transition ${
                  viewMode === 'list' ? 'bg-[#1a4d3e] text-white shadow-sm' : 'text-[#52524e] hover:text-[#141a16]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Scrollable Animated Site Cards / Compact List */}
      <div className="flex-1 min-h-0 lg:overflow-y-auto pr-0.5 sm:pr-1">
        {viewMode === 'cards' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-3 pt-1">
            {filtered.map((p, idx) => {
              const catStyle = CATEGORY_STYLES[p.category] || CATEGORY_STYLES.INFRASTRUCTURE;
              const CatIcon = catStyle.icon;

              return (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className={`animate-rise-in group rounded-3xl border p-5 shadow-[0_2px_10px_rgba(20,26,22,0.04)] hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between ${catStyle.card}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-sm group-hover:rotate-12 group-hover:scale-110 transition-transform duration-300 ${catStyle.iconBg}`}
                        >
                          <CatIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-[#141a16] tracking-tight">
                            {p.work_order_number}
                          </div>
                          <div className="text-xs font-bold uppercase tracking-wider text-[#71716d]">
                            {p.category}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.status === 'DELAYED' && <StatusBadge value="DELAYED" />}
                        <StatusBadge value={p.checklist_health} />
                      </div>
                    </div>

                    <h3 className="font-extrabold text-base sm:text-lg text-[#141a16] line-clamp-2 leading-snug group-hover:text-[#1a4d3e] transition-colors">
                      {p.name}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#52524e] mt-2">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#ea580c]" /> {p.site_location}
                      </span>
                      <span className="inline-flex items-center gap-1 truncate">
                        <UserCheck className="w-3.5 h-3.5 text-[#1a4d3e]" /> {p.project_manager_name || 'Unassigned'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm text-[#71716d] mt-1 truncate">
                      <HardHat className="w-3.5 h-3.5 shrink-0" /> {p.client_department}
                    </div>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-black/5 space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-2xl font-extrabold tracking-tight text-[#141a16]">
                        {formatINR(p.contract_amount)}
                      </span>
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <span className="px-2.5 py-0.5 rounded-full bg-white/80 border border-black/10 text-[#141a16]">
                          Phys {p.physical_progress}%
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/80 border border-black/10 text-[#1a4d3e]">
                          Fin {p.financial_progress}%
                        </span>
                      </div>
                    </div>

                    <div className="h-2 bg-black/5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${catStyle.bar}`}
                        style={{ width: `${p.physical_progress}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm font-medium text-[#52524e]">
                      <span>
                        Checklist <strong className="text-[#141a16]">{p.completed_required_count}/{p.required_checklist_count}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#141a16] group-hover:text-[#1a4d3e] group-hover:translate-x-0.5 transition-all">
                        Due {formatDate(p.completion_deadline)} <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <>
            <div className="md:hidden space-y-2.5 pb-2">
              {filtered.map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="block scandi-card p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#141a16]">
                        {p.work_order_number} · {p.name}
                      </div>
                      <div className="text-[11px] text-[#71716d] mt-0.5">
                        {p.site_location} · {p.project_manager_name || 'Unassigned'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge value={p.checklist_health} />
                      <span className="text-[11px] text-[#71716d]">
                        {p.completed_required_count}/{p.required_checklist_count}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#141a16]">
                    <span>{formatINR(p.contract_amount)}</span>
                    <span className="text-[11px]">
                      Phys {p.physical_progress}% · <span className="text-[#1a4d3e]">Fin {p.financial_progress}%</span>
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#eae9e4] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${(CATEGORY_STYLES[p.category] || CATEGORY_STYLES.INFRASTRUCTURE).bar}`}
                      style={{ width: `${p.physical_progress}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>

            <div className="hidden md:block scandi-card overflow-auto animate-rise-in">
              <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Work Order / Project</th>
                  <th className="px-4 py-3.5 font-semibold">Site &amp; PM</th>
                  <th className="px-4 py-3.5 font-semibold">Contract</th>
                  <th className="px-4 py-3.5 font-semibold">Phys / Fin</th>
                  <th className="px-4 py-3.5 font-semibold">Checklist</th>
                  <th className="px-4 py-3.5 font-semibold">Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#fff7ed]/50 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/projects/${p.id}`} className="font-bold text-[#141a16] hover:text-[#1a4d3e]">
                        {p.work_order_number} · {p.name}
                      </Link>
                      <div className="text-[11px] text-[#71716d]">{p.client_department}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#141a16]">{p.site_location}</div>
                      <div className="text-[11px] text-[#71716d]">{p.project_manager_name || 'Unassigned'}</div>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#141a16]">{formatINR(p.contract_amount)}</td>
                    <td className="px-4 py-3 min-w-[140px]">
                      <div className="text-[11px] font-bold text-[#141a16] mb-1">
                        {p.physical_progress}% · <span className="text-[#1a4d3e]">{p.financial_progress}%</span>
                      </div>
                      <div className="h-1.5 bg-[#eae9e4] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${(CATEGORY_STYLES[p.category] || CATEGORY_STYLES.INFRASTRUCTURE).bar}`}
                          style={{ width: `${p.physical_progress}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={p.checklist_health} />
                        <span className="text-[11px] text-[#71716d]">
                          {p.completed_required_count}/{p.required_checklist_count}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#71716d]">{formatDate(p.completion_deadline)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
