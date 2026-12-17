import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Eye, Search, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  ATTENDANCE_STATUS_META,
  AttendanceCalendarBox,
  AttendanceStatus,
} from '../components/AttendanceCalendarBox';

interface Employee {
  id: string;
  employee_code: string;
  full_name: string;
  designation: string;
  assigned_project_id: string | null;
  project_name: string | null;
  work_order_number: string | null;
}

interface AttendanceRecord {
  id: string;
  employee_id: string;
  project_id: string;
  attendance_date: string;
  status: AttendanceStatus;
}

interface ProjectOption {
  id: string;
  work_order_number: string;
  name: string;
  category?: string;
  site_location?: string;
}

const SITE_DIVISIONS = [
  { id: '', label: 'All Divisions' },
  { id: 'ROAD', label: 'Roads' },
  { id: 'DRAINAGE', label: 'Drainage' },
  { id: 'BUILDING', label: 'Buildings' },
  { id: 'INFRASTRUCTURE', label: 'Infrastructure' },
] as const;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function MusterRegisterPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const canViewMuster = Boolean(user && ['SUPER_ADMIN', 'SITE_MANAGER'].includes(user.role));

  const todayIso = new Date().toISOString().slice(0, 10);
  const [month, setMonth] = useState(todayIso.slice(0, 7));
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<string>(() => searchParams.get('emp') || '');
  const [error, setError] = useState('');
  const calendarBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const empParam = searchParams.get('emp');
    const qParam = searchParams.get('q');
    if (empParam) setSelectedEmpId(empParam);
    if (qParam !== null) setSearch(qParam);
  }, [searchParams]);

  useEffect(() => {
    if (!canViewMuster) return;
    Promise.all([
      api<Employee[]>('/attendance/employees'),
      api<AttendanceRecord[]>(`/attendance?month=${month}`),
      api<ProjectOption[]>('/projects'),
    ])
      .then(([emps, recs, projs]) => {
        setEmployees(emps);
        setRecords(recs);
        setProjects(projs);
        setSelectedEmpId((prev) => (prev && emps.some((e) => e.id === prev) ? prev : emps[0]?.id || ''));
      })
      .catch((err) => setError((err as Error).message));
  }, [month, canViewMuster]);

  const [yearNum, monthNum] = month.split('-').map(Number);
  const daysInMonth = useMemo(() => new Date(yearNum, monthNum, 0).getDate(), [yearNum, monthNum]);
  const firstWeekday = useMemo(() => new Date(yearNum, monthNum - 1, 1).getDay(), [yearNum, monthNum]);
  const monthTitle = useMemo(
    () => new Date(yearNum, monthNum - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    [yearNum, monthNum]
  );

  const days = useMemo(
    () =>
      Array.from({ length: daysInMonth }, (_, i) => {
        const day = i + 1;
        const iso = `${month}-${String(day).padStart(2, '0')}`;
        const weekdayIdx = new Date(yearNum, monthNum - 1, day).getDay();
        return {
          day,
          iso,
          weekdayShort: WEEKDAYS[weekdayIdx].slice(0, 1),
          isToday: iso === todayIso,
        };
      }),
    [daysInMonth, month, yearNum, monthNum, todayIso]
  );

  const recordMap = useMemo(() => {
    const m = new Map<string, AttendanceStatus>();
    records.forEach((r) => m.set(`${r.employee_id}_${r.attendance_date}`, r.status));
    return m;
  }, [records]);

  const projectById = useMemo(() => {
    const m = new Map<string, ProjectOption>();
    projects.forEach((p) => m.set(p.id, p));
    return m;
  }, [projects]);

  const filteredProjects = useMemo(
    () => (categoryFilter ? projects.filter((p) => p.category === categoryFilter) : projects),
    [projects, categoryFilter]
  );

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (categoryFilter) {
        const proj = e.assigned_project_id ? projectById.get(e.assigned_project_id) : undefined;
        if (!proj || proj.category !== categoryFilter) return false;
      }
      if (siteFilter && e.assigned_project_id !== siteFilter) return false;
      if (!q) return true;
      return `${e.full_name} ${e.employee_code} ${e.designation} ${e.work_order_number || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [employees, categoryFilter, projectById, siteFilter, search]);

  const activeEmployee =
    filteredEmployees.find((e) => e.id === selectedEmpId) ||
    filteredEmployees[0] ||
    null;

  function openEmployeeInCalendar(emp: Employee) {
    setSelectedEmpId(emp.id);
    setSearchDropdownOpen(false);
    calendarBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  if (!canViewMuster) {
    return (
      <div className="scandi-card p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-[#dc2626] mx-auto" />
        <h2 className="text-base font-bold text-[#141a16]">Owner &amp; Site Manager Access Only</h2>
        <p className="text-xs text-[#71716d]">
          The Monthly Muster Register &amp; Attendance Calendar is available for Owner (Super Admin) and Site Manager logins.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-4 tabular-nums">
      {error && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Top Month, Filter & View-Only Notice Bar (Pinned) */}
      <div className="scandi-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            aria-label="Previous month"
            className="w-8 h-8 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#141a16] flex items-center justify-center transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="w-[168px] shrink-0 px-3 py-1.5 text-xs font-bold rounded-full bg-[#f4f3ef] text-[#141a16]"
          />
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            aria-label="Next month"
            className="w-8 h-8 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#141a16] flex items-center justify-center transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-[11px] font-bold">
            <CalendarDays className="w-3.5 h-3.5" />
            {daysInMonth} Days
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#f4f3ef] text-[#52524e] text-[11px] font-bold">
            <Eye className="w-3.5 h-3.5" />
            View Only
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 basis-full sm:basis-auto sm:flex-1 min-w-0 sm:justify-end">
          <div className="relative flex-1 min-w-[220px] sm:max-w-[300px]">
            <Search className="w-4 h-4 text-[#71716d] absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onFocus={() => setSearchDropdownOpen(true)}
              onBlur={() => setTimeout(() => setSearchDropdownOpen(false), 150)}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchDropdownOpen(true);
              }}
              placeholder="Search employee..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#f4f3ef] rounded-full text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
            />
            {searchDropdownOpen && search.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-12 z-40 bg-white border border-[#e7e6e1] rounded-2xl shadow-xl p-1.5 max-h-64 overflow-y-auto">
                {filteredEmployees.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-[#71716d]">No matching employee</div>
                ) : (
                  filteredEmployees.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        openEmployeeInCalendar(emp);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs transition flex items-center justify-between gap-2 ${
                        activeEmployee?.id === emp.id
                          ? 'bg-[#e8f5ee] text-[#1a4d3e]'
                          : 'hover:bg-[#f4f3ef] text-[#141a16]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">{emp.full_name}</div>
                        <div className="text-[11px] text-[#71716d] truncate">
                          {emp.employee_code} · {emp.work_order_number || 'Unassigned'}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] font-bold text-[#1a4d3e]">Open Calendar →</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          <select
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            className="px-4 py-2.5 text-sm font-semibold rounded-full bg-[#f4f3ef] text-[#141a16] max-w-full sm:max-w-[320px]"
          >
            <option value="">All Sites</option>
            {filteredProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.work_order_number} · {p.site_location || ''} [{p.category || 'SITE'}] — {p.name}
              </option>
            ))}
          </select>
          {siteFilter && (
            <Link
              to={`/projects/${siteFilter}`}
              className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-bold transition shrink-0"
            >
              Open Site <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
        <div className="w-full flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#f0efe9]">
          <span className="text-xs font-semibold text-[#71716d] mr-1">Site Division:</span>
          {SITE_DIVISIONS.map((div) => {
            const active = categoryFilter === div.id;
            return (
              <button
                key={div.id || 'all'}
                type="button"
                onClick={() => {
                  setCategoryFilter(div.id);
                  if (siteFilter && div.id && projectById.get(siteFilter)?.category !== div.id) {
                    setSiteFilter('');
                  }
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${active
                  ? 'bg-[#141a16] text-white'
                  : 'bg-[#f4f3ef] text-[#52524e] hover:text-[#141a16]'
                  }`}
              >
                {div.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Layout: Identical Side-by-Side Register + Complete Calendar Box on Windows & Mac (lg: 1024px+) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_345px] xl:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
        <div className="scandi-card overflow-hidden flex flex-col min-w-0 max-h-[70vh] lg:max-h-[calc(100dvh-250px)] min-h-[380px]">
          <div className="shrink-0 px-4 py-3 border-b border-[#f0efe9] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#141a16]">
                {monthTitle} Attendance Summary (1 – {daysInMonth})
              </h2>
              <p className="text-[11px] text-[#71716d]">
                View only · Attendance is taken in Site Attendance. Select an employee row to view their Calendar Box.
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#1a4d3e]">{filteredEmployees.length} Employees</span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-[#141a16] text-white">
                <tr>
                  <th className="sticky left-0 top-0 z-30 bg-[#141a16] px-3 py-3 text-sm font-bold min-w-[175px] max-w-[195px] border-r border-white/10">
                    Employee Name
                  </th>
                  {days.map((d) => (
                    <th
                      key={d.iso}
                      className={`sticky top-0 z-20 px-0.5 py-2 text-center font-semibold min-w-[26px] ${d.isToday ? 'bg-[#1a4d3e] text-[#bbf7d0]' : 'bg-[#141a16]'
                        }`}
                    >
                      <div className="text-[11px] leading-tight">{d.day}</div>
                      <div className="text-[9px] font-normal opacity-80 leading-tight">{d.weekdayShort}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0efe9]">
                {filteredEmployees.map((emp) => {
                  const isSelected = activeEmployee?.id === emp.id;
                  return (
                    <tr
                      key={emp.id}
                      onClick={() => setSelectedEmpId(emp.id)}
                      className={`cursor-pointer transition ${isSelected ? 'bg-[#e8f5ee]/55' : 'hover:bg-[#faf9f6]'
                        }`}
                    >
                      <td
                        className={`sticky left-0 z-10 px-3 py-2.5 border-r border-[#f0efe9] max-w-[195px] ${
                          isSelected ? 'bg-[#e8f5ee]' : 'bg-white'
                        }`}
                      >
                        <div className="text-sm font-bold text-[#141a16] truncate leading-snug" title={emp.full_name}>
                          {emp.full_name}
                        </div>
                        <div className="text-[11px] text-[#71716d] truncate mt-0.5">
                          {emp.employee_code} ·{' '}
                          {emp.assigned_project_id && emp.work_order_number ? (
                            <Link
                              to={`/projects/${emp.assigned_project_id}`}
                              onClick={(ev) => ev.stopPropagation()}
                              className="font-semibold text-[#1a4d3e] hover:underline"
                            >
                              {emp.work_order_number}
                            </Link>
                          ) : (
                            emp.work_order_number || '—'
                          )}
                        </div>
                      </td>
                      {days.map((d) => {
                        const st = recordMap.get(`${emp.id}_${d.iso}`);
                        const meta = st ? ATTENDANCE_STATUS_META[st] : null;
                        return (
                          <td
                            key={d.iso}
                            className={`px-[1px] py-1 text-center ${d.isToday ? 'bg-[#e8f5ee]/40' : ''}`}
                          >
                            <span
                              title={`${emp.full_name} · ${d.iso}: ${meta ? meta.label : 'Unmarked'}`}
                              className={`w-6 h-6 rounded-md text-[11px] font-bold border inline-flex items-center justify-center leading-none select-none ${meta ? meta.cellCls : 'bg-[#f4f3ef] text-[#b0afa8] border-transparent'
                                }`}
                            >
                              {meta ? meta.symbol : '·'}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div ref={calendarBoxRef} className="lg:sticky lg:top-0">
          <AttendanceCalendarBox
            monthTitle={monthTitle}
            daysInMonth={daysInMonth}
            firstWeekday={firstWeekday}
            days={days}
            todayIso={todayIso}
            employeeId={activeEmployee?.id}
            employees={filteredEmployees}
            onSelectEmployee={setSelectedEmpId}
            recordMap={recordMap}
          />
        </div>
      </div>
    </div>
  );
}
