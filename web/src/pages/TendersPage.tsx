import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Award, Download, Search, CheckCircle2, Clock, SlidersHorizontal, ArrowUpRight } from 'lucide-react';
import { api, downloadExport, formatDate, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';

interface Tender {
  id: string;
  tender_number: string;
  title: string;
  department: string;
  category: string;
  location: string;
  estimated_value: string;
  quotation_amount: string;
  emd_amount: string;
  emd_number: string;
  emd_status: string;
  submission_deadline: string;
  technical_bid_status: string;
  financial_bid_status: string;
  status: string;
  assigned_manager_id?: string | null;
  assigned_manager_name: string | null;
  assigned_by_name?: string | null;
  total_expenses: string;
  requirements_notes?: string;
  project_id: string | null;
  project_manager_id?: string | null;
  project_manager_name?: string | null;
  work_order_number: string | null;
}

interface UserOption {
  id: string;
  full_name: string;
  role: string;
}

const DEPARTMENTS = [
  'Public Works Department (PWD)',
  'National Highways Authority (NHAI)',
  'Pune Municipal Corporation',
  'Maharashtra Jeevan Pradhikaran',
  'Smart City Mission Corp',
  'State Irrigation Department',
  'MIDC Industrial Development Corp',
  'PMGSY Rural Roads Authority',
];

const CITIES = [
  'Pune',
  'Mumbai',
  'Thane',
  'Nashik',
  'Nagpur',
  'Aurangabad',
  'Kolhapur',
  'Solapur',
  'Satara',
  'Surat',
  'Ahmedabad',
  'Vadodara',
];

const TITLE_SUGGESTIONS: Record<string, string[]> = {
  ROAD: [
    'Four-Lane Highway Strengthening & Asphalt Resurfacing',
    'MIDC Industrial Concrete Road & Culvert Upgrade',
    'Expressway Approach Flyover & Service Road Works',
  ],
  DRAINAGE: [
    'Stormwater Drainage Network & RCC Box Culvert',
    'Municipal Underground Sewerage & STP Civil Works',
    'Urban Storm Drain Desilting & Retaining Wall',
  ],
  BUILDING: [
    'District Civil Hospital Annex Building Construction',
    'Government Polytechnic Academic Block & Hostel',
    'Taluka Court Complex & Administrative Building',
  ],
  INFRASTRUCTURE: [
    'Smart City Integrated Utility Duct & Roadway',
    'Water Supply Overhead Tank & Distribution Line',
    'Riverfront Retaining Wall & Flood Protection Works',
  ],
};

export function TendersPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const isAdmin = user?.role === 'SUPER_ADMIN';
  const isTenderManager = user?.role === 'TENDER_MANAGER';
  const canCreateTender = isAdmin || isTenderManager;
  const canRefundEmd = Boolean(user && ['TENDER_MANAGER', 'ACCOUNTANT'].includes(user.role));
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [allTenders, setAllTenders] = useState<Tender[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) {
      setSearch(qParam);
    }
  }, [searchParams]);
  const [statusFilter, setStatusFilter] = useState('');
  const [emdFilter, setEmdFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [processTender, setProcessTender] = useState<Tender | null>(null);
  const [processForm, setProcessForm] = useState({
    quotationAmount: '',
    emdNumber: '',
    emdAmount: '',
    emdStatus: 'PAID',
    totalExpenses: '0',
    requirementsNotes: '',
  });
  const [awardTender, setAwardTender] = useState<Tender | null>(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    tenderNumber: '',
    title: '',
    department: DEPARTMENTS[0],
    customDepartment: '',
    category: 'ROAD',
    location: CITIES[0],
    customLocation: '',
    estimatedValue: '100000000',
    quotationAmount: '96000000',
    emdAmount: '2000000',
    emdNumber: '',
    emdStatus: 'PAID',
    totalExpenses: '25000',
    submissionDeadline: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    assignedManagerId: '',
    requirementsNotes: 'Class-A civil contractor registration, ISO 9001, 5-year relevant experience required.',
  });

  function openCreateModal() {
    const seq = allTenders.length + 1;
    const nextNum = `TND-2026-${String(seq).padStart(3, '0')}`;
    const defaultMgr = users.find((u) => u.role === 'TENDER_MANAGER')?.id || '';
    setForm((prev) => ({
      ...prev,
      tenderNumber: nextNum,
      emdNumber: `EMD-DD-2026-${String(seq + 100)}`,
      title: `${CITIES[0]} ${TITLE_SUGGESTIONS[prev.category][0]}`,
      assignedManagerId: prev.assignedManagerId || defaultMgr,
    }));
    setShowCreate(true);
  }

  function openProcessModal(t: Tender) {
    setProcessTender(t);
    setProcessForm({
      quotationAmount: t.quotation_amount && t.quotation_amount !== '0' ? t.quotation_amount : '',
      emdNumber: t.emd_number || `EMD-DD-2026-${Math.floor(100 + Math.random() * 899)}`,
      emdAmount: t.emd_amount && t.emd_amount !== '0' ? t.emd_amount : '',
      emdStatus: t.emd_status === 'PENDING' ? 'PAID' : t.emd_status || 'PAID',
      totalExpenses: t.total_expenses || '0',
      requirementsNotes: t.requirements_notes || '',
    });
  }

  const [awardForm, setAwardForm] = useState({
    workOrderNumber: '',
    contractAmount: '',
    durationMonths: '12',
    startDate: new Date().toISOString().slice(0, 10),
    completionDeadline: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    projectManagerId: '',
  });

  async function load() {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    if (emdFilter) params.set('emdStatus', emdFilter);
    const [filtered, full] = await Promise.all([
      api<Tender[]>(`/tenders?${params.toString()}`),
      api<Tender[]>('/tenders'),
    ]);
    setTenders(filtered);
    setAllTenders(full);
  }

  useEffect(() => {
    load().catch((e) => setError((e as Error).message));
    api<UserOption[]>('/auth/users').then(setUsers).catch(() => {});
  }, [statusFilter, emdFilter, searchParams]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const finalDepartment = form.department === '__CUSTOM__' ? form.customDepartment : form.department;
    const finalLocation = form.location === '__CUSTOM__' ? form.customLocation : form.location;
    try {
      await api('/tenders', {
        method: 'POST',
        body: JSON.stringify({
          tenderNumber: form.tenderNumber,
          title: form.title,
          department: finalDepartment,
          category: form.category,
          location: finalLocation,
          estimatedValue: Number(form.estimatedValue),
          quotationAmount: Number(form.quotationAmount),
          emdAmount: Number(form.emdAmount),
          emdNumber: form.emdNumber,
          emdStatus: form.emdStatus,
          totalExpenses: Number(form.totalExpenses || 0),
          submissionDeadline: form.submissionDeadline,
          assignedManagerId: form.assignedManagerId || null,
          requirementsNotes: form.requirementsNotes,
        }),
      });
      setShowCreate(false);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function updateTenderField(id: string, patch: Record<string, string>) {
    try {
      const updated = await api<Tender>(`/tenders/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      if (processTender && processTender.id === id) {
        setProcessTender(updated);
      }
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function saveProcessDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!processTender) return;
    const isInitialFill = ['ASSIGNED', 'DRAFT'].includes(processTender.status);
    await updateTenderField(processTender.id, {
      quotationAmount: processForm.quotationAmount || '0',
      emdNumber: processForm.emdNumber,
      emdAmount: processForm.emdAmount || '0',
      emdStatus: processForm.emdStatus,
      totalExpenses: processForm.totalExpenses || '0',
      requirementsNotes: processForm.requirementsNotes,
      ...(isInitialFill ? { status: 'SUBMITTED' } : {}),
    });
  }

  const pendingRefundTenders = allTenders.filter(
    (t) =>
      t.emd_status === 'REFUND_REQUESTED' ||
      (t.status === 'REJECTED' && !['REFUNDED', 'FORFEITED'].includes(t.emd_status))
  );
  const pendingRefundTotal = pendingRefundTenders.reduce((acc, t) => acc + Number(t.emd_amount || 0), 0);

  async function handleAward(e: React.FormEvent) {
    e.preventDefault();
    if (!awardTender) return;
    setError('');
    try {
      await api(`/tenders/${awardTender.id}/award`, {
        method: 'POST',
        body: JSON.stringify({
          workOrderNumber: awardForm.workOrderNumber,
          contractAmount: Number(awardForm.contractAmount),
          durationMonths: Number(awardForm.durationMonths),
          startDate: awardForm.startDate,
          completionDeadline: awardForm.completionDeadline,
          projectManagerId: awardForm.projectManagerId || null,
        }),
      });
      setAwardTender(null);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="flex flex-col gap-3 pb-6">
      {/* Filters & Actions Bar */}
      <div className="shrink-0 scandi-card p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 w-full sm:flex-1 sm:min-w-[240px]">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#71716d] absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search tender no, title, or department..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#f4f3ef] rounded-full text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
              />
            </div>
            <button
              type="button"
              onClick={load}
              className="shrink-0 px-5 py-2.5 rounded-full bg-[#141a16] hover:bg-[#1a4d3e] text-white text-xs font-semibold transition"
            >
              Search
            </button>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto min-w-0 px-3.5 py-2.5 text-xs font-semibold rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[#141a16]"
            >
              <option value="">All Statuses</option>
              <option value="ASSIGNED">Assigned to Manager</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="TECHNICAL_OPENED">Technical Opened</option>
              <option value="FINANCIAL_OPENED">Financial Opened</option>
              <option value="WON">Won</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <select
              value={emdFilter}
              onChange={(e) => setEmdFilter(e.target.value)}
              className="w-full sm:w-auto min-w-0 px-3.5 py-2.5 text-xs font-semibold rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[#141a16]"
            >
              <option value="">All EMD Statuses</option>
              <option value="PENDING">EMD Pending</option>
              <option value="PAID">EMD Paid</option>
              <option value="REFUND_REQUESTED">Refund Requested</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:shrink-0">
          <button
            type="button"
            onClick={() => downloadExport('tenders', 'xlsx')}
            className="flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-semibold text-[#141a16] transition whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadExport('tenders', 'pdf')}
            className="flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-semibold text-[#141a16] transition whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          {canCreateTender && (
            <button
              type="button"
              onClick={openCreateModal}
              className="flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-semibold transition whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> {isAdmin ? 'Assign Tender' : 'Register Tender'}
            </button>
          )}
        </div>
      </div>

      {isAdmin ? (
        <div className="shrink-0 px-4 py-2 rounded-2xl bg-[#e8f5ee]/60 border border-[#bbf7d0] text-[11px] font-medium text-[#141a16]">
          <strong className="text-[#1a4d3e]">Admin Workflow</strong> · Click <strong>Assign Tender</strong> when a new tender arrives and pick a <strong>Tender Manager</strong>. The Tender Manager will then fill quotation, EMD, and bid steps.
        </div>
      ) : !isTenderManager ? (
        <div className="shrink-0 px-4 py-2 rounded-2xl bg-white border border-[#e7e6e1] text-[11px] font-medium text-[#71716d]">
          Read-only view · Admin assigns incoming tenders; <strong className="text-[#141a16]">Tender Manager</strong> fills quotation, EMD, tender expenses, and bid steps.
        </div>
      ) : null}

      {/* Pending EMD Refunds Tracker (shows lost/rejected EMD number & amount until refunded) */}
      {pendingRefundTenders.length > 0 && (
        <div className="shrink-0 scandi-card p-3.5 border-[#fde68a] bg-[#fef3c7]/35 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#92400e]">
              <Clock className="w-4 h-4 shrink-0" />
              <span>Pending EMD Refunds ({pendingRefundTenders.length})</span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-[#fde68a] text-[#141a16]">
                {formatINR(pendingRefundTotal)} awaiting refund
              </span>
            </div>
            <span className="text-[11px] text-[#92400e]">Visible until marked Refunded</span>
          </div>
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            {pendingRefundTenders.map((pt) => (
              <div
                key={pt.id}
                className="flex items-center gap-2.5 bg-white border border-[#fde68a] rounded-2xl px-3 py-1.5 text-xs"
              >
                <div>
                  <span className="font-bold text-[#141a16]">{pt.tender_number}</span>
                  <span className="text-[#71716d] mx-1.5">·</span>
                  <span className="font-semibold text-[#92400e]">{pt.emd_number}</span>
                  <span className="text-[#71716d] mx-1.5">·</span>
                  <span className="font-bold text-[#141a16]">{formatINR(pt.emd_amount)}</span>
                </div>
                {canRefundEmd && (
                  <button
                    type="button"
                    onClick={() => updateTenderField(pt.id, { emdStatus: 'REFUNDED' })}
                    className="px-2.5 py-0.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-[10px] font-bold transition"
                  >
                    Mark Refunded
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Mobile Tender Cards */}
      <div className="md:hidden space-y-2.5 pb-2">
        {tenders.map((t) => (
          <div key={t.id} className="scandi-card p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-[#141a16]">{t.tender_number}</div>
                <div className="font-semibold text-[#141a16]/90 mt-0.5">{t.title}</div>
                <div className="text-[11px] text-[#71716d] mt-0.5">
                  {t.department} · {t.category} · {t.location}
                </div>
                <div className="text-[11px] font-semibold text-[#1a4d3e] mt-0.5">
                  Mgr: {t.assigned_manager_name || 'Unassigned'}
                  {t.assigned_by_name ? ` (Assigned by ${t.assigned_by_name})` : ''}
                </div>
                {t.project_manager_name && (
                  <div className="text-[11px] font-semibold text-[#52524e]">
                    Project Mgr: {t.project_manager_name}
                  </div>
                )}
              </div>
              <StatusBadge value={t.status} />
            </div>

            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-2xl bg-[#f4f3ef] text-[11px]">
              <div>
                <div className="text-[#71716d]">Quotation</div>
                <div className="font-bold text-[#141a16]">
                  {Number(t.quotation_amount) > 0 ? formatINR(t.quotation_amount) : `Est. ${formatINR(t.estimated_value)}`}
                </div>
              </div>
              <div>
                <div className="text-[#71716d]">EMD {t.emd_number ? `(${t.emd_number})` : ''}</div>
                <div className="font-bold text-[#141a16]">
                  {Number(t.emd_amount) > 0 ? formatINR(t.emd_amount) : 'Pending Manager'}
                </div>
              </div>
              <div>
                <div className="text-[#71716d]">Due Date</div>
                <div className="font-semibold text-[#141a16]">{formatDate(t.submission_deadline)}</div>
              </div>
              <div>
                <div className="text-[#71716d]">Expense</div>
                <div className="font-semibold text-[#141a16]">{formatINR(t.total_expenses)}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[#71716d]">EMD:</span>
              <StatusBadge value={t.emd_status} />
              <span className="text-[#71716d] ml-1">Tech:</span>
              <StatusBadge value={t.technical_bid_status} />
              <span className="text-[#71716d] ml-1">Fin:</span>
              <StatusBadge value={t.financial_bid_status} />
            </div>

            {t.work_order_number && (
              <div className="text-[11px] font-bold text-[#1a4d3e]">Awarded: {t.work_order_number}</div>
            )}

            {isAdmin && !t.project_id && (
              <div className="pt-1 border-t border-[#f0efe9] flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#71716d]">
                  {t.assigned_manager_id ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] font-bold">Assigned</span>
                  ) : (
                    'Assign Manager'
                  )}
                </span>
                <select
                  value={t.assigned_manager_id || ''}
                  onChange={(e) => e.target.value && updateTenderField(t.id, { assignedManagerId: e.target.value })}
                  className="px-3 py-1.5 rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[11px] font-semibold text-[#141a16]"
                >
                  <option value="">Select Manager</option>
                  {users
                    .filter((u) => u.role === 'TENDER_MANAGER')
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.full_name}</option>
                    ))}
                </select>
              </div>
            )}

            {t.project_id && (
              <div className="pt-1 border-t border-[#f0efe9] flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#e8f5ee] border border-[#bbf7d0] text-[#1a4d3e] text-[11px] font-bold">
                  Assigned{t.project_manager_name ? ` · PM ${t.project_manager_name}` : ` · ${t.assigned_manager_name || 'WO Issued'}`}
                </span>
                <Link
                  to={`/projects/${t.project_id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#141a16] hover:bg-[#1a4d3e] text-white text-[11px] font-bold transition"
                >
                  Open {t.work_order_number || 'Project'} <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {isTenderManager && (
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#f0efe9]">
                {!t.project_id && (
                  <>
                    <button
                      type="button"
                      onClick={() => openProcessModal(t)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-white text-[11px] font-semibold transition ${
                        ['ASSIGNED', 'DRAFT'].includes(t.status)
                          ? 'bg-[#1a4d3e] hover:bg-[#141a16]'
                          : 'bg-[#141a16] hover:bg-[#1a4d3e]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3" />{' '}
                      {['ASSIGNED', 'DRAFT'].includes(t.status) ? 'Fill & Submit' : 'Steps'}
                    </button>
                    {t.status === 'FINANCIAL_OPENED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAwardTender(t);
                          setAwardForm({
                            ...awardForm,
                            workOrderNumber: `WO-2026-${Math.floor(100 + Math.random() * 899)}`,
                            contractAmount: t.quotation_amount,
                            projectManagerId: t.project_manager_id || '',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-[11px] font-semibold transition"
                      >
                        <Award className="w-3.5 h-3.5" /> Award WO
                      </button>
                    )}
                  </>
                )}
                {t.status !== 'REJECTED' && (
                  <select
                    value={t.project_manager_id || ''}
                    onChange={(e) => e.target.value && updateTenderField(t.id, { projectManagerId: e.target.value })}
                    aria-label={`Assign Project Manager for ${t.tender_number}`}
                    className="px-3 py-1.5 rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[11px] font-semibold text-[#141a16]"
                  >
                    <option value="">Assign Project Mgr</option>
                    {users
                      .filter((u) => u.role === 'PROJECT_MANAGER')
                      .map((u) => (
                        <option key={u.id} value={u.id}>{u.full_name}</option>
                      ))}
                  </select>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Scrollable Table with Sticky Black Header */}
      <div className="hidden md:block scandi-card max-h-[calc(100dvh-135px)] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
            <tr>
              <th className="px-4 py-3.5 font-semibold">Tender</th>
              <th className="px-4 py-3.5 font-semibold">Department / Site</th>
              <th className="px-4 py-3.5 font-semibold">Quotation / EMD</th>
              <th className="px-4 py-3.5 font-semibold">EMD Status</th>
              <th className="px-4 py-3.5 font-semibold">Bids</th>
              <th className="px-4 py-3.5 font-semibold">Status</th>
              <th className="px-4 py-3.5 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efeee9]">
            {tenders.map((t) => (
              <tr key={t.id} className="hover:bg-[#f9f8f5] transition-colors">
                <td className="px-4 py-3">
                  <div className="font-bold text-[#141a16]">{t.tender_number}</div>
                  <div className="text-[#141a16]/85 font-medium max-w-[230px] truncate">{t.title}</div>
                  <div className="text-[11px] text-[#71716d]">Due {formatDate(t.submission_deadline)}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-[#141a16] font-medium">{t.department}</div>
                  <div className="text-[11px] text-[#71716d]">{t.category} · {t.location}</div>
                  <div className="text-[11px] font-semibold text-[#1a4d3e] mt-0.5">
                    Mgr: {t.assigned_manager_name || 'Unassigned'}
                    {t.assigned_by_name ? ` · By ${t.assigned_by_name}` : ''}
                  </div>
                  {t.project_manager_name && (
                    <div className="text-[11px] font-semibold text-[#52524e]">
                      PM: {t.project_manager_name}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-[#141a16]">
                    {Number(t.quotation_amount) > 0 ? formatINR(t.quotation_amount) : `Est. ${formatINR(t.estimated_value)}`}
                  </div>
                  <div className="text-[11px] text-[#71716d]">
                    {Number(t.emd_amount) > 0 ? (
                      <>
                        EMD: {formatINR(t.emd_amount)} · <span className="font-semibold text-[#141a16]">{t.emd_number}</span>
                      </>
                    ) : (
                      'EMD pending manager entry'
                    )}
                  </div>
                  <div className="text-[11px] text-[#71716d]">
                    Expense: <span className="font-semibold text-[#141a16]">{formatINR(t.total_expenses)}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge value={t.emd_status} />
                </td>
                <td className="px-4 py-3 space-y-1">
                  <div className="text-[11px]">1. Tech: <StatusBadge value={t.technical_bid_status} /></div>
                  <div className="text-[11px]">2. Fin: <StatusBadge value={t.financial_bid_status} /></div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge value={t.status} />
                  {t.work_order_number && (
                    <div className="text-[11px] text-[#1a4d3e] font-semibold mt-1">{t.work_order_number}</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  {t.project_id && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#e8f5ee] border border-[#bbf7d0] text-[#1a4d3e] text-[11px] font-bold">
                        {t.project_manager_name ? `PM · ${t.project_manager_name}` : 'Awarded'}
                      </span>
                      <Link
                        to={`/projects/${t.project_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#141a16] hover:bg-[#1a4d3e] text-white text-[11px] font-semibold transition"
                      >
                        Open WO <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                  {isAdmin && !t.project_id && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {t.assigned_manager_id && (
                        <span className="px-2.5 py-1 rounded-full bg-[#e8f5ee] border border-[#bbf7d0] text-[#1a4d3e] text-[11px] font-bold">
                          Assigned
                        </span>
                      )}
                      <select
                        value={t.assigned_manager_id || ''}
                        onChange={(e) => e.target.value && updateTenderField(t.id, { assignedManagerId: e.target.value })}
                        aria-label={`Assign manager for ${t.tender_number}`}
                        className="px-2.5 py-1.5 rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[11px] font-semibold text-[#141a16]"
                      >
                        <option value="">Assign Manager</option>
                        {users
                          .filter((u) => u.role === 'TENDER_MANAGER')
                          .map((u) => (
                            <option key={u.id} value={u.id}>{u.full_name}</option>
                          ))}
                      </select>
                    </div>
                  )}
                  {isTenderManager && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {!t.project_id && (
                        <>
                          <button
                            type="button"
                            onClick={() => openProcessModal(t)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-white text-[11px] font-semibold transition ${
                              ['ASSIGNED', 'DRAFT'].includes(t.status)
                                ? 'bg-[#1a4d3e] hover:bg-[#141a16]'
                                : 'bg-[#141a16] hover:bg-[#1a4d3e]'
                            }`}
                          >
                            <SlidersHorizontal className="w-3 h-3" />{' '}
                            {['ASSIGNED', 'DRAFT'].includes(t.status) ? 'Fill & Submit' : 'Steps'}
                          </button>
                          {t.status === 'FINANCIAL_OPENED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setAwardTender(t);
                                setAwardForm({
                                  ...awardForm,
                                  workOrderNumber: `WO-2026-${Math.floor(100 + Math.random() * 899)}`,
                                  contractAmount: t.quotation_amount,
                                  projectManagerId: t.project_manager_id || '',
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-[11px] font-semibold transition"
                            >
                              <Award className="w-3.5 h-3.5" /> Award WO
                            </button>
                          )}
                        </>
                      )}
                      {t.status !== 'REJECTED' && (
                        <select
                          value={t.project_manager_id || ''}
                          onChange={(e) => e.target.value && updateTenderField(t.id, { projectManagerId: e.target.value })}
                          aria-label={`Assign Project Manager for ${t.tender_number}`}
                          className="px-2.5 py-1.5 rounded-full bg-[#f4f3ef] border border-[#e7e6e1] text-[11px] font-semibold text-[#141a16]"
                        >
                          <option value="">Assign Project Mgr</option>
                          {users
                            .filter((u) => u.role === 'PROJECT_MANAGER')
                            .map((u) => (
                              <option key={u.id} value={u.id}>{u.full_name}</option>
                            ))}
                        </select>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Register / Assign Tender Modal */}
      {showCreate && (
        <Modal
          title={isAdmin ? 'Assign Incoming Tender to Manager' : 'Register New Government Tender'}
          subtitle={
            isAdmin
              ? 'Log incoming tender info — Tender Manager will fill quotation & EMD'
              : 'Log tender details, quotation & EMD tracking'
          }
          onClose={() => setShowCreate(false)}
          maxWidthClass="max-w-xl"
        >
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Tender No</label>
                <input
                  placeholder="TND-2026-025"
                  required
                  value={form.tenderNumber}
                  onChange={(e) => setForm({ ...form, tenderNumber: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => {
                    const cat = e.target.value;
                    const city = form.location === '__CUSTOM__' ? form.customLocation : form.location;
                    setForm({
                      ...form,
                      category: cat,
                      title: `${city ? city + ' ' : ''}${TITLE_SUGGESTIONS[cat]?.[0] || ''}`,
                    });
                  }}
                  className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                >
                  <option value="ROAD">Road Construction</option>
                  <option value="DRAINAGE">Drainage Line</option>
                  <option value="BUILDING">Building</option>
                  <option value="INFRASTRUCTURE">Infrastructure</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">
                Project / Tender Title (Select suggestion or edit)
              </label>
              <input
                list="tender-title-suggestions"
                placeholder="Select or type tender title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              />
              <datalist id="tender-title-suggestions">
                {(TITLE_SUGGESTIONS[form.category] || []).map((t) => {
                  const city = form.location === '__CUSTOM__' ? form.customLocation : form.location;
                  return <option key={t} value={`${city ? city + ' ' : ''}${t}`} />;
                })}
              </datalist>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Department</label>
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                  <option value="__CUSTOM__">+ Other Department...</option>
                </select>
                {form.department === '__CUSTOM__' && (
                  <input
                    placeholder="Enter custom department"
                    required
                    value={form.customDepartment}
                    onChange={(e) => setForm({ ...form, customDepartment: e.target.value })}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-xs text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">City / Site Location</label>
                <select
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="__CUSTOM__">+ Other City...</option>
                </select>
                {form.location === '__CUSTOM__' && (
                  <input
                    placeholder="Enter custom city"
                    required
                    value={form.customLocation}
                    onChange={(e) => setForm({ ...form, customLocation: e.target.value })}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-xs text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                  />
                )}
              </div>
            </div>

            {/* Quick Value Presets */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-[11px] font-bold text-[#71716d]">Budget Presets (Auto-calculates Quote &amp; EMD)</label>
                <div className="flex gap-1">
                  {[
                    { label: '₹5 Cr', val: 50000000 },
                    { label: '₹10 Cr', val: 100000000 },
                    { label: '₹18 Cr', val: 180000000 },
                    { label: '₹25 Cr', val: 250000000 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          estimatedValue: String(p.val),
                          quotationAmount: String(Math.round(p.val * 0.96)),
                          emdAmount: String(Math.round(p.val * 0.02)),
                        })
                      }
                      className={`px-2.5 py-1 rounded-full border text-[10px] font-bold transition ${
                        form.estimatedValue === String(p.val)
                          ? 'bg-[#1a4d3e] text-white border-[#1a4d3e]'
                          : 'bg-[#e8f5ee] hover:bg-[#1a4d3e] hover:text-white text-[#1a4d3e] border-[#bbf7d0]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={isAdmin ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 sm:grid-cols-3 gap-3'}>
                <input
                  type="number"
                  placeholder="Est. Value (INR)"
                  required
                  value={form.estimatedValue}
                  onChange={(e) => {
                    const est = Number(e.target.value || 0);
                    setForm({
                      ...form,
                      estimatedValue: e.target.value,
                      quotationAmount: est ? String(Math.round(est * 0.96)) : '',
                      emdAmount: est ? String(Math.round(est * 0.02)) : '',
                    });
                  }}
                  className="px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
                {!isAdmin && (
                  <>
                    <input
                      type="number"
                      placeholder="Quotation (INR)"
                      required
                      value={form.quotationAmount}
                      onChange={(e) => setForm({ ...form, quotationAmount: e.target.value })}
                      className="px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                    />
                    <input
                      type="number"
                      placeholder="EMD Amount (INR)"
                      required
                      value={form.emdAmount}
                      onChange={(e) => setForm({ ...form, emdAmount: e.target.value })}
                      className="px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                    />
                  </>
                )}
              </div>
            </div>

            {!isAdmin && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">EMD Number (DD/BG/UTR)</label>
                  <input
                    placeholder="EMD-DD-2026-125"
                    required
                    value={form.emdNumber}
                    onChange={(e) => setForm({ ...form, emdNumber: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">EMD Status</label>
                  <select
                    value={form.emdStatus}
                    onChange={(e) => setForm({ ...form, emdStatus: e.target.value })}
                    className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                  >
                    <option value="PAID">EMD Paid</option>
                    <option value="PENDING">EMD Pending</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Tender Expense (INR)</label>
                  <input
                    type="number"
                    placeholder="25000"
                    value={form.totalExpenses}
                    onChange={(e) => setForm({ ...form, totalExpenses: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Submission Deadline</label>
                <input
                  type="date"
                  required
                  value={form.submissionDeadline}
                  onChange={(e) => setForm({ ...form, submissionDeadline: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Assign Tender Manager</label>
                <select
                  required={isAdmin}
                  value={form.assignedManagerId}
                  onChange={(e) => setForm({ ...form, assignedManagerId: e.target.value })}
                  className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                >
                  <option value="">Select Manager</option>
                  {users
                    .filter((u) => u.role === 'TENDER_MANAGER')
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.full_name}</option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Requirements &amp; Eligibility</label>
              <textarea
                placeholder="Tender requirements & eligibility notes..."
                rows={2}
                value={form.requirementsNotes}
                onChange={(e) => setForm({ ...form, requirementsNotes: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#efeee9]">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-xs font-bold text-[#71716d] hover:bg-[#f4f3ef] rounded-full transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#1a4d3e] text-white rounded-full hover:bg-[#141a16] transition"
              >
                {isAdmin ? 'Assign to Tender Manager' : 'Save Tender'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Step-by-Step Tender Process Modal (EMD, Expenses, Technical Bid -> Financial Bid -> Outcome) */}
      {processTender && (
        <Modal
          title={`Tender Process · ${processTender.tender_number}`}
          subtitle={processTender.title}
          onClose={() => setProcessTender(null)}
          maxWidthClass="max-w-lg"
        >
          <div className="space-y-4">
            {/* Step 1: Quotation, EMD & Tender Expenses */}
            <form onSubmit={saveProcessDetails} className="p-4 rounded-2xl bg-[#f9f8f5] border border-[#e7e6e1] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#141a16]">Step 1 · Quotation, EMD &amp; Expenses</span>
                <div className="flex items-center gap-1.5">
                  {Number(processTender.estimated_value) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const est = Number(processTender.estimated_value);
                        setProcessForm((prev) => ({
                          ...prev,
                          quotationAmount: String(Math.round(est * 0.96)),
                          emdAmount: String(Math.round(est * 0.02)),
                        }));
                      }}
                      className="px-2.5 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] border border-[#bbf7d0] text-[10px] font-bold hover:bg-[#1a4d3e] hover:text-white transition"
                    >
                      Auto 96% / 2%
                    </button>
                  )}
                  <StatusBadge value={processTender.emd_status} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1">
                    Quotation Amount (INR) · Est. {formatINR(processTender.estimated_value)}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Enter quotation amount"
                    value={processForm.quotationAmount}
                    onChange={(e) => setProcessForm({ ...processForm, quotationAmount: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold text-[#141a16] bg-white border border-[#e7e6e1] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1">EMD Number</label>
                  <input
                    required
                    value={processForm.emdNumber}
                    onChange={(e) => setProcessForm({ ...processForm, emdNumber: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold text-[#141a16] bg-white border border-[#e7e6e1] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1">EMD Amount (INR)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Enter EMD amount"
                    value={processForm.emdAmount}
                    onChange={(e) => setProcessForm({ ...processForm, emdAmount: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold text-[#141a16] bg-white border border-[#e7e6e1] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1">EMD Status</label>
                  <select
                    value={processForm.emdStatus}
                    onChange={(e) => setProcessForm({ ...processForm, emdStatus: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold text-[#141a16] bg-white border border-[#e7e6e1] rounded-xl"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="PAID">PAID</option>
                    <option value="REFUND_REQUESTED">REFUND PENDING</option>
                    <option value="REFUNDED">REFUNDED</option>
                    <option value="FORFEITED">FORFEITED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#71716d] mb-1">Tender Expense (INR)</label>
                  <input
                    type="number"
                    value={processForm.totalExpenses}
                    onChange={(e) => setProcessForm({ ...processForm, totalExpenses: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-semibold text-[#141a16] bg-white border border-[#e7e6e1] rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-[11px] font-bold transition"
                >
                  {['ASSIGNED', 'DRAFT'].includes(processTender.status)
                    ? 'Save & Submit Bid'
                    : 'Save Quotation, EMD & Expense'}
                </button>
              </div>
            </form>

            {/* Step 2: Technical Bid */}
            <div className="p-4 rounded-2xl bg-[#f9f8f5] border border-[#e7e6e1] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#141a16]">Step 2 · Technical Bid Opening</div>
                <div className="text-[11px] text-[#71716d] mt-0.5">
                  Current: <StatusBadge value={processTender.technical_bid_status} />
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateTenderField(processTender.id, {
                      technicalBidStatus: 'QUALIFIED',
                      status: 'TECHNICAL_OPENED',
                    })
                  }
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d3e] ${
                    processTender.technical_bid_status === 'QUALIFIED'
                      ? 'bg-[#1a4d3e] text-white shadow-sm'
                      : 'bg-[#e8f5ee] text-[#1a4d3e] border border-[#bbf7d0] hover:bg-[#1a4d3e] hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Qualified (Open)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateTenderField(processTender.id, {
                      technicalBidStatus: 'DISQUALIFIED',
                      status: 'REJECTED',
                    })
                  }
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] active:bg-[#dc2626] active:text-white ${
                    processTender.technical_bid_status === 'DISQUALIFIED'
                      ? 'bg-[#dc2626] text-white shadow-sm'
                      : 'bg-[#fee2e2] text-[#991b1b] hover:bg-[#dc2626] hover:text-white'
                  }`}
                >
                  Disqualified
                </button>
              </div>
            </div>

            {/* Step 3: Financial Bid */}
            <div className="p-4 rounded-2xl bg-[#f9f8f5] border border-[#e7e6e1] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#141a16]">Step 3 · Financial Bid Opening &amp; Result</div>
                <div className="text-[11px] text-[#71716d] mt-0.5">
                  Financial: <StatusBadge value={processTender.financial_bid_status} /> · Overall:{' '}
                  <StatusBadge value={processTender.status} />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={processTender.technical_bid_status !== 'QUALIFIED'}
                  onClick={() =>
                    updateTenderField(processTender.id, {
                      financialBidStatus: 'OPENED',
                      status: 'FINANCIAL_OPENED',
                    })
                  }
                  className="px-3 py-1.5 rounded-full bg-[#141a16] hover:bg-[#1a4d3e] text-white text-[11px] font-bold transition disabled:opacity-40 focus:outline-none"
                >
                  Open Financial Bid
                </button>
                <button
                  type="button"
                  disabled={processTender.technical_bid_status !== 'QUALIFIED'}
                  onClick={() => {
                    const target = processTender;
                    setProcessTender(null);
                    setAwardTender(target);
                    setAwardForm({
                      ...awardForm,
                      workOrderNumber: `WO-2026-${Math.floor(100 + Math.random() * 899)}`,
                      contractAmount: target.quotation_amount,
                      projectManagerId: target.project_manager_id || '',
                    });
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#e8f5ee] hover:bg-[#1a4d3e] text-[#1a4d3e] hover:text-white border border-[#bbf7d0] text-[11px] font-bold transition disabled:opacity-40 focus:outline-none"
                >
                  Won (Award WO)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateTenderField(processTender.id, {
                      financialBidStatus: 'NOT_L1',
                      status: 'REJECTED',
                    })
                  }
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] active:bg-[#dc2626] active:text-white ${
                    processTender.financial_bid_status === 'NOT_L1'
                      ? 'bg-[#dc2626] text-white shadow-sm'
                      : 'bg-[#fee2e2] text-[#991b1b] hover:bg-[#dc2626] hover:text-white'
                  }`}
                >
                  Not Won (EMD Refund Pending)
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Award Tender -> Work Order Modal */}
      {awardTender && (
        <Modal
          title="Award Tender & Issue Work Order"
          subtitle={`${awardTender.tender_number} · ${awardTender.title}`}
          onClose={() => setAwardTender(null)}
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleAward} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Work Order Number</label>
              <input
                placeholder="Work Order Number"
                required
                value={awardForm.workOrderNumber}
                onChange={(e) => setAwardForm({ ...awardForm, workOrderNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Contract Amount (INR)</label>
                <input
                  type="number"
                  placeholder="Contract Amount (INR)"
                  required
                  value={awardForm.contractAmount}
                  onChange={(e) => setAwardForm({ ...awardForm, contractAmount: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Duration (Months)</label>
                <input
                  type="number"
                  placeholder="Duration (Months)"
                  required
                  value={awardForm.durationMonths}
                  onChange={(e) => setAwardForm({ ...awardForm, durationMonths: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Start Date</label>
                <input
                  type="date"
                  required
                  value={awardForm.startDate}
                  onChange={(e) => setAwardForm({ ...awardForm, startDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Completion Deadline</label>
                <input
                  type="date"
                  required
                  value={awardForm.completionDeadline}
                  onChange={(e) => setAwardForm({ ...awardForm, completionDeadline: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#71716d] mb-1.5">Assign Project Manager</label>
              <select
                value={awardForm.projectManagerId}
                onChange={(e) => setAwardForm({ ...awardForm, projectManagerId: e.target.value })}
                className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
              >
                <option value="">Assign Project Manager</option>
                {users
                  .filter((u) => ['PROJECT_MANAGER', 'SUPER_ADMIN'].includes(u.role))
                  .map((u) => (
                    <option key={u.id} value={u.id}>{u.full_name}</option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#efeee9]">
              <button
                type="button"
                onClick={() => setAwardTender(null)}
                className="px-4 py-2 text-xs font-bold text-[#71716d] rounded-full hover:bg-[#f4f3ef] transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#1a4d3e] hover:bg-[#141a16] text-white rounded-full transition"
              >
                Create Work Order Project
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
