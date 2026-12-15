import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, MapPin, UserCheck, Search, Building2, Users } from 'lucide-react';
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
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'GREEN' | 'RED' | 'DELAYED'>('ALL');
  const [error, setError] = useState('');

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
    const haystack = [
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
      .toLowerCase();
    return haystack.includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="rounded-2xl glass-black p-5 border-b-4 border-b-orange-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">Multi-Site Projects & Work Orders</h2>
          <p className="text-xs text-neutral-300 mt-0.5">
            Search by project, work order, client department, site location, or assigned person
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => downloadExport('projects', 'xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
          <button
            onClick={() => downloadExport('projects', 'pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="glass-white rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-orange-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project, work order, client (PWD/NHAI), site, or person (PM/staff)..."
            className="w-full pl-9 pr-3 py-2 text-xs font-medium border border-neutral-200 rounded-xl bg-white text-neutral-950 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'GREEN', 'RED', 'DELAYED'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setHealthFilter(f)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition ${
                healthFilter === f
                  ? 'bg-orange-500 text-white'
                  : 'bg-white border border-neutral-200 text-neutral-800 hover:border-orange-400'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg">{error}</div>}

      {filtered.length === 0 ? (
        <div className="glass-white rounded-2xl p-8 text-center text-xs text-neutral-600 font-medium">
          No projects match "{search}".
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p, idx) => (
            <Link
              key={p.id}
              to={`/projects/${p.id}`}
              style={{ animationDelay: `${idx * 40}ms` }}
              className="glass-white rounded-2xl overflow-hidden hover:border-orange-500 animate-card-in flex flex-col justify-between"
            >
              <div className="h-1.5 bg-orange-500" />
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-extrabold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full">
                      {p.work_order_number}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge value={p.checklist_health} />
                      <StatusBadge value={p.status} />
                    </div>
                  </div>
                  <h3 className="font-bold text-sm text-neutral-950 line-clamp-2">{p.name}</h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-600 mt-1.5 font-medium">
                    <Building2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span className="truncate">{p.client_department}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 mt-1.5">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-orange-500" /> {p.site_location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-neutral-900" /> {p.project_manager_name || 'Unassigned'}
                    </span>
                  </div>
                  {(p.assigned_staff_names || p.site_employee_names) && (
                    <div className="flex items-start gap-1.5 text-[11px] text-neutral-500 mt-1.5">
                      <Users className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">
                        {[p.assigned_staff_names, p.site_employee_names].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-neutral-100 space-y-2.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-500">Contract Value</span>
                    <span className="font-extrabold text-neutral-950">{formatINR(p.contract_amount)}</span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-semibold mb-1">
                      <span className="text-orange-600">Physical: {p.physical_progress}%</span>
                      <span className="text-neutral-700">Financial: {p.financial_progress}%</span>
                    </div>
                    <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className="bg-orange-500 h-full rounded-full"
                        style={{ width: `${p.physical_progress}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] text-neutral-500 font-medium">
                    <span>Checklist: {p.completed_required_count}/{p.required_checklist_count} req.</span>
                    <span>Deadline: {formatDate(p.completion_deadline)}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
