import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, MapPin, UserCheck, Search, Building2 } from 'lucide-react';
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

export function ProjectsPage() {
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'GREEN' | 'RED' | 'DELAYED'>('ALL');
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
    <div className="h-[calc(100vh-7.5rem)] flex flex-col gap-3">
      {/* Portfolio Status Bar Card (Pinned at Top) */}
      <div className="shrink-0 scandi-card p-5 space-y-4">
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

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#71716d] absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search site, client, or person..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#f4f3ef] rounded-full text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] w-56"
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
          </div>
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Scrollable 4-Column Compact Site Cards */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-2">
        {filtered.map((p) => (
          <Link
            key={p.id}
            to={`/projects/${p.id}`}
            className="scandi-card p-4 hover:border-[#141a16]/25 transition flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-bold text-[#1a4d3e]">{p.work_order_number}</span>
                <StatusBadge value={p.checklist_health} />
              </div>
              <h3 className="font-bold text-sm text-[#141a16] line-clamp-1">{p.name}</h3>
              <div className="flex items-center gap-2 text-[11px] text-[#71716d] mt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {p.site_location}
                </span>
                <span className="inline-flex items-center gap-1 truncate">
                  <UserCheck className="w-3 h-3" /> {p.project_manager_name || 'Unassigned'}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-[#71716d] mt-0.5 truncate">
                <Building2 className="w-3 h-3 shrink-0" /> {p.client_department}
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-bold text-[#141a16]">{formatINR(p.contract_amount)}</span>
                <span className="text-[11px] font-semibold text-[#71716d]">
                  {p.physical_progress}% physical
                </span>
              </div>
              <div className="h-2 bg-[#eae9e4] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1a4d3e] rounded-full"
                  style={{ width: `${p.physical_progress}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-[#71716d]">
                <span>Checklist {p.completed_required_count}/{p.required_checklist_count}</span>
                <span>Due {formatDate(p.completion_deadline)}</span>
              </div>
            </div>
          </Link>
        ))}
        </div>
      </div>
    </div>
  );
}
