import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { api, formatDate } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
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
  status: string;
  check_in_time: string | null;
}

interface AttendanceSubmission {
  id: string;
  attendance_date: string;
  submitted_by_id: string;
  submitted_by_name: string;
  submitted_at: string;
  total_marked: number;
  present_count: number;
  half_count: number;
  absent_count: number;
  leave_count: number;
}

interface MonthlySummary {
  employee_id: string;
  employee_code: string;
  full_name: string;
  designation: string;
  project_name: string | null;
  present_days: number;
  half_days: number;
  absent_days: number;
  leave_days: number;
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

const DESIGNATIONS = [
  'Site Engineer',
  'Junior Engineer',
  'Foreman',
  'Mason',
  'Surveyor',
  'Safety Officer',
  'Site Supervisor',
  'Equipment Operator',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function AttendancePage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const canMarkAttendance = user?.role === 'SITE_MANAGER';
  const isSiteStaff = user?.role === 'SITE_STAFF';
  const canAddEmployee = user && ['SUPER_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER', 'ACCOUNTANT'].includes(user.role);

  const todayIso = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayIso);
  const [staffMonth, setStaffMonth] = useState(todayIso.slice(0, 7));
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [staffMonthRecords, setStaffMonthRecords] = useState<AttendanceRecord[]>([]);
  const [submission, setSubmission] = useState<AttendanceSubmission | null>(null);
  const [draftMap, setDraftMap] = useState<Record<string, AttendanceStatus>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitNotice, setSubmitNotice] = useState('');
  const [summary, setSummary] = useState<MonthlySummary[]>([]);
  const [view, setView] = useState<'daily' | 'monthly'>('daily');
  const [search, setSearch] = useState(() => searchParams.get('q') || '');

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) setSearch(qParam);
  }, [searchParams]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState('');

  const [empForm, setEmpForm] = useState({
    employeeCode: '',
    fullName: '',
    designation: DESIGNATIONS[0],
    phone: '',
    dailyWage: '1100',
    assignedProjectId: '',
  });

  async function load() {
    const activeMonth = isSiteStaff ? staffMonth : date.slice(0, 7);
    const [emps, recs, monthRecs, sub, sum, projs] = await Promise.all([
      api<Employee[]>('/attendance/employees'),
      api<AttendanceRecord[]>(`/attendance?date=${date}`),
      isSiteStaff ? api<AttendanceRecord[]>(`/attendance?month=${staffMonth}`) : Promise.resolve([]),
      api<AttendanceSubmission | null>(`/attendance/submission?date=${date}`),
      api<MonthlySummary[]>(`/attendance/monthly-summary?month=${activeMonth}`),
      api<ProjectOption[]>('/projects'),
    ]);
    setEmployees(emps);
    setRecords(recs);
    setStaffMonthRecords(monthRecs);
    setSubmission(sub);
    setSummary(sum);
    setProjects(projs);
    const initialDraft: Record<string, AttendanceStatus> = {};
    recs.forEach((r) => {
      initialDraft[r.employee_id] = r.status as AttendanceStatus;
    });
    setDraftMap(initialDraft);
  }

  useEffect(() => {
    setSubmitNotice('');
    load().catch((e) => setError((e as Error).message));
  }, [date, staffMonth, isSiteStaff]);

  function openAddModal() {
    const nextCode = `EMP-${String(employees.length + 1).padStart(3, '0')}`;
    setEmpForm({
      employeeCode: nextCode,
      fullName: '',
      designation: DESIGNATIONS[0],
      phone: '',
      dailyWage: '1100',
      assignedProjectId: siteFilter || projects[0]?.id || '',
    });
    setShowAddModal(true);
  }

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/attendance/employees', {
        method: 'POST',
        body: JSON.stringify({
          employeeCode: empForm.employeeCode,
          fullName: empForm.fullName,
          designation: empForm.designation,
          phone: empForm.phone || undefined,
          dailyWage: Number(empForm.dailyWage || 0),
          assignedProjectId: empForm.assignedProjectId || null,
        }),
      });
      setShowAddModal(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function markDraft(emp: Employee, status: AttendanceStatus) {
    if (!canMarkAttendance || !emp.assigned_project_id) return;
    setSubmitNotice('');
    setDraftMap((prev) => ({ ...prev, [emp.id]: status }));
  }

  function markVisiblePresent() {
    if (!canMarkAttendance) return;
    setSubmitNotice('');
    setDraftMap((prev) => {
      const next = { ...prev };
      filteredEmployees.forEach((e) => {
        if (e.assigned_project_id && !next[e.id]) {
          next[e.id] = 'PRESENT';
        }
      });
      return next;
    });
  }

  async function handleSubmitAttendance() {
    if (!canMarkAttendance) return;
    const entries = employees
      .filter((e) => e.assigned_project_id && draftMap[e.id])
      .map((e) => ({
        employeeId: e.id,
        projectId: e.assigned_project_id!,
        status: draftMap[e.id],
      }));
    if (entries.length === 0) return;

    setSubmitting(true);
    setError('');
    try {
      await api('/attendance/submit', {
        method: 'POST',
        body: JSON.stringify({ attendanceDate: date, entries }),
      });
      await load();
      setSubmitNotice(
        `Attendance submitted for ${formatDate(date)} (${entries.length} employees). Admin and authorized users can now view status.`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const recordByEmp = new Map(records.map((r) => [r.employee_id, r]));
  const draftCount = Object.keys(draftMap).length;
  const hasPendingDraftChanges = employees.some((e) => {
    const saved = recordByEmp.get(e.id)?.status;
    const draft = draftMap[e.id];
    return Boolean(draft && draft !== saved);
  });
  const projectById = useMemo(() => {
    const m = new Map<string, ProjectOption>();
    projects.forEach((p) => m.set(p.id, p));
    return m;
  }, [projects]);
  const filteredProjects = categoryFilter ? projects.filter((p) => p.category === categoryFilter) : projects;

  const q = search.trim().toLowerCase();
  const filteredEmployees = employees.filter((e) => {
    if (categoryFilter) {
      const proj = e.assigned_project_id ? projectById.get(e.assigned_project_id) : undefined;
      if (!proj || proj.category !== categoryFilter) return false;
    }
    if (siteFilter && e.assigned_project_id !== siteFilter) return false;
    if (!q) return true;
    return [e.full_name, e.employee_code, e.designation, e.work_order_number || '', e.project_name || '']
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
  const filteredEmpIds = new Set(filteredEmployees.map((e) => e.id));
  const filteredSummary = summary.filter((s) => {
    if ((categoryFilter || siteFilter) && !filteredEmpIds.has(s.employee_id)) return false;
    if (!q) return true;
    return [s.full_name, s.employee_code, s.designation, s.project_name || '']
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const [staffYear, staffMonthNum] = staffMonth.split('-').map(Number);
  const staffDaysInMonth = useMemo(() => new Date(staffYear, staffMonthNum, 0).getDate(), [staffYear, staffMonthNum]);
  const staffFirstWeekday = useMemo(() => new Date(staffYear, staffMonthNum - 1, 1).getDay(), [staffYear, staffMonthNum]);
  const staffMonthTitle = useMemo(
    () => new Date(staffYear, staffMonthNum - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    [staffYear, staffMonthNum]
  );
  const staffDays = useMemo(
    () =>
      Array.from({ length: staffDaysInMonth }, (_, i) => {
        const day = i + 1;
        const iso = `${staffMonth}-${String(day).padStart(2, '0')}`;
        const weekdayIdx = new Date(staffYear, staffMonthNum - 1, day).getDay();
        return {
          day,
          iso,
          weekdayShort: WEEKDAYS[weekdayIdx].slice(0, 1),
          weekdayFull: WEEKDAYS[weekdayIdx],
          isToday: iso === todayIso,
        };
      }),
    [staffDaysInMonth, staffMonth, staffYear, staffMonthNum, todayIso]
  );
  const staffRecordMap = useMemo(() => {
    const m = new Map<string, AttendanceStatus>();
    staffMonthRecords.forEach((r) => m.set(`${r.employee_id}_${r.attendance_date}`, r.status as AttendanceStatus));
    return m;
  }, [staffMonthRecords]);
  const staffRecordByDate = useMemo(() => {
    const m = new Map<string, AttendanceRecord>();
    staffMonthRecords.forEach((r) => m.set(r.attendance_date, r));
    return m;
  }, [staffMonthRecords]);
  const staffEmployee = employees[0] || null;
  const staffHistoryRows = useMemo(
    () =>
      staffDays
        .filter((d) => d.iso <= todayIso || staffRecordByDate.has(d.iso))
        .slice()
        .reverse(),
    [staffDays, todayIso, staffRecordByDate]
  );

  return (
    <div className="lg:h-full flex flex-col gap-3">
      {error && <div className="shrink-0 p-3 bg-red-50 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Search, Site Filter, Date & Actions Bar */}
      <div className="shrink-0 scandi-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 basis-full sm:basis-auto sm:flex-1 min-w-0 sm:min-w-[260px]">
          {isSiteStaff ? (
            <>
              <button
                type="button"
                onClick={() => setStaffMonth((m) => shiftMonth(m, -1))}
                aria-label="Previous month"
                className="w-8 h-8 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#141a16] flex items-center justify-center transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={staffMonth}
                onChange={(e) => e.target.value && setStaffMonth(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-full bg-[#f4f3ef] text-[#141a16]"
              />
              <button
                type="button"
                onClick={() => setStaffMonth((m) => shiftMonth(m, 1))}
                aria-label="Next month"
                className="w-8 h-8 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#141a16] flex items-center justify-center transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-[11px] font-bold">
                <CalendarDays className="w-3.5 h-3.5" />
                {staffDaysInMonth} Days
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f4f3ef] text-[#52524e] text-[11px] font-bold">
                <Eye className="w-3.5 h-3.5" />
                View Only
              </span>
            </>
          ) : (
            <>
              <div className="relative flex-1 min-w-[220px] w-full sm:w-auto">
                <Search className="w-4 h-4 text-[#71716d] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search person, code, designation, or project..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#f4f3ef] rounded-full text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                />
              </div>
              <select
                value={siteFilter}
                onChange={(e) => setSiteFilter(e.target.value)}
                className="px-4 py-2.5 text-sm font-semibold rounded-full bg-[#f4f3ef] text-[#141a16] max-w-full sm:max-w-[320px]"
              >
                <option value="">All Sites ({filteredEmployees.length})</option>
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
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] text-[#141a16]"
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setView('daily')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-full transition ${
              view === 'daily' ? 'bg-[#141a16] text-white' : 'bg-[#f4f3ef] text-[#52524e]'
            }`}
          >
            Daily Roll
          </button>
          <button
            onClick={() => setView('monthly')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-full transition ${
              view === 'monthly' ? 'bg-[#141a16] text-white' : 'bg-[#f4f3ef] text-[#52524e]'
            }`}
          >
            Monthly Summary
          </button>
          {view === 'daily' && canMarkAttendance && (
            <>
              <button
                type="button"
                onClick={markVisiblePresent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#141a16] text-xs font-semibold transition"
              >
                <CheckCheck className="w-4 h-4" /> Mark Unmarked Present
              </button>
              <button
                type="button"
                disabled={submitting || draftCount === 0}
                onClick={handleSubmitAttendance}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition ${
                  hasPendingDraftChanges || !submission
                    ? 'bg-[#1a4d3e] hover:bg-[#141a16] text-white shadow-sm'
                    : 'bg-[#e8f5ee] text-[#1a4d3e] hover:bg-[#1a4d3e] hover:text-white'
                } disabled:opacity-50`}
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : `Submit Attendance (${draftCount})`}
              </button>
            </>
          )}
          {canAddEmployee && (
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" /> Add Employee
            </button>
          )}
        </div>

        {!isSiteStaff && projects.length > 0 && (
          <div className="w-full flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#f0efe9]">
            <span className="text-xs font-semibold text-[#71716d] mr-1">Site Division:</span>
            {SITE_DIVISIONS.map((div) => {
              const count = div.id ? projects.filter((p) => p.category === div.id).length : projects.length;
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
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    active
                      ? 'bg-[#141a16] text-white'
                      : 'bg-[#f4f3ef] text-[#52524e] hover:text-[#141a16]'
                  }`}
                >
                  {div.label} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {submitNotice && (
        <div className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#e8f5ee] border border-[#bbf7d0] text-xs font-semibold text-[#1a4d3e]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{submitNotice}</span>
        </div>
      )}

      {view === 'daily' && (
        <div
          className={`shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border text-xs ${
            isSiteStaff || submission
              ? 'bg-[#e8f5ee]/70 border-[#bbf7d0] text-[#141a16]'
              : 'bg-white border-[#e7e6e1] text-[#71716d]'
          }`}
        >
          {isSiteStaff ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1a4d3e] text-white text-[10px] font-bold">
                  My Attendance
                </span>
                <span className="font-semibold text-[#141a16]">
                  {staffEmployee ? `${staffEmployee.full_name} (${staffEmployee.employee_code})` : user?.fullName} · Today &amp; previous days (View Only)
                </span>
              </div>
              {staffEmployee && staffRecordByDate.get(todayIso)?.status ? (
                <StatusBadge value={staffRecordByDate.get(todayIso)!.status} />
              ) : (
                <span className="text-[11px] font-semibold text-[#71716d]">Not marked today by Site Manager</span>
              )}
            </div>
          ) : submission ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1a4d3e] text-white text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" /> Attendance Arrived
                </span>
                <span className="font-semibold text-[#141a16]">
                  Submitted by {submission.submitted_by_name}
                </span>
                <span className="text-[#71716d]">
                  · {new Date(submission.submitted_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="text-[#1a4d3e]">{submission.present_count} Present</span>
                <span className="text-[#92400e]">· {submission.half_count} Half Day</span>
                <span className="text-[#991b1b]">· {submission.absent_count} Absent</span>
                <span className="text-[#71716d]">· {submission.leave_count} Leave</span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#71716d] shrink-0" />
              <span>
                {canMarkAttendance
                  ? `Mark attendance for all employees on ${formatDate(date)} below, then click Submit Attendance to send it to Admin.`
                  : `Awaiting Site Manager submission for ${formatDate(date)}. Status will appear once submitted.`}
              </span>
            </div>
          )}
        </div>
      )}

      {view === 'daily' ? (
        isSiteStaff ? (
          <div className="flex-1 min-h-0 lg:overflow-y-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start pb-2">
            {/* Row-Wise Date History (Today + Previous Days) */}
            <div className="scandi-card overflow-hidden min-w-0">
              <div className="px-4 py-3 border-b border-[#f0efe9] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#141a16]">
                    {staffMonthTitle} · Date-Wise Attendance
                  </h2>
                  <p className="text-[11px] text-[#71716d]">
                    Today and all previous days marked by Site Manager (Read-Only).
                  </p>
                </div>
                {staffEmployee?.work_order_number && (
                  <span className="px-2.5 py-1 rounded-full bg-[#f4f3ef] text-[11px] font-bold text-[#141a16]">
                    {staffEmployee.work_order_number}
                  </span>
                )}
              </div>

              <div className="divide-y divide-[#f4f3ef] max-h-[540px] overflow-y-auto">
                {staffHistoryRows.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#71716d]">
                    No attendance rows for {staffMonthTitle}.
                  </div>
                ) : (
                  staffHistoryRows.map((d) => {
                    const rec = staffRecordByDate.get(d.iso);
                    const st = rec?.status as AttendanceStatus | undefined;
                    const meta = st ? ATTENDANCE_STATUS_META[st] : null;
                    return (
                      <div
                        key={d.iso}
                        className={`px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                          d.isToday ? 'bg-[#e8f5ee]/55' : 'hover:bg-[#faf9f6]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-xl border text-xs font-extrabold flex items-center justify-center shrink-0 ${
                              meta ? meta.cellCls : 'bg-[#f4f3ef] text-[#9c9b96] border-[#e7e6e1]'
                            }`}
                          >
                            {meta ? meta.symbol : '·'}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 font-bold text-[#141a16]">
                              <span>{formatDate(d.iso)}</span>
                              <span className="text-[11px] font-medium text-[#71716d]">{d.weekdayFull}</span>
                              {d.isToday && (
                                <span className="px-2 py-0.5 rounded-full bg-[#141a16] text-white text-[10px] font-bold">
                                  Today
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#71716d] truncate">
                              {staffEmployee?.work_order_number || '—'} · Check-in: {rec?.check_in_time || '—'}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0">
                          {st ? (
                            <StatusBadge value={st} />
                          ) : (
                            <span className="text-[11px] font-semibold text-[#9c9b96]">Not marked</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: View-Only Monthly Calendar Box */}
            <div className="lg:sticky lg:top-0">
              <AttendanceCalendarBox
                monthTitle={staffMonthTitle}
                daysInMonth={staffDaysInMonth}
                firstWeekday={staffFirstWeekday}
                days={staffDays}
                todayIso={todayIso}
                employeeId={staffEmployee?.id}
                recordMap={staffRecordMap}
                title="My Attendance Calendar"
                subtitleNote="View only — shows today's and previous attendance marked by Site Manager."
              />
            </div>
          </div>
        ) : (
        <>
          {/* Mobile Daily Attendance Cards */}
          <div className="md:hidden space-y-2.5 pb-2">
            {filteredEmployees.map((e) => {
              const rec = recordByEmp.get(e.id);
              const draftStatus = draftMap[e.id];
              const displayStatus = canMarkAttendance ? draftStatus : rec?.status;
              const isUnsavedDraft = canMarkAttendance && Boolean(draftStatus && draftStatus !== rec?.status);
              return (
                <div key={e.id} className="scandi-card p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[#141a16]">{e.full_name}</div>
                      <div className="text-[11px] text-[#71716d]">
                        {e.employee_code} · {e.designation}
                      </div>
                      <div className="text-[11px] text-[#52524e] mt-0.5">
                        {e.assigned_project_id && e.work_order_number ? (
                          <Link
                            to={`/projects/${e.assigned_project_id}`}
                            className="font-semibold text-[#1a4d3e] hover:underline"
                          >
                            {e.work_order_number}
                          </Link>
                        ) : (
                          e.work_order_number || '—'
                        )}{' '}
                        {e.project_name ? `· ${e.project_name}` : ''}
                      </div>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      {displayStatus ? (
                        <StatusBadge value={displayStatus} />
                      ) : (
                        <span className="text-[11px] text-[#9c9b96]">Not marked</span>
                      )}
                      {isUnsavedDraft && (
                        <span className="text-[10px] font-semibold text-[#92400e] bg-[#fef3c7] px-2 py-0.5 rounded-full">
                          Pending submit
                        </span>
                      )}
                    </div>
                  </div>
                  {canMarkAttendance && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {(['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => markDraft(e, st)}
                          className={`py-1.5 rounded-full text-[11px] font-semibold border transition ${
                            draftStatus === st
                              ? 'bg-[#1a4d3e] text-white border-[#1a4d3e]'
                              : 'bg-white text-[#52524e] border-[#e7e6e1]'
                          }`}
                        >
                          {st === 'HALF_DAY' ? 'Half' : st.charAt(0) + st.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden md:block flex-1 min-h-0 scandi-card overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Employee</th>
                <th className="px-4 py-3.5 font-semibold">Designation</th>
                <th className="px-4 py-3.5 font-semibold">Assigned Site</th>
                <th className="px-4 py-3.5 font-semibold">Status ({formatDate(date)})</th>
                {canMarkAttendance && <th className="px-4 py-3.5 font-semibold">Mark Attendance</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f3ef]">
              {filteredEmployees.map((e) => {
                const rec = recordByEmp.get(e.id);
                const draftStatus = draftMap[e.id];
                const displayStatus = canMarkAttendance ? draftStatus : rec?.status;
                const isUnsavedDraft = canMarkAttendance && Boolean(draftStatus && draftStatus !== rec?.status);
                return (
                  <tr key={e.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3.5">
                      <div className="text-base font-bold text-[#141a16]">{e.full_name}</div>
                      <div className="text-xs text-[#71716d]">{e.employee_code}</div>
                    </td>
                    <td className="px-4 py-3 text-[#52524e]">{e.designation}</td>
                    <td className="px-4 py-3">
                      {e.assigned_project_id && e.work_order_number ? (
                        <Link
                          to={`/projects/${e.assigned_project_id}`}
                          className="font-semibold text-[#1a4d3e] hover:underline inline-flex items-center gap-0.5"
                        >
                          {e.work_order_number}
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      ) : (
                        <span className="font-semibold text-[#141a16]">{e.work_order_number || '—'}</span>
                      )}
                      <div className="text-[11px] text-[#71716d] max-w-[200px] truncate">{e.project_name || ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      {displayStatus ? (
                        <div className="inline-flex items-center gap-1.5">
                          <StatusBadge value={displayStatus} />
                          {isUnsavedDraft && (
                            <span className="text-[10px] font-semibold text-[#92400e] bg-[#fef3c7] px-2 py-0.5 rounded-full">
                              Pending submit
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#9c9b96]">Not marked</span>
                      )}
                    </td>
                    {canMarkAttendance && (
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          {(['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => markDraft(e, st)}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                                draftStatus === st
                                  ? 'bg-[#1a4d3e] text-white border-[#1a4d3e]'
                                  : 'bg-white text-[#52524e] border-[#e7e6e1] hover:border-[#141a16]'
                              }`}
                            >
                              {st === 'HALF_DAY' ? 'Half' : st.charAt(0) + st.slice(1).toLowerCase()}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
        )
      ) : (
        <>
          <div className="md:hidden space-y-2.5 pb-2">
            {filteredSummary.map((s) => (
              <div key={s.employee_id} className="scandi-card p-4 space-y-2.5 text-sm">
                <div>
                  <div className="text-base font-extrabold text-[#141a16]">
                    {s.full_name} ({s.employee_code})
                  </div>
                  <div className="text-sm text-[#71716d]">{s.designation}</div>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-[#e8f5ee] text-[#1a4d3e] font-bold">
                    <div className="text-lg font-extrabold">{s.present_days}</div>
                    <div className="text-xs font-semibold">Present</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#fef3c7] text-[#92400e] font-bold">
                    <div className="text-lg font-extrabold">{s.half_days}</div>
                    <div className="text-xs font-semibold">Half</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#fee2e2] text-[#991b1b] font-bold">
                    <div className="text-lg font-extrabold">{s.absent_days}</div>
                    <div className="text-xs font-semibold">Absent</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#f4f3ef] text-[#52524e] font-bold">
                    <div className="text-lg font-extrabold">{s.leave_days}</div>
                    <div className="text-xs font-semibold">Leave</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block flex-1 min-h-0 scandi-card overflow-auto">
          <table className="w-full text-left text-base">
            <thead className="sticky top-0 z-10 bg-[#141a16] text-white text-sm sm:text-base">
              <tr>
                <th className="px-5 py-4 font-bold">Employee</th>
                <th className="px-5 py-4 font-bold">Designation</th>
                <th className="px-5 py-4 font-bold">Present</th>
                <th className="px-5 py-4 font-bold">Half Day</th>
                <th className="px-5 py-4 font-bold">Absent</th>
                <th className="px-5 py-4 font-bold">Leave</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f3ef]">
              {filteredSummary.map((s) => (
                <tr key={s.employee_id} className="hover:bg-[#faf9f6]">
                  <td className="px-5 py-4 text-base sm:text-lg font-extrabold text-[#141a16]">{s.full_name} ({s.employee_code})</td>
                  <td className="px-5 py-4 text-base font-medium text-[#52524e]">{s.designation}</td>
                  <td className="px-5 py-4">
                    <span className="inline-flex min-w-[44px] justify-center px-3.5 py-1 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-base font-extrabold">
                      {s.present_days}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex min-w-[44px] justify-center px-3.5 py-1 rounded-full bg-[#fef3c7] text-[#92400e] text-base font-extrabold">
                      {s.half_days}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex min-w-[44px] justify-center px-3.5 py-1 rounded-full bg-[#fee2e2] text-[#991b1b] text-base font-extrabold">
                      {s.absent_days}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex min-w-[44px] justify-center px-3.5 py-1 rounded-full bg-[#f4f3ef] text-[#52524e] text-base font-extrabold">
                      {s.leave_days}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      {/* Easy Add Employee Modal */}
      {showAddModal && (
        <Modal
          title="Add Site Employee"
          subtitle="Register site staff and assign to a work order"
          onClose={() => setShowAddModal(false)}
          maxWidthClass="max-w-lg"
        >
          <form onSubmit={handleCreateEmployee} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Employee Code</label>
                <input
                  required
                  value={empForm.employeeCode}
                  onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Designation</label>
                <select
                  value={empForm.designation}
                  onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                  className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                >
                  {DESIGNATIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Full Name</label>
              <input
                placeholder="e.g. Rohan Patil"
                required
                value={empForm.fullName}
                onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] placeholder-[#9c9b96] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Assign to Project / Site</label>
              <select
                required={projects.length > 0}
                value={empForm.assignedProjectId}
                onChange={(e) => setEmpForm({ ...empForm, assignedProjectId: e.target.value })}
                className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition truncate"
              >
                <option value="">Select Site</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.work_order_number} · {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Phone</label>
                <input
                  placeholder="+91 98..."
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-medium text-[#141a16] placeholder-[#9c9b96] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Daily Wage (INR)</label>
                <input
                  type="number"
                  required
                  value={empForm.dailyWage}
                  onChange={(e) => setEmpForm({ ...empForm, dailyWage: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['750', '950', '1100', '1500'].map((w) => {
                const active = empForm.dailyWage === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setEmpForm({ ...empForm, dailyWage: w })}
                    className={`px-3 py-1.5 rounded-full border text-[11px] font-bold transition ${
                      active
                        ? 'bg-[#1a4d3e] text-white border-[#1a4d3e]'
                        : 'bg-[#e8f5ee] hover:bg-[#1a4d3e] hover:text-white text-[#1a4d3e] border-[#bbf7d0]'
                    }`}
                  >
                    ₹{w}/day
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#efeee9]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs font-bold text-[#71716d] hover:bg-[#f4f3ef] rounded-full transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#1a4d3e] hover:bg-[#141a16] text-white rounded-full transition"
              >
                Save Employee
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
