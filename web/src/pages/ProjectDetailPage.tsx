import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, AlertCircle, Upload, Download, Lock, Trash2 } from 'lucide-react';
import { api, formatDate, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

interface ProjectDetail {
  project: {
    id: string;
    work_order_number: string;
    name: string;
    site_location: string;
    category: string;
    client_department: string;
    contract_amount: string;
    duration_months: number;
    start_date: string;
    completion_deadline: string;
    physical_progress: string;
    financial_progress: string;
    status: string;
    completion_certificate_status: string;
    project_manager_name: string | null;
    checklist_health: 'GREEN' | 'RED';
  };
  checklists: Array<{
    id: string;
    title: string;
    category: string;
    is_required: boolean;
    status: 'PENDING' | 'COMPLETED';
    assigned_to: string | null;
    assignee_name: string | null;
    due_date: string | null;
  }>;
  dailyUpdates: Array<{
    id: string;
    update_date: string;
    work_summary: string;
    completed_work: string;
    pending_work: string | null;
    delays_or_blockers: string | null;
    physical_progress_after: string | null;
    workers_on_site: number;
    logged_by_name: string | null;
  }>;
  monthlyTargets: Array<{
    month_index: number;
    month_label: string;
    target_amount: string;
    actual_amount: string;
    target_physical_pct: string;
    actual_physical_pct: string;
  }>;
  bills: Array<{
    id: string;
    bill_number: string;
    bill_type: string;
    amount: string;
    paid_amount: string;
    status: string;
    generated_date: string;
  }>;
  expenses: Array<{
    id: string;
    category: string;
    vendor_name: string | null;
    description: string;
    amount: string;
    expense_date: string;
  }>;
  assignees: Array<{ id: string; name: string }>;
  documents: Array<{
    id: string;
    doc_type: string;
    file_name: string;
    created_at: string;
    uploaded_by_name: string | null;
    data_url?: string;
  }>;
}

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<ProjectDetail | null>(null);
  const [tab, setTab] = useState<'checklist' | 'daily' | 'monthly' | 'finance' | 'docs'>('checklist');
  const [error, setError] = useState('');

  const [dailyForm, setDailyForm] = useState({
    workSummary: '',
    completedWork: '',
    pendingWork: '',
    delaysOrBlockers: '',
    physicalProgressAfter: '',
    workersOnSite: '25',
  });

  const [docType, setDocType] = useState('CONTRACT_AGREEMENT');
  const [confirmDeleteDocId, setConfirmDeleteDocId] = useState<string | null>(null);

  async function load() {
    if (!id) return;
    const res = await api<ProjectDetail>(`/projects/${id}`);
    setData(res);
    setDailyForm((f) => ({ ...f, physicalProgressAfter: res.project.physical_progress }));
  }

  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, [id]);

  async function toggleChecklist(itemId: string, currentStatus: string) {
    if (!id) return;
    const nextStatus = currentStatus === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    await api(`/projects/${id}/checklists/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await load();
  }

  async function assignChecklistItem(itemId: string, assignedTo: string) {
    if (!id) return;
    await api(`/projects/${id}/checklists/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ assignedTo }),
    });
    await load();
  }

  async function closeProject() {
    if (!id) return;
    await api(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'CLOSED' }),
    });
    await load();
  }

  async function submitDailyUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    await api(`/projects/${id}/daily-updates`, {
      method: 'POST',
      body: JSON.stringify({
        workSummary: dailyForm.workSummary,
        completedWork: dailyForm.completedWork,
        pendingWork: dailyForm.pendingWork || undefined,
        delaysOrBlockers: dailyForm.delaysOrBlockers || undefined,
        physicalProgressAfter: dailyForm.physicalProgressAfter
          ? Number(dailyForm.physicalProgressAfter)
          : undefined,
        workersOnSite: Number(dailyForm.workersOnSite || 0),
      }),
    });
    setDailyForm({
      workSummary: '',
      completedWork: '',
      pendingWork: '',
      delaysOrBlockers: '',
      physicalProgressAfter: '',
      workersOnSite: '25',
    });
    await load();
  }

  async function uploadDocument(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('entityType', 'PROJECT');
    fd.append('entityId', id);
    fd.append('docType', docType);
    await api('/documents/upload', { method: 'POST', body: fd });
    await load();
  }

  async function deleteDocument(docId: string) {
    await api(`/documents/${docId}`, { method: 'DELETE' });
    setConfirmDeleteDocId(null);
    await load();
  }

  async function updateCompletionStatus(completionCertificateStatus: string) {
    if (!id) return;
    await api(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completionCertificateStatus }),
    });
    await load();
  }

  if (error) return <div className="p-4 bg-red-50 text-red-700 rounded-xl text-xs">{error}</div>;
  if (!data) return <div className="p-8 text-center text-slate-500 text-sm">Loading project...</div>;

  const { project } = data;
  const isGreen = project.checklist_health === 'GREEN';

  return (
    <div className="lg:h-full flex flex-col gap-3">
      {/* Pinned Top Project Header */}
      <div className="shrink-0 flex flex-wrap sm:flex-nowrap items-start sm:items-center gap-3 scandi-card p-3.5">
        <Link to="/projects" className="w-9 h-9 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] flex items-center justify-center shrink-0">
          <ArrowLeft className="w-4 h-4 text-[#141a16]" />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#1a4d3e]">{project.work_order_number}</span>
            <StatusBadge value={project.status} />
            <StatusBadge value={project.checklist_health} />
          </div>
          <h2 className="text-base font-bold text-[#141a16] sm:truncate">{project.name}</h2>
          <p className="text-xs text-[#71716d] sm:truncate">
            {project.client_department} · {project.site_location} · PM: {project.project_manager_name || 'Unassigned'}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2 sm:hidden text-xs font-bold">
            <span className="px-2.5 py-1 rounded-full bg-[#f4f3ef] text-[#141a16]">
              Contract: {formatINR(project.contract_amount)}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5ee] text-[#1a4d3e]">
              Phys {project.physical_progress}% · Fin {project.financial_progress}%
            </span>
          </div>
        </div>
        <div className="text-right text-xs font-bold shrink-0 hidden sm:block">
          <div className="text-[#141a16]">Contract: {formatINR(project.contract_amount)}</div>
          <div className="text-[#71716d]">Phys {project.physical_progress}% · Fin {project.financial_progress}%</div>
        </div>
      </div>

      {/* Pinned Checklist Compliance Banner */}
      <div
        className={`shrink-0 p-3.5 rounded-3xl border flex items-center justify-between gap-3 ${
          isGreen ? 'bg-[#e8f5ee] border-[#bbf7d0] text-[#1a4d3e]' : 'bg-[#fee2e2] border-[#fecaca] text-[#991b1b]'
        }`}
      >
        <div className="flex items-center gap-3">
          {isGreen ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <div>
            <div className="text-xs font-bold uppercase tracking-wide">
              Project Checklist Status: {project.checklist_health}
            </div>
            <div className="text-xs">
              {isGreen
                ? 'All required contract, insurance, compliance, and closure items are completed.'
                : 'One or more required checklist items remain PENDING. Complete all required items to turn GREEN.'}
            </div>
          </div>
        </div>
      </div>

      {/* Pinned Tabs */}
      <div className="shrink-0 flex flex-wrap gap-2 pb-1">
        {[
          { key: 'checklist', label: `Checklist (${data.checklists.length})` },
          { key: 'daily', label: `Daily Updates (${data.dailyUpdates.length})` },
          { key: 'monthly', label: 'Monthly Target vs Actual' },
          { key: 'finance', label: `Bills & Expenses (${data.bills.length + data.expenses.length})` },
          { key: 'docs', label: `Documents & Closure (${data.documents.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
              tab === t.key ? 'bg-[#141a16] text-white' : 'bg-white border border-[#e7e6e1] text-[#52524e] hover:text-[#141a16]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 min-h-0 lg:overflow-y-auto pr-0.5 sm:pr-1 pb-2">
      {tab === 'checklist' && (
        <div className="scandi-card divide-y divide-[#f4f3ef]">
          {data.checklists.map((item) => (
            <div key={item.id} className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#faf9f6]">
              <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0 w-full sm:w-auto sm:min-w-[240px]">
                <input
                  type="checkbox"
                  checked={item.status === 'COMPLETED'}
                  onChange={() => toggleChecklist(item.id, item.status)}
                  className="mt-1 h-4 w-4 accent-[#1a4d3e] rounded shrink-0"
                />
                <div className="min-w-0">
                  <div className={`text-sm font-semibold ${item.status === 'COMPLETED' ? 'line-through text-[#9c9b96]' : 'text-[#141a16]'}`}>
                    {item.title}
                  </div>
                  <div className="text-xs text-[#71716d] mt-0.5">
                    {item.category} · {item.is_required ? 'Required' : 'Optional'} · Due {formatDate(item.due_date)}
                  </div>
                </div>
              </label>
              <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                <select
                  value={item.assigned_to || ''}
                  onChange={(e) => assignChecklistItem(item.id, e.target.value)}
                  aria-label={`Assign ${item.title}`}
                  className="px-3 py-1.5 text-xs font-semibold rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[#141a16] flex-1 sm:flex-initial max-w-[230px]"
                >
                  <option value="">Unassigned</option>
                  {data.assignees.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
                <StatusBadge value={item.status === 'COMPLETED' ? 'GREEN' : 'RED'} />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'daily' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={submitDailyUpdate} className="scandi-card p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-[#141a16]">Log Daily Site Update</h3>
            <textarea
              placeholder="Today's work summary..."
              required
              rows={2}
              value={dailyForm.workSummary}
              onChange={(e) => setDailyForm({ ...dailyForm, workSummary: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white"
            />
            <input
              placeholder="Completed work"
              required
              value={dailyForm.completedWork}
              onChange={(e) => setDailyForm({ ...dailyForm, completedWork: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white"
            />
            <input
              placeholder="Pending work"
              value={dailyForm.pendingWork}
              onChange={(e) => setDailyForm({ ...dailyForm, pendingWork: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white"
            />
            <input
              placeholder="Delays or blockers (if any)"
              value={dailyForm.delaysOrBlockers}
              onChange={(e) => setDailyForm({ ...dailyForm, delaysOrBlockers: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#71716d] mb-1">Physical %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={dailyForm.physicalProgressAfter}
                  onChange={(e) => setDailyForm({ ...dailyForm, physicalProgressAfter: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#71716d] mb-1">Workers on Site</label>
                <input
                  type="number"
                  min={0}
                  value={dailyForm.workersOnSite}
                  onChange={(e) => setDailyForm({ ...dailyForm, workersOnSite: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
                />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-bold rounded-full transition">
              Submit Site Update
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {data.dailyUpdates.map((u) => (
              <div key={u.id} className="scandi-card p-4">
                <div className="flex items-center justify-between text-xs text-[#71716d] mb-1">
                  <span className="font-bold text-[#141a16]">{formatDate(u.update_date)}</span>
                  <span>{u.workers_on_site} workers · Logged by {u.logged_by_name || 'Staff'}</span>
                </div>
                <p className="text-sm font-semibold text-[#141a16]">{u.work_summary}</p>
                <p className="text-xs text-[#1a4d3e] font-medium mt-1">Completed: {u.completed_work}</p>
                {u.pending_work && <p className="text-xs text-[#52524e] mt-0.5">Pending: {u.pending_work}</p>}
                {u.delays_or_blockers && u.delays_or_blockers !== 'None' && (
                  <p className="text-xs text-[#991b1b] mt-0.5 font-semibold">Blocker: {u.delays_or_blockers}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'monthly' && (
        <>
          <div className="md:hidden space-y-2.5">
            {data.monthlyTargets.map((m) => {
              const target = Number(m.target_amount);
              const actual = Number(m.actual_amount);
              const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
              return (
                <div key={m.month_index} className="scandi-card p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#141a16]">{m.month_label}</span>
                    <span className="font-extrabold text-[#141a16]">{pct}%</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#71716d]">
                    <span>Target: <strong className="text-[#141a16]">{formatINR(target)}</strong></span>
                    <span>Actual: <strong className="text-[#1a4d3e]">{formatINR(actual)}</strong></span>
                  </div>
                  <div className="h-2 bg-[#eae9e4] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct >= 95 ? 'bg-[#1a4d3e]' : 'bg-[#d97706]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block scandi-card overflow-x-auto">
            <table className="w-full text-left text-xs">
            <thead className="bg-[#141a16] text-white">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Month</th>
                <th className="px-4 py-3.5 font-semibold">Target Amount</th>
                <th className="px-4 py-3.5 font-semibold">Actual Amount</th>
                <th className="px-4 py-3.5 font-semibold">Target vs Actual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f3ef]">
              {data.monthlyTargets.map((m) => {
                const target = Number(m.target_amount);
                const actual = Number(m.actual_amount);
                const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
                return (
                  <tr key={m.month_index} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3 font-semibold text-[#141a16]">{m.month_label}</td>
                    <td className="px-4 py-3">{formatINR(target)}</td>
                    <td className="px-4 py-3 font-semibold text-[#141a16]">{formatINR(actual)}</td>
                    <td className="px-4 py-3 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-[#eae9e4] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${pct >= 95 ? 'bg-[#1a4d3e]' : 'bg-[#d97706]'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-semibold w-10 text-right text-[#141a16]">{pct}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
      )}

      {tab === 'finance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="scandi-card p-5">
            <h3 className="text-sm font-bold text-[#141a16] mb-3">Project Bills (RA &amp; Final)</h3>
            <div className="space-y-2">
              {data.bills.map((b) => (
                <Link
                  key={b.id}
                  to={`/finance/bills/${b.id}`}
                  className="p-3 rounded-2xl bg-[#f4f3ef] hover:bg-[#e8f5ee]/60 transition flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-[#141a16] hover:text-[#1a4d3e]">
                      {b.bill_number} ({b.bill_type.replace('_', ' ')})
                    </div>
                    <div className="text-[#71716d]">Generated {formatDate(b.generated_date)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#141a16]">{formatINR(b.amount)}</div>
                    <StatusBadge value={b.status} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
          <div className="scandi-card p-5">
            <h3 className="text-sm font-bold text-[#141a16] mb-3">Project Expenses</h3>
            <div className="space-y-2">
              {data.expenses.map((ex) => (
                <div key={ex.id} className="p-3 rounded-2xl bg-[#f4f3ef] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[#141a16]">{ex.description}</div>
                    <div className="text-[#71716d]">{ex.category} · {ex.vendor_name || 'Direct'}</div>
                  </div>
                  <div className="font-bold text-[#141a16]">{formatINR(ex.amount)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'docs' && (() => {
        const finalBill = data.bills.find((b) => b.bill_type === 'FINAL_BILL');
        const canClose =
          isGreen &&
          project.completion_certificate_status === 'ISSUED' &&
          Boolean(finalBill && finalBill.status === 'PAID');

        return (
          <div className="space-y-4">
            {/* Project Closure Readiness Card */}
            <div className="scandi-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#141a16]">Project Closure Requirements</h3>
                  <p className="text-xs text-[#71716d] mt-0.5">
                    Checklist GREEN, Completion Certificate ISSUED, and Final Bill verified before closure.
                  </p>
                </div>
                {project.status === 'CLOSED' ? (
                  <StatusBadge value="COMPLETED" />
                ) : (
                  <button
                    type="button"
                    disabled={!canClose}
                    onClick={closeProject}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-bold transition disabled:opacity-40"
                  >
                    <Lock className="w-3.5 h-3.5" /> Close Project
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-[#f4f3ef] flex items-center justify-between">
                  <span className="font-semibold text-[#141a16]">1. Checklist Compliance</span>
                  <StatusBadge value={project.checklist_health} />
                </div>
                <div className="p-3 rounded-2xl bg-[#f4f3ef] flex items-center justify-between">
                  <span className="font-semibold text-[#141a16]">2. Final Bill</span>
                  <StatusBadge value={finalBill ? finalBill.status : 'PENDING'} />
                </div>
                <div className="p-3 rounded-2xl bg-[#f4f3ef] flex items-center justify-between">
                  <span className="font-semibold text-[#141a16]">3. Completion Cert</span>
                  <StatusBadge value={project.completion_certificate_status} />
                </div>
              </div>
            </div>

            <div className="scandi-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#f0efe9]">
                <div>
                  <div className="text-xs font-bold text-[#141a16]">Completion Certificate Status</div>
                  <div className="mt-1"><StatusBadge value={project.completion_certificate_status} /></div>
                </div>
                <select
                  value={project.completion_certificate_status}
                  onChange={(e) => updateCompletionStatus(e.target.value)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[#141a16]"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="APPLIED">APPLIED</option>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="ISSUED">ISSUED</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[#141a16]"
                >
                  <option value="CONTRACT_AGREEMENT">Contract Agreement</option>
                  <option value="INSURANCE_POLICY">Insurance Policy</option>
                  <option value="COMPLETION_CERTIFICATE">Completion Certificate</option>
                  <option value="BILL_COPY">Bill / Measurement Book</option>
                </select>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-semibold cursor-pointer transition">
                  <Upload className="w-4 h-4" /> Upload Document
                  <input type="file" className="hidden" onChange={uploadDocument} />
                </label>
              </div>

              <div className="space-y-2">
                {data.documents.length === 0 ? (
                  <p className="text-xs text-[#71716d]">No documents uploaded yet.</p>
                ) : (
                  data.documents.map((d) => (
                    <div key={d.id} className="p-3 rounded-2xl bg-[#f4f3ef] flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#141a16] truncate">{d.file_name}</div>
                        <div className="text-[#71716d]">{d.doc_type} · {formatDate(d.created_at)}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={d.data_url || `data:text/plain;charset=utf-8,${encodeURIComponent(`Document: ${d.file_name}\nType: ${d.doc_type}`)}`}
                          download={d.file_name}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#e7e6e1] text-[#1a4d3e] font-semibold hover:border-[#1a4d3e] transition"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </a>
                        {confirmDeleteDocId === d.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => deleteDocument(d.id)}
                              className="px-3 py-1.5 rounded-full bg-[#dc2626] hover:bg-[#991b1b] text-white font-bold transition"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDocId(null)}
                              className="px-2.5 py-1.5 rounded-full bg-white border border-[#e7e6e1] text-[#52524e] font-semibold"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDocId(d.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#fee2e2] hover:bg-[#dc2626] text-[#991b1b] hover:text-white font-semibold transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}
      </div>
    </div>
  );
}
