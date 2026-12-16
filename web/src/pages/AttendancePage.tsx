import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCheck, CheckCircle2, Clock, Plus, Search, Send } from 'lucide-react';
import { api, formatDate } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';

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

type AttendanceStatus = 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'LEAVE';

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
}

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

export function AttendancePage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const canMarkAttendance = user?.role === 'SITE_MANAGER';
  const isSiteStaff = user?.role === 'SITE_STAFF';
  const canAddEmployee = user && ['SUPER_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER', 'ACCOUNTANT'].includes(user.role);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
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
    const [emps, recs, sub, sum, projs] = await Promise.all([
      api<Employee[]>('/attendance/employees'),
      api<AttendanceRecord[]>(`/attendance?date=${date}`),
      api<AttendanceSubmission | null>(`/attendance/submission?date=${date}`),
      api<MonthlySummary[]>(`/attendance/monthly-summary?month=${date.slice(0, 7)}`),
      api<ProjectOption[]>('/projects'),
    ]);
    setEmployees(emps);
    setRecords(recs);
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
  }, [date]);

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
  const q = search.trim().toLowerCase();
  const filteredEmployees = employees.filter((e) => {
    if (siteFilter && e.assigned_project_id !== siteFilter) return false;
    if (!q) return true;
    return [e.full_name, e.employee_code, e.designation, e.work_order_number || '', e.project_name || '']
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
  const filteredSummary = summary.filter((s) => {
    if (!q) return true;
    return [s.full_name, s.employee_code, s.designation, s.project_name || '']
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="lg:h-full flex flex-col gap-3">
      {error && <div className="shrink-0 p-3 bg-red-50 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Search, Site Filter, Date & Actions Bar */}
      <div className="shrink-0 scandi-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 w-full sm:w-auto sm:min-w-[260px]">
          {!isSiteStaff && (
            <>
              <div className="relative flex-1 min-w-[180px] w-full sm:w-auto">
                <Search className="w-4 h-4 text-[#71716d] absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search person, code, designation, or project..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#f4f3ef] rounded-full text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                />
              </div>
              <select
                value={siteFilter}
                onChange={(e) => setSiteFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] text-[#141a16] max-w-full"
              >
                <option value="">All Sites ({employees.length})</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.work_order_number} · {p.name.slice(0, 24)}
                  </option>
                ))}
              </select>
            </>
          )}
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] text-[#141a16]"
          />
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
                  Showing only your attendance record for {formatDate(date)}.
                </span>
              </div>
              {filteredEmployees[0] && recordByEmp.get(filteredEmployees[0].id)?.status ? (
                <StatusBadge value={recordByEmp.get(filteredEmployees[0].id)!.status} />
              ) : (
                <span className="text-[11px] font-semibold text-[#71716d]">Not marked yet by Site Manager</span>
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
                        {e.work_order_number || '—'} {e.project_name ? `· ${e.project_name}` : ''}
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
          <table className="w-full text-left text-xs">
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
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#141a16]">{e.full_name}</div>
                      <div className="text-[11px] text-[#71716d]">{e.employee_code}</div>
                    </td>
                    <td className="px-4 py-3 text-[#52524e]">{e.designation}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-[#141a16]">{e.work_order_number || '—'}</span>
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
      ) : (
        <>
          <div className="md:hidden space-y-2.5 pb-2">
            {filteredSummary.map((s) => (
              <div key={s.employee_id} className="scandi-card p-4 space-y-2 text-xs">
                <div>
                  <div className="font-bold text-[#141a16]">
                    {s.full_name} ({s.employee_code})
                  </div>
                  <div className="text-[11px] text-[#71716d]">{s.designation}</div>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                  <div className="p-2 rounded-xl bg-[#e8f5ee] text-[#1a4d3e] font-bold">
                    <div>{s.present_days}</div>
                    <div className="text-[10px] font-medium">Present</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#fef3c7] text-[#92400e] font-bold">
                    <div>{s.half_days}</div>
                    <div className="text-[10px] font-medium">Half</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#fee2e2] text-[#991b1b] font-bold">
                    <div>{s.absent_days}</div>
                    <div className="text-[10px] font-medium">Absent</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#f4f3ef] text-[#52524e] font-bold">
                    <div>{s.leave_days}</div>
                    <div className="text-[10px] font-medium">Leave</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block flex-1 min-h-0 scandi-card overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Employee</th>
                <th className="px-4 py-3.5 font-semibold">Designation</th>
                <th className="px-4 py-3.5 font-semibold">Present</th>
                <th className="px-4 py-3.5 font-semibold">Half Day</th>
                <th className="px-4 py-3.5 font-semibold">Absent</th>
                <th className="px-4 py-3.5 font-semibold">Leave</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f3ef]">
              {filteredSummary.map((s) => (
                <tr key={s.employee_id}>
                  <td className="px-4 py-3 font-bold text-[#141a16]">{s.full_name} ({s.employee_code})</td>
                  <td className="px-4 py-3">{s.designation}</td>
                  <td className="px-4 py-3 font-bold text-[#1a4d3e]">{s.present_days}</td>
                  <td className="px-4 py-3 text-[#92400e]">{s.half_days}</td>
                  <td className="px-4 py-3 text-[#991b1b]">{s.absent_days}</td>
                  <td className="px-4 py-3 text-[#71716d]">{s.leave_days}</td>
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
                required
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
