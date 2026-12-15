import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCheck, Plus, Search } from 'lucide-react';
import { api, formatDate } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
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
  const canAddEmployee = user && ['SUPER_ADMIN', 'PROJECT_MANAGER', 'ACCOUNTANT'].includes(user.role);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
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
    const [emps, recs, sum, projs] = await Promise.all([
      api<Employee[]>('/attendance/employees'),
      api<AttendanceRecord[]>(`/attendance?date=${date}`),
      api<MonthlySummary[]>(`/attendance/monthly-summary?month=${date.slice(0, 7)}`),
      api<ProjectOption[]>('/projects'),
    ]);
    setEmployees(emps);
    setRecords(recs);
    setSummary(sum);
    setProjects(projs);
  }

  useEffect(() => {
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

  async function mark(emp: Employee, status: 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'LEAVE') {
    if (!emp.assigned_project_id) return;
    await api('/attendance', {
      method: 'POST',
      body: JSON.stringify({
        employeeId: emp.id,
        projectId: emp.assigned_project_id,
        attendanceDate: date,
        status,
      }),
    });
    await load();
  }

  async function markVisiblePresent() {
    const targets = filteredEmployees.filter((e) => e.assigned_project_id && !recordByEmp.has(e.id));
    await Promise.all(
      targets.map((e) =>
        api('/attendance', {
          method: 'POST',
          body: JSON.stringify({
            employeeId: e.id,
            projectId: e.assigned_project_id,
            attendanceDate: date,
            status: 'PRESENT',
          }),
        })
      )
    );
    await load();
  }

  const recordByEmp = new Map(records.map((r) => [r.employee_id, r]));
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
    <div className="h-[calc(100vh-7.5rem)] flex flex-col gap-3">
      {error && <div className="shrink-0 p-3 bg-red-50 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Search, Site Filter, Date & Actions Bar */}
      <div className="shrink-0 scandi-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px]">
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
            className="px-3 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] text-[#141a16]"
          >
            <option value="">All Sites ({employees.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.work_order_number} · {p.name.slice(0, 24)}
              </option>
            ))}
          </select>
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
          {view === 'daily' && (
            <button
              onClick={markVisiblePresent}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#141a16] text-xs font-semibold transition"
            >
              <CheckCheck className="w-4 h-4" /> Mark Unmarked Present
            </button>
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

      {view === 'daily' ? (
        <div className="flex-1 min-h-0 scandi-card overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Employee</th>
                <th className="px-4 py-3.5 font-semibold">Designation</th>
                <th className="px-4 py-3.5 font-semibold">Assigned Site</th>
                <th className="px-4 py-3.5 font-semibold">Status ({formatDate(date)})</th>
                <th className="px-4 py-3.5 font-semibold">Mark Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f3ef]">
              {filteredEmployees.map((e) => {
                const rec = recordByEmp.get(e.id);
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
                      {rec ? <StatusBadge value={rec.status} /> : <span className="text-[#9c9b96]">Not marked</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        {(['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const).map((st) => (
                          <button
                            key={st}
                            onClick={() => mark(e, st)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                              rec?.status === st
                                ? 'bg-[#1a4d3e] text-white border-[#1a4d3e]'
                                : 'bg-white text-[#52524e] border-[#e7e6e1] hover:border-[#141a16]'
                            }`}
                          >
                            {st === 'HALF_DAY' ? 'Half' : st.charAt(0) + st.slice(1).toLowerCase()}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex-1 min-h-0 scandi-card overflow-auto">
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
      )}

      {/* Easy Add Employee Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateEmployee}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3.5 shadow-2xl border border-neutral-200"
          >
            <h3 className="text-base font-extrabold text-neutral-950">Add Site Employee</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 mb-1">Employee Code</label>
                <input
                  required
                  value={empForm.employeeCode}
                  onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 mb-1">Designation</label>
                <select
                  value={empForm.designation}
                  onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-xl bg-white"
                >
                  {DESIGNATIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-600 mb-1">Full Name</label>
              <input
                placeholder="e.g. Rohan Patil"
                required
                value={empForm.fullName}
                onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                className="w-full px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-600 mb-1">Assign to Project / Site</label>
              <select
                required
                value={empForm.assignedProjectId}
                onChange={(e) => setEmpForm({ ...empForm, assignedProjectId: e.target.value })}
                className="w-full px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-xl bg-white"
              >
                <option value="">Select Site</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.work_order_number} · {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 mb-1">Phone</label>
                <input
                  placeholder="+91 98..."
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-600 mb-1">Daily Wage (INR)</label>
                <input
                  type="number"
                  required
                  value={empForm.dailyWage}
                  onChange={(e) => setEmpForm({ ...empForm, dailyWage: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-xl"
                />
              </div>
            </div>

            <div className="flex gap-1.5">
              {['750', '950', '1100', '1500'].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setEmpForm({ ...empForm, dailyWage: w })}
                  className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-500 hover:text-white text-orange-700 border border-orange-200 text-[10px] font-bold transition"
                >
                  ₹{w}/day
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs font-bold text-neutral-600 hover:bg-neutral-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-extrabold bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow"
              >
                Save Employee
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
