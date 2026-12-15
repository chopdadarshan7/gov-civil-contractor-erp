import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Award, Download, Search } from 'lucide-react';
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
  emd_status: string;
  submission_deadline: string;
  technical_bid_status: string;
  financial_bid_status: string;
  status: string;
  assigned_manager_name: string | null;
  total_expenses: string;
  project_id: string | null;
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

const NOTE_PRESETS = [
  'Class-A civil contractor registration, ISO 9001, 5-year relevant experience required.',
  'NHAI Grade-A registration, own hot-mix plant & 3-year highway turnover compliance.',
  'Municipal Class-I registration, EPF/ESIC, CAR insurance & PBG 5% on award.',
];

export function TendersPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const canEdit = user && ['SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT'].includes(user.role);
  const [tenders, setTenders] = useState<Tender[]>([]);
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
    submissionDeadline: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    assignedManagerId: '',
    requirementsNotes: NOTE_PRESETS[0],
  });

  function openCreateModal() {
    const nextNum = `TND-2026-${String(tenders.length + 1).padStart(3, '0')}`;
    const defaultMgr = users.find((u) => u.role === 'TENDER_MANAGER')?.id || '';
    setForm((prev) => ({
      ...prev,
      tenderNumber: nextNum,
      title: `${CITIES[0]} ${TITLE_SUGGESTIONS[prev.category][0]}`,
      assignedManagerId: prev.assignedManagerId || defaultMgr,
    }));
    setShowCreate(true);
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
    const data = await api<Tender[]>(`/tenders?${params.toString()}`);
    setTenders(data);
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
      await api(`/tenders/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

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
    <div className="h-full flex flex-col gap-3">
      {/* Filters & Actions Bar */}
      <div className="shrink-0 scandi-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#71716d] absolute left-3.5 top-2.5" />
            <input
              type="text"
              placeholder="Search tender no, title, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#f4f3ef] rounded-full text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] text-[#141a16]"
          >
            <option value="">All Statuses</option>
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
            className="px-3 py-2 text-xs font-semibold rounded-full bg-[#f4f3ef] text-[#141a16]"
          >
            <option value="">All EMD Statuses</option>
            <option value="PENDING">EMD Pending</option>
            <option value="PAID">EMD Paid</option>
            <option value="REFUND_REQUESTED">Refund Requested</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <button
            onClick={load}
            className="px-4 py-2 rounded-full bg-[#141a16] text-white text-xs font-semibold"
          >
            Search
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => downloadExport('tenders', 'xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-semibold text-[#141a16]"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            onClick={() => downloadExport('tenders', 'pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-semibold text-[#141a16]"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          {canEdit && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" /> Register Tender
            </button>
          )}
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-2xl">{error}</div>}

      {/* Scrollable Table with Sticky Black Header */}
      <div className="flex-1 min-h-0 scandi-card overflow-auto">
        <table className="w-full text-left text-xs">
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
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-[#141a16]">{formatINR(t.quotation_amount)}</div>
                  <div className="text-[11px] text-[#71716d]">EMD: {formatINR(t.emd_amount)}</div>
                </td>
                <td className="px-4 py-3">
                  {canEdit ? (
                    <select
                      value={t.emd_status}
                      onChange={(e) => updateTenderField(t.id, { emdStatus: e.target.value })}
                      className="text-xs font-semibold text-[#141a16] border border-[#e7e6e1] rounded-xl px-2.5 py-1.5 bg-[#f9f8f5]"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="PAID">PAID</option>
                      <option value="REFUND_REQUESTED">REFUND REQUESTED</option>
                      <option value="REFUNDED">REFUNDED</option>
                      <option value="FORFEITED">FORFEITED</option>
                    </select>
                  ) : (
                    <StatusBadge value={t.emd_status} />
                  )}
                </td>
                <td className="px-4 py-3 space-y-1">
                  <div className="text-[11px]">Tech: <StatusBadge value={t.technical_bid_status} /></div>
                  <div className="text-[11px]">Fin: <StatusBadge value={t.financial_bid_status} /></div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge value={t.status} />
                  {t.work_order_number && (
                    <div className="text-[11px] text-emerald-700 font-semibold mt-1">{t.work_order_number}</div>
                  )}
                </td>
                <td className="px-4 py-3">
                  {!t.project_id && canEdit && t.status !== 'REJECTED' && (
                    <button
                      onClick={() => {
                        setAwardTender(t);
                        setAwardForm({
                          ...awardForm,
                          workOrderNumber: `WO-2026-${Math.floor(100 + Math.random() * 899)}`,
                          contractAmount: t.quotation_amount,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                    >
                      <Award className="w-3.5 h-3.5" /> Award WO
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Register Tender Modal */}
      {showCreate && (
        <Modal
          title="Register New Government Tender"
          subtitle="Log tender details, quotation & EMD tracking"
          onClose={() => setShowCreate(false)}
          maxWidthClass="max-w-xl"
        >
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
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

            <div className="grid grid-cols-2 gap-3">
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
              <div className="grid grid-cols-3 gap-3">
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
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                  value={form.assignedManagerId}
                  onChange={(e) => setForm({ ...form, assignedManagerId: e.target.value })}
                  className="w-full px-3.5 py-2.5 pr-8 text-xs font-semibold text-[#141a16] bg-[#f9f8f5] border border-[#e7e6e1] rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4d3e]/25 focus:border-[#1a4d3e] transition"
                >
                  <option value="">Select Manager</option>
                  {users
                    .filter((u) => ['TENDER_MANAGER', 'SUPER_ADMIN'].includes(u.role))
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.full_name}</option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold text-[#71716d]">Requirements &amp; Eligibility</label>
                <select
                  onChange={(e) => e.target.value && setForm({ ...form, requirementsNotes: e.target.value })}
                  defaultValue=""
                  className="text-[10px] font-semibold text-[#141a16] border border-[#e7e6e1] rounded-full px-2.5 py-1 bg-[#f9f8f5]"
                >
                  <option value="" disabled>Insert preset...</option>
                  {NOTE_PRESETS.map((n, idx) => (
                    <option key={idx} value={n}>Preset {idx + 1}: {n.slice(0, 28)}...</option>
                  ))}
                </select>
              </div>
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
                Save Tender
              </button>
            </div>
          </form>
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
            <div className="grid grid-cols-2 gap-3">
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
            <div className="grid grid-cols-2 gap-3">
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
