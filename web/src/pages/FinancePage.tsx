import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  Landmark,
  LayoutGrid,
  List,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api, downloadExport, formatDate, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';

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
  const { user } = useAuth();
  const canUpdatePayments = Boolean(user && ['ACCOUNTANT', 'SUPER_ADMIN'].includes(user.role));
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [bills, setBills] = useState<Bill[]>([]);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [audits, setAudits] = useState<AuditItem[]>([]);
  const [tab, setTab] = useState<'overview' | 'bills' | 'expenses'>('overview');
  const [overviewView, setOverviewView] = useState<'cards' | 'matrix' | 'charts'>('cards');

  const [calDate, setCalDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const [showBillModal, setShowBillModal] = useState(false);
  const [paymentBill, setPaymentBill] = useState<Bill | null>(null);
  const [paymentInput, setPaymentInput] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('PAID');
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

  async function submitReceivedPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentBill) return;
    await api(`/finance/bills/${paymentBill.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        paidAmount: Number(paymentInput || 0),
        status: paymentStatus,
      }),
    });
    setPaymentBill(null);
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
    <div className={tab === 'overview' ? 'space-y-4 pb-4' : 'lg:h-full flex flex-col gap-3'}>
      {/* Top Action Bar */}
      <div className="shrink-0 scandi-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['overview', 'bills', 'expenses'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition ${
                tab === k ? 'bg-[#141a16] text-white' : 'bg-[#f4f3ef] text-[#52524e] hover:text-[#141a16]'
              }`}
            >
              {k === 'overview' ? 'Finance Overview' : k === 'bills' ? `Bills (${bills.length})` : `Expenses (${expenses.length})`}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === 'overview' && (
            <div className="flex items-center gap-1 bg-[#f4f3ef] p-1 rounded-full border border-[#e7e6e1]">
              {(
                [
                  { id: 'cards', label: 'Cards', icon: LayoutGrid },
                  { id: 'matrix', label: 'Brief List', icon: List },
                  { id: 'charts', label: 'Charts', icon: BarChart3 },
                ] as const
              ).map((v) => {
                const VIcon = v.icon;
                const active = overviewView === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setOverviewView(v.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                      active
                        ? 'bg-[#1a4d3e] text-white shadow-sm'
                        : 'text-[#52524e] hover:text-[#141a16]'
                    }`}
                  >
                    <VIcon className="w-3.5 h-3.5" />
                    {v.label}
                  </button>
                );
              })}
            </div>
          )}
          <button
            onClick={() => downloadExport('finance', 'xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-semibold text-[#141a16]"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            onClick={() => downloadExport('finance', 'pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-semibold text-[#141a16]"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          {canUpdatePayments && (
            <button
              onClick={() => setShowBillModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" /> Generate Bill
            </button>
          )}
        </div>
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left + Center Main Workspace (9 cols) */}
          <div className="xl:col-span-9 space-y-4">
            {overviewView === 'cards' && (
              <>
                {/* Row 1: 5 Rich Colored KPI Cards with Staggered Entrance & Hover Lift */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                  {/* 1. EMD Paid (Deep Forest Green) */}
                  <div
                    style={{ animationDelay: '0ms' }}
                    className="animate-rise-in group rounded-3xl p-4 bg-gradient-to-br from-[#1a4d3e] to-[#0f3329] text-white border border-[#1a4d3e] shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-bold text-[#bbf7d0]">EMD Paid</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-white text-xs font-bold">
                        {emdMetrics.paidCount} Active
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold tracking-tight text-white">
                      {formatINR(emdMetrics.paidAmt)}
                    </div>
                    <div className="text-xs font-medium text-white/75 pt-1.5 border-t border-white/15">
                      Refunded: <span className="font-bold text-[#bbf7d0]">{emdMetrics.refundedCount}</span> ({formatINR(emdMetrics.refundedAmt)})
                    </div>
                  </div>

                  {/* 2. SD / PBG Summary (Charcoal Black) */}
                  <div
                    style={{ animationDelay: '60ms' }}
                    className="animate-rise-in group rounded-3xl p-4 bg-gradient-to-br from-[#141a16] to-[#262f29] text-white border border-[#141a16] shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-bold text-white/85">SD / PBG (5%)</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#bbf7d0]/20 text-[#bbf7d0] text-xs font-bold">
                        Active
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold tracking-tight text-white">
                      {formatINR(emdMetrics.totalPbg)}
                    </div>
                    <div className="text-xs font-medium text-white/70 pt-1.5 border-t border-white/10">
                      Released SD: <span className="font-bold text-white">{formatINR(emdMetrics.completedSd)}</span>
                    </div>
                  </div>

                  {/* 3. EMD Under Process (Vibrant Orange) */}
                  <div
                    style={{ animationDelay: '120ms' }}
                    className="animate-rise-in group rounded-3xl p-4 bg-gradient-to-br from-[#ea580c] to-[#d97706] text-white border border-[#ea580c] shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-bold text-[#ffedd5]">EMD Refund Req</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-xs font-bold">
                        {emdMetrics.processCount} Cases
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold tracking-tight text-white">
                      {formatINR(emdMetrics.processAmt)}
                    </div>
                    <div className="text-xs font-medium text-[#ffedd5] pt-1.5 border-t border-white/20">
                      Pending Deposit: <span className="font-bold text-white">{emdMetrics.pendingCount}</span>
                    </div>
                  </div>

                  {/* 4. EMD & SD Forfeited (Crimson Rose) */}
                  <div
                    style={{ animationDelay: '180ms' }}
                    className="animate-rise-in group rounded-3xl p-4 bg-gradient-to-br from-[#dc2626] to-[#991b1b] text-white border border-[#dc2626] shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-bold text-[#fee2e2]">Forfeited</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-xs font-bold">
                        {emdMetrics.forfeitedCount} EMD
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold tracking-tight text-white">
                      {formatINR(emdMetrics.forfeitedAmt)}
                    </div>
                    <div className="text-xs font-medium text-[#fee2e2] pt-1.5 border-t border-white/20">
                      Forfeited SD: <span className="font-bold text-white">0 (₹0)</span>
                    </div>
                  </div>

                  {/* 5. Bills Received (Crisp White + Emerald Accent) */}
                  <div
                    style={{ animationDelay: '240ms' }}
                    className="animate-rise-in group rounded-3xl p-4 bg-white border-2 border-[#1a4d3e] shadow-md hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-bold text-[#1a4d3e]">Bills Received</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-xs font-bold">
                        Paid
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold tracking-tight text-[#141a16]">
                      {formatINR(t.total_received)}
                    </div>
                    <div className="text-xs font-medium text-[#71716d] pt-1.5 border-t border-[#e8f5ee]">
                      Due: <span className="font-bold text-[#d97706]">{formatINR(t.total_outstanding)}</span>
                    </div>
                  </div>
                </div>

                {/* Row 2: 4 Interactive Instrument Cards with Rotating Hover Icons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {[
                    {
                      title: 'Bank Guarantee',
                      icon: Landmark,
                      metric: formatINR(emdMetrics.totalPbg),
                      metricLabel: 'Active BG',
                      sub: `Billed: ${formatINR(t.total_billed)}`,
                    },
                    {
                      title: 'Security Deposit',
                      icon: ShieldCheck,
                      metric: formatINR(emdMetrics.totalPbg),
                      metricLabel: '5% Retention',
                      sub: `Released SD: ${formatINR(emdMetrics.completedSd)}`,
                    },
                    {
                      title: 'Tender Fees & Site Exp',
                      icon: Receipt,
                      metric: formatINR(t.total_tender_expenses),
                      metricLabel: 'Tender Fees',
                      sub: `Site Exp: ${formatINR(t.total_project_expenses)}`,
                    },
                    {
                      title: 'Claims & Pending Bills',
                      icon: RefreshCw,
                      metric: `${bills.filter((b) => b.status !== 'PAID').length} Bills`,
                      metricLabel: 'Awaiting Payment',
                      sub: `Portfolio: ${formatINR(t.total_contract_value)}`,
                    },
                  ].map((card, idx) => {
                    const Icon = card.icon;
                    return (
                      <div
                        key={card.title}
                        style={{ animationDelay: `${260 + idx * 55}ms` }}
                        className="animate-rise-in group rounded-3xl border border-[#fed7aa] bg-gradient-to-br from-white to-[#fff7ed] p-4 shadow-[0_2px_10px_rgba(20,26,22,0.04)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-9 h-9 rounded-full bg-[#ea580c] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:rotate-12 group-hover:scale-110 transition-transform duration-300">
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#52524e]">
                            {card.metricLabel}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#52524e]">{card.title}</div>
                          <div className="text-2xl font-extrabold text-[#141a16] tracking-tight mt-0.5">
                            {card.metric}
                          </div>
                        </div>
                        <div className="text-xs font-semibold text-[#52524e] pt-2 border-t border-black/5">
                          {card.sub}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {overviewView === 'matrix' && (
              <div className="animate-rise-in scandi-card overflow-hidden">
                <div className="px-5 py-3.5 bg-gradient-to-r from-[#141a16] to-[#1a4d3e] text-white flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold">Brief Financial Matrix</div>
                    <div className="text-[11px] text-[#bbf7d0]">All instruments, deposits &amp; billing status at a glance</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('bills')}
                    className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition"
                  >
                    Open Bills →
                  </button>
                </div>
                <div className="divide-y divide-[#f0efe9]">
                  {[
                    { name: 'Bills Received', badge: 'Collected', dot: 'bg-[#1a4d3e]', val: formatINR(t.total_received), pct: Math.min(100, Math.round((Number(t.total_received) / Math.max(1, Number(t.total_billed))) * 100)), bar: 'bg-[#1a4d3e]' },
                    { name: 'Bills Outstanding', badge: `${bills.filter((b) => b.status !== 'PAID').length} Pending`, dot: 'bg-[#d97706]', val: formatINR(t.total_outstanding), pct: Math.min(100, Math.round((Number(t.total_outstanding) / Math.max(1, Number(t.total_billed))) * 100)), bar: 'bg-[#d97706]' },
                    { name: 'Active Paid EMD', badge: `${emdMetrics.paidCount} Tenders`, dot: 'bg-[#1a4d3e]', val: formatINR(emdMetrics.paidAmt), pct: 68, bar: 'bg-[#1a4d3e]' },
                    { name: 'EMD Refund Requested', badge: `${emdMetrics.processCount} Pending`, dot: 'bg-[#ea580c]', val: formatINR(emdMetrics.processAmt), pct: 42, bar: 'bg-[#ea580c]' },
                    { name: 'EMD Refunded', badge: `${emdMetrics.refundedCount} Completed`, dot: 'bg-[#141a16]', val: formatINR(emdMetrics.refundedAmt), pct: 25, bar: 'bg-[#141a16]' },
                    { name: 'Bank Guarantee / PBG (5%)', badge: 'Active', dot: 'bg-[#1a4d3e]', val: formatINR(emdMetrics.totalPbg), pct: 55, bar: 'bg-[#1a4d3e]' },
                    { name: 'Site Expenses', badge: `${expenses.length} Entries`, dot: 'bg-[#d97706]', val: formatINR(t.total_project_expenses), pct: Math.min(100, Math.round((Number(t.total_project_expenses) / Math.max(1, Number(t.total_contract_value))) * 100)), bar: 'bg-[#d97706]' },
                    { name: 'Tender Fees', badge: 'Bids Cost', dot: 'bg-[#141a16]', val: formatINR(t.total_tender_expenses), pct: 15, bar: 'bg-[#141a16]' },
                    { name: 'Forfeited EMD', badge: `${emdMetrics.forfeitedCount} Cases`, dot: 'bg-[#dc2626]', val: formatINR(emdMetrics.forfeitedAmt), pct: emdMetrics.forfeitedAmt > 0 ? 20 : 0, bar: 'bg-[#dc2626]' },
                  ].map((row, idx) => (
                    <div
                      key={row.name}
                      style={{ animationDelay: `${idx * 35}ms` }}
                      className="animate-rise-in px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 hover:bg-[#faf9f6] transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${row.dot}`} />
                        <span className="text-xs font-bold text-[#141a16]">{row.name}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#f4f3ef] text-[#52524e] text-[10px] font-semibold shrink-0">
                          {row.badge}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 w-full sm:flex-1 sm:max-w-xs">
                        <div className="flex-1 h-2 rounded-full bg-[#eae9e4] overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-700 ${row.bar}`} style={{ width: `${row.pct}%` }} />
                        </div>
                        <span className="text-xs font-extrabold text-[#141a16] w-28 text-right">{row.val}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {overviewView === 'charts' && (() => {
              const maxFlow = Math.max(
                1,
                Number(t.total_contract_value),
                Number(t.total_billed),
                Number(t.total_received),
                Number(t.total_outstanding),
                Number(t.total_project_expenses)
              );
              const flowBars = [
                { label: 'Total Contract Value', val: Number(t.total_contract_value), color: 'bg-[#141a16]' },
                { label: 'Total Billed', val: Number(t.total_billed), color: 'bg-[#1a4d3e]' },
                { label: 'Bills Received', val: Number(t.total_received), color: 'bg-[#059669]' },
                { label: 'Outstanding Due', val: Number(t.total_outstanding), color: 'bg-[#ea580c]' },
                { label: 'Site & Tender Expenses', val: Number(t.total_project_expenses) + Number(t.total_tender_expenses), color: 'bg-[#d97706]' },
              ];
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-rise-in">
                  <div className="scandi-card p-5 space-y-3.5">
                    <div>
                      <div className="text-sm font-bold text-[#141a16]">Portfolio Cashflow Breakdown</div>
                      <div className="text-[11px] text-[#71716d]">Contract value vs billed, received &amp; expenses</div>
                    </div>
                    <div className="space-y-3">
                      {flowBars.map((fb) => {
                        const pct = Math.max(4, Math.round((fb.val / maxFlow) * 100));
                        return (
                          <div key={fb.label} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-semibold text-[#52524e]">{fb.label}</span>
                              <span className="font-extrabold text-[#141a16]">{formatINR(fb.val)}</span>
                            </div>
                            <div className="h-2.5 rounded-full bg-[#eae9e4] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ease-out ${fb.color}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="scandi-card p-5 space-y-3.5 bg-gradient-to-br from-white to-[#fff7ed]/60">
                    <div>
                      <div className="text-sm font-bold text-[#141a16]">EMD &amp; Security Deposit Visual</div>
                      <div className="text-[11px] text-[#71716d]">Live capital locked across tenders &amp; PBG</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { label: 'Paid EMD', val: formatINR(emdMetrics.paidAmt), cls: 'bg-[#1a4d3e] text-white' },
                        { label: 'Refund Pending', val: formatINR(emdMetrics.processAmt + emdMetrics.pendingAmt), cls: 'bg-[#ea580c] text-white' },
                        { label: 'Active BG / PBG', val: formatINR(emdMetrics.totalPbg), cls: 'bg-[#141a16] text-white' },
                        { label: 'Refunded EMD', val: formatINR(emdMetrics.refundedAmt), cls: 'bg-[#e8f5ee] text-[#1a4d3e] border border-[#bbf7d0]' },
                      ].map((box) => (
                        <div key={box.label} className={`p-3.5 rounded-2xl shadow-sm hover:scale-[1.02] transition-transform ${box.cls}`}>
                          <div className="text-[10px] font-bold uppercase opacity-80">{box.label}</div>
                          <div className="text-base font-extrabold mt-1">{box.val}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Row 3: Rich EMD Overview Card + Interactive Calendar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              {(() => {
                const totalEmdPool = Math.max(
                  1,
                  emdMetrics.paidAmt + emdMetrics.pendingAmt + emdMetrics.processAmt + emdMetrics.refundedAmt
                );
                const paidPct = Math.round((emdMetrics.paidAmt / totalEmdPool) * 100);
                const pendingPct = Math.round(((emdMetrics.pendingAmt + emdMetrics.processAmt) / totalEmdPool) * 100);
                const refundPct = Math.max(0, 100 - paidPct - pendingPct);

                return (
                  <div className="lg:col-span-4 scandi-card p-5 flex flex-col justify-between bg-gradient-to-b from-white to-[#f9f8f5]">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-2xl bg-[#1a4d3e] text-white flex items-center justify-center shadow-sm">
                            <Banknote className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#141a16]">EMD Overview</div>
                            <div className="text-[11px] text-[#71716d]">Deposit &amp; refund split</div>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#fef3c7] text-[#b45309] text-[10px] font-bold">
                          {emdMetrics.processCount + emdMetrics.pendingCount} Pending
                        </span>
                      </div>

                      {/* Visual Stacked EMD Bar */}
                      <div className="space-y-1.5">
                        <div className="h-2.5 w-full rounded-full bg-[#eae9e4] overflow-hidden flex">
                          <div className="bg-[#1a4d3e] h-full" style={{ width: `${paidPct}%` }} />
                          <div className="bg-[#d97706] h-full" style={{ width: `${pendingPct}%` }} />
                          <div className="bg-[#bbf7d0] h-full" style={{ width: `${refundPct}%` }} />
                        </div>
                        <div className="flex justify-between text-[10px] font-semibold text-[#71716d]">
                          <span>{paidPct}% Active</span>
                          <span>{pendingPct}% Pending</span>
                          <span>{refundPct}% Refunded</span>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs pt-1">
                        <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#fff7ed] border border-[#fed7aa]">
                          <span className="flex items-center gap-2 font-semibold text-[#92400e]">
                            <span className="w-2 h-2 rounded-full bg-[#d97706]" />
                            Pending / In-Process
                          </span>
                          <span className="font-extrabold text-[#d97706]">
                            {formatINR(emdMetrics.pendingAmt + emdMetrics.processAmt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#e8f5ee]/70 border border-[#bbf7d0]">
                          <span className="flex items-center gap-2 font-semibold text-[#141a16]">
                            <span className="w-2 h-2 rounded-full bg-[#1a4d3e]" />
                            Paid EMD Active
                          </span>
                          <span className="font-extrabold text-[#1a4d3e]">
                            {formatINR(emdMetrics.paidAmt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#f4f3ef]">
                          <span className="flex items-center gap-2 font-medium text-[#52524e]">
                            <span className="w-2 h-2 rounded-full bg-[#9c9b96]" />
                            Refunded Total
                          </span>
                          <span className="font-bold text-[#141a16]">
                            {formatINR(emdMetrics.refundedAmt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => setTab('bills')}
                      className="mt-4 w-full py-2.5 rounded-full bg-[#141a16] hover:bg-[#1a4d3e] text-white text-xs font-bold transition shadow-sm"
                    >
                      Manage Bills &amp; Receipts →
                    </button>
                  </div>
                );
              })()}

              {/* Interactive Calendar */}
              <div className="lg:col-span-8 scandi-card p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4">
                  <button
                    type="button"
                    onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}
                    className="w-8 h-8 rounded-full bg-[#f4f3ef] text-[#141a16] hover:bg-[#141a16] hover:text-white flex items-center justify-center transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-sm font-extrabold text-[#141a16] tracking-tight">
                    {calDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}
                    className="w-8 h-8 rounded-full bg-[#f4f3ef] text-[#141a16] hover:bg-[#141a16] hover:text-white flex items-center justify-center transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#71716d] mb-2">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
                  {calendarCells.map((c) => {
                    const isSelected = c.iso === selectedDay;
                    const dayEvents = eventsByDate.get(c.iso);
                    const isWeekend = [0, 6].includes(new Date(c.iso).getDay());
                    return (
                      <button
                        key={c.iso}
                        type="button"
                        onClick={() => setSelectedDay(c.iso)}
                        className={`py-2 rounded-2xl flex flex-col items-center justify-center transition ${
                          isSelected
                            ? 'bg-[#1a4d3e] text-white font-bold shadow-sm'
                            : c.inMonth
                            ? isWeekend
                              ? 'text-[#c2410c] font-semibold hover:bg-[#fff7ed]'
                              : 'text-[#141a16] font-semibold hover:bg-[#f4f3ef]'
                            : 'text-[#c4c3bd]'
                        }`}
                      >
                        <span>{c.day}</span>
                        {dayEvents && dayEvents.length > 0 && (
                          <span
                            className={`mt-1 w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-[#fde68a]' : 'bg-[#d97706]'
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
          <div className="xl:col-span-3 scandi-card overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#141a16] to-[#1a4d3e] text-white flex items-center justify-between">
              <span className="text-sm font-bold">Today&apos;s Activity</span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[#bbf7d0] text-[10px] font-bold">
                {formatDate(selectedDay)}
              </span>
            </div>
            <div className="p-4 space-y-3 max-h-[560px] overflow-y-auto">
              {selectedEvents.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#1a4d3e]">
                    Scheduled on {formatDate(selectedDay)}
                  </div>
                  {selectedEvents.map((ev, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-2xl bg-[#e8f5ee]/80 border border-[#bbf7d0] border-l-4 border-l-[#1a4d3e] text-xs"
                    >
                      <div className="font-bold text-[#141a16]">{ev.title}</div>
                      <div className="text-[11px] text-[#52524e] mt-0.5">{ev.meta}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#71716d]">
                  Recent Activity
                </div>
                {audits.slice(0, 8).map((a) => {
                  const isFinance = ['BILL', 'PAYMENT', 'EXPENSE'].some((k) => a.action.includes(k));
                  const isTender = a.action.includes('TENDER');
                  const accent = isFinance
                    ? 'border-l-[#1a4d3e] bg-[#f9f8f5]'
                    : isTender
                    ? 'border-l-[#d97706] bg-[#fff7ed]/60'
                    : 'border-l-[#d6d4cc] bg-[#f4f3ef]/80';
                  return (
                    <div
                      key={a.id}
                      className={`p-2.5 rounded-2xl border border-[#efeee9] border-l-4 text-xs ${accent}`}
                    >
                      <div className="font-bold text-[#141a16]">{a.action.replace(/_/g, ' ')}</div>
                      <div className="text-[11px] text-[#71716d] mt-0.5">
                        {a.actor_name || 'System'} · {a.entity_type}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'bills' && (
        <>
          <div className="md:hidden space-y-2.5 pb-2">
            {bills.map((b) => (
              <div key={b.id} className="scandi-card p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#141a16]">{b.bill_number}</div>
                    <div className="text-[11px] text-[#71716d]">
                      {b.bill_type.replace('_', ' ')} · {formatDate(b.generated_date)}
                    </div>
                  </div>
                  <StatusBadge value={b.status} />
                </div>
                <div>
                  <div className="font-semibold text-[#141a16]">{b.work_order_number}</div>
                  <div className="text-[11px] text-[#71716d]">{b.project_name}</div>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-2xl bg-[#f4f3ef]">
                  <div>
                    <div className="text-[10px] text-[#71716d]">Bill Amount</div>
                    <div className="font-bold text-[#141a16]">{formatINR(b.amount)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#71716d]">Paid</div>
                    <div className="font-bold text-[#1a4d3e]">{formatINR(b.paid_amount)}</div>
                  </div>
                </div>
                {canUpdatePayments && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {b.status === 'PAID' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentBill(b);
                          setPaymentInput(b.paid_amount === '0' ? b.amount : b.paid_amount);
                          setPaymentStatus('PAID');
                        }}
                        className="flex-1 px-3 py-1.5 rounded-full bg-[#e8f5ee] hover:bg-[#1a4d3e] text-[#1a4d3e] hover:text-white border border-[#bbf7d0] text-[11px] font-bold transition"
                      >
                        Receive Payment
                      </button>
                    )}
                    <select
                      value={b.status}
                      onChange={(e) => updateBillStatus(b, e.target.value)}
                      className="px-3 py-1.5 text-xs border border-[#e7e6e1] rounded-full bg-white"
                    >
                      <option value="GENERATED">GENERATED</option>
                      <option value="SUBMITTED">SUBMITTED</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="PAID">PAID</option>
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden md:block flex-1 min-h-0 scandi-card overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Bill No</th>
                <th className="px-4 py-3.5 font-semibold">Project</th>
                <th className="px-4 py-3.5 font-semibold">Type</th>
                <th className="px-4 py-3.5 font-semibold">Bill Amount</th>
                <th className="px-4 py-3.5 font-semibold">Paid</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                {canUpdatePayments && <th className="px-4 py-3.5 font-semibold">Update Payment</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f3ef]">
              {bills.map((b) => (
                <tr key={b.id} className="hover:bg-[#faf9f6]">
                  <td className="px-4 py-3 font-bold text-[#141a16]">
                    {b.bill_number}
                    <div className="text-[11px] font-normal text-[#71716d]">{formatDate(b.generated_date)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#141a16]">{b.work_order_number}</div>
                    <div className="text-[11px] text-[#71716d] max-w-[220px] truncate">{b.project_name}</div>
                  </td>
                  <td className="px-4 py-3">{b.bill_type.replace('_', ' ')}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(b.amount)}</td>
                  <td className="px-4 py-3 text-[#1a4d3e] font-semibold">{formatINR(b.paid_amount)}</td>
                  <td className="px-4 py-3"><StatusBadge value={b.status} /></td>
                  {canUpdatePayments && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {b.status === 'PAID' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentBill(b);
                              setPaymentInput(b.paid_amount === '0' ? b.amount : b.paid_amount);
                              setPaymentStatus('PAID');
                            }}
                            className="px-2.5 py-1 rounded-full bg-[#e8f5ee] hover:bg-[#1a4d3e] text-[#1a4d3e] hover:text-white border border-[#bbf7d0] text-[11px] font-bold transition"
                          >
                            Receive Payment
                          </button>
                        )}
                        <select
                          value={b.status}
                          onChange={(e) => updateBillStatus(b, e.target.value)}
                          className="px-2.5 py-1 text-xs border border-[#e7e6e1] rounded-full bg-white"
                        >
                          <option value="GENERATED">GENERATED</option>
                          <option value="SUBMITTED">SUBMITTED</option>
                          <option value="APPROVED">APPROVED</option>
                          <option value="PAID">PAID</option>
                        </select>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      {tab === 'expenses' && (
        <>
          <div className="md:hidden space-y-2.5 pb-2">
            {expenses.map((ex) => (
              <div key={ex.id} className="scandi-card p-4 space-y-1.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#141a16]">{ex.work_order_number}</div>
                    <div className="text-[11px] text-[#1a4d3e] font-semibold">
                      {ex.category} · {formatDate(ex.expense_date)}
                    </div>
                  </div>
                  <div className="font-extrabold text-[#141a16]">{formatINR(ex.amount)}</div>
                </div>
                <div className="font-semibold text-[#141a16]">{ex.description}</div>
                <div className="text-[11px] text-[#71716d]">{ex.vendor_name || 'Direct'}</div>
              </div>
            ))}
          </div>

          <div className="hidden md:block flex-1 min-h-0 scandi-card overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Date</th>
                  <th className="px-4 py-3.5 font-semibold">Project</th>
                  <th className="px-4 py-3.5 font-semibold">Category</th>
                  <th className="px-4 py-3.5 font-semibold">Vendor / Description</th>
                  <th className="px-4 py-3.5 font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f4f3ef]">
                {expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3 text-[#71716d]">{formatDate(ex.expense_date)}</td>
                    <td className="px-4 py-3 font-bold text-[#141a16]">{ex.work_order_number}</td>
                    <td className="px-4 py-3 font-semibold text-[#1a4d3e]">{ex.category}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#141a16]">{ex.description}</div>
                      <div className="text-[11px] text-[#71716d]">{ex.vendor_name || 'Direct'}</div>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#141a16]">{formatINR(ex.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {paymentBill && (
        <Modal
          title={`Update Received Payment · ${paymentBill.bill_number}`}
          subtitle={`${paymentBill.work_order_number} · Bill Total ${formatINR(paymentBill.amount)}`}
          onClose={() => setPaymentBill(null)}
          maxWidthClass="max-w-md"
        >
          <form onSubmit={submitReceivedPayment} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Received Amount (INR)</label>
              <input
                type="number"
                required
                min={0}
                value={paymentInput}
                onChange={(e) => setPaymentInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Bill Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              >
                <option value="APPROVED">PARTIAL / APPROVED</option>
                <option value="PAID">FULLY PAID</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#efeee9]">
              <button
                type="button"
                onClick={() => setPaymentBill(null)}
                className="px-4 py-2 text-xs font-bold text-[#71716d] hover:bg-[#f4f3ef] rounded-full transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#1a4d3e] hover:bg-[#141a16] text-white rounded-full transition"
              >
                Save Received Payment
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showBillModal && (
        <Modal
          title="Generate RA / Final Bill"
          subtitle="Create a client bill linked to a project work order"
          onClose={() => setShowBillModal(false)}
          maxWidthClass="max-w-md"
        >
          <form onSubmit={createBill} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Project / Work Order</label>
              <select
                required
                value={billForm.projectId}
                onChange={(e) => setBillForm({ ...billForm, projectId: e.target.value })}
                className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition truncate"
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.work_order_number} · {p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Bill Number</label>
              <input
                placeholder="e.g. WO-2026-001-RA-03"
                required
                value={billForm.billNumber}
                onChange={(e) => setBillForm({ ...billForm, billNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] placeholder-[#9c9b96] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Bill Type</label>
                <select
                  value={billForm.billType}
                  onChange={(e) => setBillForm({ ...billForm, billType: e.target.value })}
                  className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                >
                  <option value="RA_BILL">RA Bill</option>
                  <option value="FINAL_BILL">Final Bill</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Amount (INR)</label>
                <input
                  type="number"
                  placeholder="Amount (INR)"
                  required
                  value={billForm.amount}
                  onChange={(e) => setBillForm({ ...billForm, amount: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] placeholder-[#9c9b96] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#efeee9]">
              <button
                type="button"
                onClick={() => setShowBillModal(false)}
                className="px-4 py-2 text-xs font-bold text-[#71716d] hover:bg-[#f4f3ef] rounded-full transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#1a4d3e] hover:bg-[#141a16] text-white rounded-full transition"
              >
                Create Bill
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
