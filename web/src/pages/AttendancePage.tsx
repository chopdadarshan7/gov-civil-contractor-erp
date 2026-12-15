import { useEffect, useState } from 'react';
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
  const canAddEmployee = user && ['SUPER_ADMIN', 'PROJECT_MANAGER', 'ACCOUNTANT'].includes(user.role);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [summary, setSummary] = useState<MonthlySummary[]>([]);
  const [view, setView] = useState<'daily' | 'monthly'>('daily');
  const [search, setSearch] = useState('');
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
    <div className="space-y-4">
      <div className="rounded-2xl glass-black p-5 border-b-4 border-b-orange-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">Site-wise Employee Attendance</h2>
          <p className="text-xs text-neutral-300 mt-0.5">
            Easy employee onboarding, daily site muster roll, and monthly attendance summary
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl bg-white text-neutral-950 font-semibold"
          />
          <button
            onClick={() => setView('daily')}
            className={`px-3 py-2 text-xs font-bold rounded-xl ${view === 'daily' ? 'bg-orange-500 text-white shadow' : 'bg-white/15 text-white hover:bg-white/25'}`}
          >
            Daily Roll
          </button>
          <button
            onClick={() => setView('monthly')}
            className={`px-3 py-2 text-xs font-bold rounded-xl ${view === 'monthly' ? 'bg-orange-500 text-white shadow' : 'bg-white/15 text-white hover:bg-white/25'}`}
          >
            Monthly Summary
          </button>
          {canAddEmployee && (
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold shadow"
            >
              <Plus className="w-4 h-4" /> Add Employee
            </button>
          )}
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">{error}</div>}

      {/* Search, Site Filter & Bulk Action Bar */}
      <div className="glass-white rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-orange-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search person name, employee code, designation, or project/work order..."
            className="w-full pl-9 pr-3 py-2 text-xs font-medium border border-neutral-200 rounded-xl bg-white text-neutral-950 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
        <select
          value={siteFilter}
          onChange={(e) => setSiteFilter(e.target.value)}
          className="px-3 py-2 text-xs font-semibold border border-neutral-200 rounded-xl bg-white text-neutral-900"
        >
          <option value="">All Sites ({employees.length})</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.work_order_number} · {p.name.slice(0, 26)}
            </option>
          ))}
        </select>
        {view === 'daily' && (
          <button
            onClick={markVisiblePresent}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-950 hover:bg-orange-500 text-white text-xs font-bold transition"
          >
            <CheckCheck className="w-4 h-4" /> Mark Unmarked Present
          </button>
        )}
      </div>

      {view === 'daily' ? (
        <div className="glass-white rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-950 text-white uppercase">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Assigned Site</th>
                <th className="px-4 py-3">Status ({formatDate(date)})</th>
                <th className="px-4 py-3">Mark Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredEmployees.map((e) => {
                const rec = recordByEmp.get(e.id);
                return (
                  <tr key={e.id} className="hover:bg-orange-50/40">
                    <td className="px-4 py-3">
                      <div className="font-bold text-neutral-950">{e.full_name}</div>
                      <div className="text-[11px] text-neutral-400">{e.employee_code}</div>
                    </td>
                    <td className="px-4 py-3 text-neutral-700">{e.designation}</td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-neutral-900">{e.work_order_number || '—'}</span>
                      <div className="text-[11px] text-neutral-500 max-w-[200px] truncate">{e.project_name || ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      {rec ? <StatusBadge value={rec.status} /> : <span className="text-neutral-400">Not marked</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        {(['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const).map((st) => (
                          <button
                            key={st}
                            onClick={() => mark(e, st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                              rec?.status === st
                                ? 'bg-orange-500 text-white border-orange-500'
                                : 'bg-white text-neutral-700 border-neutral-200 hover:border-orange-400'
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
        <div className="glass-white rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-950 text-white uppercase">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Present</th>
                <th className="px-4 py-3">Half Day</th>
                <th className="px-4 py-3">Absent</th>
                <th className="px-4 py-3">Leave</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredSummary.map((s) => (
                <tr key={s.employee_id}>
                  <td className="px-4 py-3 font-bold text-neutral-950">{s.full_name} ({s.employee_code})</td>
                  <td className="px-4 py-3">{s.designation}</td>
                  <td className="px-4 py-3 font-bold text-emerald-700">{s.present_days}</td>
                  <td className="px-4 py-3 text-amber-700">{s.half_days}</td>
                  <td className="px-4 py-3 text-red-600">{s.absent_days}</td>
                  <td className="px-4 py-3 text-neutral-600">{s.leave_days}</td>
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
