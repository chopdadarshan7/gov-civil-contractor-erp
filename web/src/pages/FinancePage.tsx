import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Download,
  Landmark,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api, downloadExport, formatDate, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

interface FinanceSummary {
  totals: {
    total_contract_value: string;
    total_billed: string;
    total_received: string;
    total_outstanding: string;
    total_project_expenses: string;
    total_tender_expenses: string;
  };
}

interface Bill {
  id: string;
  project_id: string;
  bill_number: string;
  work_order_number: string;
  project_name: string;
  bill_type: string;
  amount: string;
  paid_amount: string;
  status: string;
  generated_date: string;
}

interface Tender {
  id: string;
  tender_number: string;
  title: string;
  emd_amount: string;
  emd_status: string;
  submission_deadline: string;
  status: string;
}

interface ProjectOption {
  id: string;
  work_order_number: string;
  name: string;
  contract_amount: string;
  status: string;
}

interface Expense {
  id: string;
  work_order_number: string;
  project_name: string;
  category: string;
  vendor_name: string | null;
  description: string;
  amount: string;
  expense_date: string;
}

interface AuditItem {
  id: string;
  actor_name: string | null;
  action: string;
  entity_type: string;
  created_at: string;
}

export function FinancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [bills, setBills] = useState<Bill[]>([]);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [audits, setAudits] = useState<AuditItem[]>([]);
  const [tab, setTab] = useState<'overview' | 'bills' | 'expenses'>('overview');

  const [calDate, setCalDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const [showBillModal, setShowBillModal] = useState(false);
  const [billForm, setBillForm] = useState({
    projectId: '',
    billNumber: '',
    billType: 'RA_BILL',
    amount: '',
  });
  const [error, setError] = useState('');

  async function load() {
    const [sum, bls, projs, tnds, exps, aud] = await Promise.all([
      api<FinanceSummary>('/finance/summary'),
      api<Bill[]>('/finance/bills'),
      api<ProjectOption[]>('/projects'),
      api<Tender[]>('/tenders').catch(() => [] as Tender[]),
      api<Expense[]>('/finance/expenses').catch(() => [] as Expense[]),
      api<AuditItem[]>('/reports/audit-logs').catch(() => [] as AuditItem[]),
    ]);
    setSummary(sum);
    setBills(bls);
    setProjects(projs);
    setTenders(tnds);
    setExpenses(exps);
    setAudits(aud);
  }

  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
  }, []);

  async function updateBillStatus(bill: Bill, status: string) {
    const paidAmount = status === 'PAID' ? Number(bill.amount) : Number(bill.paid_amount);
    await api(`/finance/bills/${bill.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, paidAmount }),
    });
    await load();
  }

  async function createBill(e: React.FormEvent) {
    e.preventDefault();
    await api('/finance/bills', {
      method: 'POST',
      body: JSON.stringify({
        projectId: billForm.projectId,
        billNumber: billForm.billNumber,
        billType: billForm.billType,
        amount: Number(billForm.amount),
      }),
    });
    setShowBillModal(false);
    await load();
  }

  const emdMetrics = useMemo(() => {
    const paid = tenders.filter((t) => t.emd_status === 'PAID');
    const refunded = tenders.filter((t) => t.emd_status === 'REFUNDED');
    const underProcess = tenders.filter((t) => t.emd_status === 'REFUND_REQUESTED');
    const forfeited = tenders.filter((t) => t.emd_status === 'FORFEITED');
    const pending = tenders.filter((t) => t.emd_status === 'PENDING');
    const sum = (arr: Tender[]) => arr.reduce((acc, t) => acc + Number(t.emd_amount || 0), 0);

    // Security Deposit / PBG estimated at 5% of active/completed contract value
    const activeContracts = projects.reduce((acc, p) => acc + Number(p.contract_amount || 0), 0);
    const totalPbg = Math.round(activeContracts * 0.05);
    const completedSd = projects
      .filter((p) => p.status === 'COMPLETED' || p.status === 'CLOSED')
      .reduce((acc, p) => acc + Math.round(Number(p.contract_amount || 0) * 0.05), 0);

    return {
      paidCount: paid.length,
      paidAmt: sum(paid),
      refundedCount: refunded.length,
      refundedAmt: sum(refunded),
      processCount: underProcess.length,
      processAmt: sum(underProcess),
      forfeitedCount: forfeited.length,
      forfeitedAmt: sum(forfeited),
      pendingCount: pending.length,
      pendingAmt: sum(pending),
      totalPbg,
      completedSd,
    };
  }, [tenders, projects]);

  const calendarCells = useMemo(() => {
    const y = calDate.getFullYear();
    const m = calDate.getMonth();
    const firstDay = new Date(y, m, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const startDate = new Date(y, m, 1 - startOffset);
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      cells.push({ iso, day: d.getDate(), inMonth: d.getMonth() === m });
    }
    return cells;
  }, [calDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, Array<{ title: string; meta: string; kind: 'TENDER' | 'BILL' }>>();
    const push = (iso: string, item: { title: string; meta: string; kind: 'TENDER' | 'BILL' }) => {
      const list = map.get(iso) || [];
      list.push(item);
      map.set(iso, list);
    };
    tenders.forEach((t) => {
      if (t.submission_deadline) {
        push(t.submission_deadline.slice(0, 10), {
          title: `${t.tender_number} Deadline`,
          meta: `${t.title} · EMD ${formatINR(t.emd_amount)}`,
          kind: 'TENDER',
        });
      }
    });
    bills.forEach((b) => {
      if (b.generated_date) {
        push(b.generated_date.slice(0, 10), {
          title: `${b.bill_number} (${b.status})`,
          meta: `${b.work_order_number} · ${formatINR(b.amount)}`,
          kind: 'BILL',
        });
      }
    });
    return map;
  }, [tenders, bills]);

  if (error) return <div className="p-4 bg-red-50 text-red-700 text-xs rounded-xl">{error}</div>;
  if (!summary) return <div className="p-8 text-center text-neutral-500 text-sm">Loading finance dashboard...</div>;

  const t = summary.totals;
  const selectedEvents = eventsByDate.get(selectedDay) || [];

  return (
    <div className="space-y-4">
      {/* Top Header + Tabs */}
      <div className="rounded-2xl glass-black p-4 sm:p-5 border-b-4 border-b-orange-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">Finance Dashboard &amp; Billing</h2>
          <p className="text-xs text-neutral-300 mt-0.5">
            EMD, Bank Guarantee, Security Deposit, Tender Fees, RA/Final Bills &amp; Activity Calendar
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['overview', 'bills', 'expenses'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3 py-2 rounded-xl text-xs font-extrabold transition ${
                tab === k ? 'bg-orange-500 text-white shadow' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {k === 'overview' ? 'Finance Dashboard' : k === 'bills' ? `Bills (${bills.length})` : `Expenses (${expenses.length})`}
            </button>
          ))}
          <button
            onClick={() => downloadExport('finance', 'xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
          <button
            onClick={() => downloadExport('finance', 'pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            onClick={() => setShowBillModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold shadow"
          >
            <Plus className="w-4 h-4" /> Generate Bill
          </button>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left + Center Main Workspace (9 cols) */}
          <div className="xl:col-span-9 space-y-4">
            {/* Top 5 Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="glass-white rounded-2xl p-4 space-y-1.5">
                <div className="text-xs font-extrabold text-neutral-950">EMD Payment &amp; Refund Summary</div>
                <div className="text-[11px] font-semibold text-orange-600">
                  Paid EMD: {emdMetrics.paidCount} ({formatINR(emdMetrics.paidAmt)})
                </div>
                <div className="text-[11px] font-semibold text-neutral-700">
                  Refund EMD: {emdMetrics.refundedCount} ({formatINR(emdMetrics.refundedAmt)})
                </div>
              </div>

              <div className="glass-white rounded-2xl p-4 space-y-1.5">
                <div className="text-xs font-extrabold text-neutral-950">SD / PBG Payment &amp; Refund</div>
                <div className="text-[11px] font-semibold text-orange-600">
                  Active PBG (5%): {formatINR(emdMetrics.totalPbg)}
                </div>
                <div className="text-[11px] font-semibold text-neutral-700">
                  Released SD: {formatINR(emdMetrics.completedSd)}
                </div>
              </div>

              <div className="glass-white rounded-2xl p-4 space-y-1.5">
                <div className="text-xs font-extrabold text-neutral-950">EMD Under Process</div>
                <div className="text-[11px] font-semibold text-orange-600">
                  Refund Requested: {emdMetrics.processCount} ({formatINR(emdMetrics.processAmt)})
                </div>
                <div className="text-[11px] font-semibold text-neutral-700">
                  Pending Payment: {emdMetrics.pendingCount}
                </div>
              </div>

              <div className="glass-white rounded-2xl p-4 space-y-1.5">
                <div className="text-xs font-extrabold text-neutral-950">EMD &amp; SD Forfeited</div>
                <div className="text-[11px] font-semibold text-orange-600">
                  Forfeited EMD: {emdMetrics.forfeitedCount} ({formatINR(emdMetrics.forfeitedAmt)})
                </div>
                <div className="text-[11px] font-semibold text-neutral-700">Forfeited SD: 0 (₹0)</div>
              </div>

              <div className="glass-white rounded-2xl p-4 space-y-1.5">
                <div className="text-xs font-extrabold text-neutral-950">Bills &amp; Outstanding</div>
                <div className="text-[11px] font-semibold text-orange-600">
                  Received: {formatINR(t.total_received)}
                </div>
                <div className="text-[11px] font-semibold text-neutral-700">
                  Outstanding: {formatINR(t.total_outstanding)}
                </div>
              </div>
            </div>

            {/* Middle 4 Instrument Cards: BG, Security Deposit, Fees, Others */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  title: 'Bank Guarantee',
                  icon: Landmark,
                  line1: `Active BG: ${formatINR(emdMetrics.totalPbg)}`,
                  line2: `Billed: ${formatINR(t.total_billed)}`,
                },
                {
                  title: 'Security Deposit',
                  icon: ShieldCheck,
                  line1: `Retention (5%): ${formatINR(emdMetrics.totalPbg)}`,
                  line2: `Released SD: ${formatINR(emdMetrics.completedSd)}`,
                },
                {
                  title: 'Tender Fees',
                  icon: Receipt,
                  line1: `Tender Fees: ${formatINR(t.total_tender_expenses)}`,
                  line2: `Site Exp: ${formatINR(t.total_project_expenses)}`,
                },
                {
                  title: 'Others & Claims',
                  icon: RefreshCw,
                  line1: `Pending Bills: ${bills.filter((b) => b.status !== 'PAID').length}`,
                  line2: `Contract Val: ${formatINR(t.total_contract_value)}`,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.title} className="glass-white rounded-2xl p-4 space-y-2.5">
                    <div className="w-11 h-11 rounded-xl bg-neutral-950 text-orange-500 flex items-center justify-center shadow">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="text-base font-extrabold text-neutral-950">{card.title}</div>
                    <div className="text-xs font-semibold text-orange-600">{card.line1}</div>
                    <div className="text-xs font-medium text-neutral-600">{card.line2}</div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Row: EMD Card + Interactive Calendar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              <div className="lg:col-span-4 glass-white rounded-2xl p-5 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow">
                    <Banknote className="w-6 h-6" />
                  </div>
                  <div className="text-lg font-extrabold text-neutral-950">EMD Overview</div>
                  <div className="space-y-1 text-xs">
                    <div className="font-semibold text-orange-600">
                      Pending / In-Process: {formatINR(emdMetrics.pendingAmt + emdMetrics.processAmt)}
                    </div>
                    <div className="font-medium text-neutral-700">
                      Paid EMD Active: {formatINR(emdMetrics.paidAmt)}
                    </div>
                    <div className="font-medium text-neutral-500">
                      Refunded Total: {formatINR(emdMetrics.refundedAmt)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setTab('bills')}
                  className="mt-4 w-full py-2.5 rounded-xl bg-neutral-950 hover:bg-orange-500 text-white text-xs font-extrabold transition"
                >
                  Manage Bills &amp; Receipts →
                </button>
              </div>

              {/* Interactive Calendar */}
              <div className="lg:col-span-8 glass-white rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <button
                    type="button"
                    onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}
                    className="p-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-800 hover:border-orange-500"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-sm font-extrabold text-neutral-950">
                    {calDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}
                    className="p-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-800 hover:border-orange-500"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-neutral-500 mb-2">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {calendarCells.map((c) => {
                    const isSelected = c.iso === selectedDay;
                    const dayEvents = eventsByDate.get(c.iso);
                    const isWeekend = [0, 6].includes(new Date(c.iso).getDay());
                    return (
                      <button
                        key={c.iso}
                        type="button"
                        onClick={() => setSelectedDay(c.iso)}
                        className={`py-2 rounded-xl flex flex-col items-center justify-center transition ${
                          isSelected
                            ? 'bg-orange-500 text-white font-extrabold shadow'
                            : c.inMonth
                            ? isWeekend
                              ? 'text-orange-600 font-semibold hover:bg-orange-50'
                              : 'text-neutral-900 font-semibold hover:bg-orange-50'
                            : 'text-neutral-300'
                        }`}
                      >
                        <span>{c.day}</span>
                        {dayEvents && dayEvents.length > 0 && (
                          <span
                            className={`mt-0.5 w-4 h-0.5 rounded-full ${
                              isSelected ? 'bg-white' : 'bg-orange-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel: Today's Activity */}
          <div className="xl:col-span-3 glass-white rounded-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 bg-neutral-950 text-white border-b-2 border-orange-500 flex items-center justify-between">
              <span className="text-sm font-extrabold">Today&apos;s Activity</span>
              <span className="text-[11px] text-orange-400 font-bold">{formatDate(selectedDay)}</span>
            </div>
            <div className="p-4 space-y-3 max-h-[540px] overflow-y-auto">
              {selectedEvents.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600">
                    Scheduled on {formatDate(selectedDay)}
                  </div>
                  {selectedEvents.map((ev, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-orange-50 border border-orange-200 text-xs">
                      <div className="font-bold text-neutral-950">{ev.title}</div>
                      <div className="text-[11px] text-neutral-600 mt-0.5">{ev.meta}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
                  Recent Financial &amp; System Activity
                </div>
                {audits.slice(0, 8).map((a) => (
                  <div key={a.id} className="p-2.5 rounded-xl bg-white/70 border border-neutral-200 text-xs">
                    <div className="font-bold text-neutral-950">{a.action.replace(/_/g, ' ')}</div>
                    <div className="text-[11px] text-neutral-600 mt-0.5">
                      {a.actor_name || 'System'} · {a.entity_type}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'bills' && (
        <div className="glass-white rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-950 text-white uppercase">
              <tr>
                <th className="px-4 py-3">Bill No</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Bill Amount</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {bills.map((b) => (
                <tr key={b.id} className="hover:bg-orange-50/40">
                  <td className="px-4 py-3 font-bold text-neutral-950">
                    {b.bill_number}
                    <div className="text-[11px] font-normal text-neutral-400">{formatDate(b.generated_date)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-neutral-800">{b.work_order_number}</div>
                    <div className="text-[11px] text-neutral-500 max-w-[220px] truncate">{b.project_name}</div>
                  </td>
                  <td className="px-4 py-3">{b.bill_type.replace('_', ' ')}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(b.amount)}</td>
                  <td className="px-4 py-3 text-emerald-700 font-semibold">{formatINR(b.paid_amount)}</td>
                  <td className="px-4 py-3"><StatusBadge value={b.status} /></td>
                  <td className="px-4 py-3">
                    <select
                      value={b.status}
                      onChange={(e) => updateBillStatus(b, e.target.value)}
                      className="px-2 py-1 text-xs border border-neutral-200 rounded bg-white"
                    >
                      <option value="GENERATED">GENERATED</option>
                      <option value="SUBMITTED">SUBMITTED</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="PAID">PAID</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="glass-white rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-950 text-white uppercase">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Vendor / Description</th>
                <th className="px-4 py-3">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {expenses.map((ex) => (
                <tr key={ex.id} className="hover:bg-orange-50/40">
                  <td className="px-4 py-3 text-neutral-500">{formatDate(ex.expense_date)}</td>
                  <td className="px-4 py-3 font-bold text-neutral-950">{ex.work_order_number}</td>
                  <td className="px-4 py-3 font-semibold text-orange-600">{ex.category}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-neutral-900">{ex.description}</div>
                    <div className="text-[11px] text-neutral-500">{ex.vendor_name || 'Direct'}</div>
                  </td>
                  <td className="px-4 py-3 font-bold text-neutral-950">{formatINR(ex.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showBillModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={createBill} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-2xl">
            <h3 className="text-base font-extrabold text-neutral-950">Generate RA / Final Bill</h3>
            <select
              required
              value={billForm.projectId}
              onChange={(e) => setBillForm({ ...billForm, projectId: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
            >
              <option value="">Select Project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.work_order_number} · {p.name}</option>
              ))}
            </select>
            <input
              placeholder="Bill Number (e.g. WO-2026-001-RA-03)"
              required
              value={billForm.billNumber}
              onChange={(e) => setBillForm({ ...billForm, billNumber: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={billForm.billType}
                onChange={(e) => setBillForm({ ...billForm, billType: e.target.value })}
                className="px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
              >
                <option value="RA_BILL">RA Bill</option>
                <option value="FINAL_BILL">Final Bill</option>
              </select>
              <input
                type="number"
                placeholder="Amount (INR)"
                required
                value={billForm.amount}
                onChange={(e) => setBillForm({ ...billForm, amount: e.target.value })}
                className="px-3 py-2 text-xs border border-neutral-300 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowBillModal(false)} className="px-4 py-2 text-xs font-semibold text-neutral-600">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-extrabold bg-orange-500 text-white rounded-xl">
                Create Bill
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
