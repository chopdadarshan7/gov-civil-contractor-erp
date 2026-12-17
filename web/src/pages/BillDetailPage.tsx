import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Download, Pencil, Printer } from 'lucide-react';
import { api, formatDate } from '../lib/api';

interface BillRecord {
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

interface ProjectRecord {
  id: string;
  work_order_number: string;
  name: string;
  site_location: string;
  category: string;
  client_department: string;
  contract_amount: string;
  financial_progress: string;
  project_manager_name: string | null;
}

interface CompanyProfile {
  name: string;
  tagline: string;
  address: string;
  gstin: string;
  pan: string;
  phone: string;
  email: string;
  bankDetails: string;
}

const COMPANY_STORAGE_KEY = 'civil_erp_company_profile_v1';

const DEFAULT_COMPANY: CompanyProfile = {
  name: 'RAJGOR INFRASTRUCTURE & CIVIL WORKS PVT. LTD.',
  tagline: 'Class-A Government Civil Contractor & Road Infrastructure Builders',
  address: 'Plot 14, Shivajinagar Commercial Complex, Pune, Maharashtra - 411005',
  gstin: '27AAACR4821K1Z9',
  pan: 'AAACR4821K',
  phone: '+91 98201 10001',
  email: 'billing@rajgorinfra.in',
  bankDetails: 'State Bank of India · Shivajinagar Br. · A/C: 30984512008 · IFSC: SBIN0000454',
};

function loadCompanyProfile(): CompanyProfile {
  try {
    const raw = localStorage.getItem(COMPANY_STORAGE_KEY);
    if (raw) return { ...DEFAULT_COMPANY, ...(JSON.parse(raw) as Partial<CompanyProfile>) };
  } catch {
    // fallback to default company letterhead
  }
  return DEFAULT_COMPANY;
}

function formatExactINR(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val);
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', rem ? twoDigits(rem) : ''].filter(Boolean).join(' ');
}

/** Converts an integer INR figure into formal Indian numbering words (Crore / Lakh / Thousand). */
export function amountToIndianWords(amount: number): string {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return 'Rupees Zero Only';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  const parts = [
    crore ? `${threeDigits(crore)} Crore` : '',
    lakh ? `${twoDigits(lakh)} Lakh` : '',
    thousand ? `${twoDigits(thousand)} Thousand` : '',
    rest ? threeDigits(rest) : '',
  ].filter(Boolean);
  return `Rupees ${parts.join(' ')} Only`;
}

export function BillDetailPage() {
  const { billId } = useParams();
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [company, setCompany] = useState<CompanyProfile>(loadCompanyProfile);
  const [editingCompany, setEditingCompany] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([api<BillRecord[]>('/finance/bills'), api<ProjectRecord[]>('/projects')])
      .then(([b, p]) => {
        setBills(b);
        setProjects(p);
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [billId]);

  const bill = useMemo(() => bills.find((b) => b.id === billId) || null, [bills, billId]);
  const project = useMemo(
    () => (bill ? projects.find((p) => p.id === bill.project_id) || null : null),
    [projects, bill]
  );
  const projectBills = useMemo(
    () => (bill ? bills.filter((b) => b.project_id === bill.project_id) : []),
    [bills, bill]
  );

  function saveCompany(e: React.FormEvent) {
    e.preventDefault();
    localStorage.setItem(COMPANY_STORAGE_KEY, JSON.stringify(company));
    setEditingCompany(false);
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-[#71716d]">Loading bill sheet...</div>;
  }

  if (error || !bill) {
    return (
      <div className="scandi-card p-8 text-center space-y-3">
        <div className="text-base font-bold text-[#141a16]">{error || 'Bill not found'}</div>
        <Link
          to="/finance"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141a16] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Finance &amp; Bills
        </Link>
      </div>
    );
  }

  const billAmount = Number(bill.amount || 0);
  const paidAmount = Number(bill.paid_amount || 0);
  const balanceAmount = Math.max(0, billAmount - paidAmount);
  const totalBilledAll = projectBills.reduce((acc, x) => acc + Number(x.amount || 0), 0);
  const totalPaidAll = projectBills.reduce((acc, x) => acc + Number(x.paid_amount || 0), 0);
  const totalBalanceAll = Math.max(0, totalBilledAll - totalPaidAll);

  function downloadPrintableHtml() {
    if (!bill) return;
    const txRows = projectBills
      .map((pb, idx) => {
        const amt = Number(pb.amount || 0);
        const paid = Number(pb.paid_amount || 0);
        const bal = Math.max(0, amt - paid);
        return `
        <tr style="${pb.id === bill.id ? 'background:#f5f5f5;font-weight:700;' : ''}">
          <td style="text-align:center">${idx + 1}</td>
          <td>${formatDate(pb.generated_date)}</td>
          <td>${pb.bill_number}${pb.id === bill.id ? ' *' : ''}</td>
          <td>${pb.bill_type.replace('_', ' ')}</td>
          <td>${pb.status}</td>
          <td style="text-align:right">${formatExactINR(amt)}</td>
          <td style="text-align:right">${formatExactINR(paid)}</td>
          <td style="text-align:right">${formatExactINR(bal)}</td>
        </tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${bill.bill_number} - Official Bill</title>
<style>
  @page { size: A4; margin: 10mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; margin: 0; padding: 20px; font-size: 12px; }
  .sheet { max-width: 800px; margin: 0 auto; border: 1.5px solid #111; }
  .titlebar { background: #111; color: #fff; padding: 8px 14px; display: flex; justify-content: space-between; font-weight: 700; font-size: 12px; letter-spacing: .06em; text-transform: uppercase; }
  .grid2 { display: table; width: 100%; border-bottom: 1px solid #111; table-layout: fixed; }
  .col60 { display: table-cell; width: 58%; padding: 12px 14px; border-right: 1px solid #111; vertical-align: top; }
  .col40 { display: table-cell; width: 42%; vertical-align: top; }
  .meta-row { display: table; width: 100%; border-bottom: 1px solid #ccc; }
  .meta-row:last-child { border-bottom: none; }
  .meta-k { display: table-cell; width: 44%; padding: 6px 10px; font-weight: 700; color: #444; background: #f8f8f8; border-right: 1px solid #ddd; font-size: 11px; }
  .meta-v { display: table-cell; padding: 6px 10px; font-weight: 700; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #f2f2f2; border-bottom: 1px solid #111; border-right: 1px solid #ccc; padding: 7px 9px; font-size: 11px; text-transform: uppercase; text-align: left; }
  td { border-bottom: 1px solid #ddd; border-right: 1px solid #ddd; padding: 7px 9px; font-size: 11.5px; }
  th:last-child, td:last-child { border-right: none; }
  .words { padding: 9px 14px; border-bottom: 1px solid #111; background: #fafafa; font-size: 11.5px; }
  .sec-hd { padding: 7px 14px; font-weight: 700; background: #f2f2f2; border-bottom: 1px solid #111; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; }
  .foot { display: table; width: 100%; }
  .foot-l { display: table-cell; width: 58%; padding: 12px 14px; border-right: 1px solid #111; vertical-align: top; font-size: 11px; }
  .foot-r { display: table-cell; width: 42%; padding: 12px 14px; text-align: right; vertical-align: bottom; font-size: 11px; height: 90px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="titlebar">
      <span>${bill.bill_type === 'FINAL_BILL' ? 'Final Contract Bill / Invoice' : 'Running Account (RA) Bill / Tax Invoice'}</span>
      <span>Original For Recipient</span>
    </div>
    <div class="grid2">
      <div class="col60">
        <div style="font-size:16px;font-weight:800;letter-spacing:.02em;">${company.name}</div>
        <div style="font-size:11px;color:#444;margin-top:2px;">${company.tagline}</div>
        <div style="margin-top:8px;line-height:1.45;">
          <div>${company.address}</div>
          <div><strong>GSTIN:</strong> ${company.gstin} &nbsp;|&nbsp; <strong>PAN:</strong> ${company.pan}</div>
          <div><strong>Phone:</strong> ${company.phone} &nbsp;|&nbsp; <strong>Email:</strong> ${company.email}</div>
        </div>
      </div>
      <div class="col40">
        <div class="meta-row"><span class="meta-k">Bill / Invoice No.</span><span class="meta-v">${bill.bill_number}</span></div>
        <div class="meta-row"><span class="meta-k">Bill Date</span><span class="meta-v">${formatDate(bill.generated_date)}</span></div>
        <div class="meta-row"><span class="meta-k">Work Order No.</span><span class="meta-v">${bill.work_order_number}</span></div>
        <div class="meta-row"><span class="meta-k">Bill Type</span><span class="meta-v">${bill.bill_type.replace('_', ' ')}</span></div>
        <div class="meta-row"><span class="meta-k">Payment Status</span><span class="meta-v">${bill.status}</span></div>
      </div>
    </div>
    <div class="grid2">
      <div class="col60">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#555;">Billed To (Department / Client)</div>
        <div style="font-size:13px;font-weight:700;margin-top:3px;">${project?.client_department || 'Government Works Department'}</div>
        <div style="margin-top:3px;">Site Location: <strong>${project?.site_location || '—'}</strong></div>
      </div>
      <div class="col40" style="padding:10px 14px;">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#555;">Project / Contract Details</div>
        <div style="font-weight:700;margin-top:3px;">${bill.project_name}</div>
        <div style="margin-top:3px;">Contract Value: <strong>${project ? formatExactINR(Number(project.contract_amount || 0)) : '—'}</strong></div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:42px;text-align:center;">Sr.</th>
          <th>Work Particulars</th>
          <th style="width:85px;">SAC Code</th>
          <th style="width:130px;text-align:right;">Bill Amount (₹)</th>
          <th style="width:130px;text-align:right;">Received (₹)</th>
          <th style="width:130px;text-align:right;">Balance Due (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:center;">1</td>
          <td><strong>${bill.bill_type.replace('_', ' ')} — ${bill.project_name}</strong><br/><span style="color:#555;">Against Work Order ${bill.work_order_number} (Bill Ref: ${bill.bill_number})</span></td>
          <td>9954</td>
          <td style="text-align:right;font-weight:700;">${formatExactINR(billAmount)}</td>
          <td style="text-align:right;font-weight:700;">${formatExactINR(paidAmount)}</td>
          <td style="text-align:right;font-weight:700;">${formatExactINR(balanceAmount)}</td>
        </tr>
        <tr style="background:#f8f8f8;font-weight:800;">
          <td colspan="3" style="text-align:right;">NET CURRENT BILL TOTAL</td>
          <td style="text-align:right;">${formatExactINR(billAmount)}</td>
          <td style="text-align:right;">${formatExactINR(paidAmount)}</td>
          <td style="text-align:right;">${formatExactINR(balanceAmount)}</td>
        </tr>
      </tbody>
    </table>
    <div class="words"><strong>Amount in Words:</strong> ${amountToIndianWords(billAmount)}</div>
    <div class="sec-hd">Work Order Payment &amp; Bill Transactions (${bill.work_order_number})</div>
    <table>
      <thead>
        <tr>
          <th style="width:38px;text-align:center;">#</th>
          <th>Date</th>
          <th>Bill / Ref No.</th>
          <th>Type</th>
          <th>Status</th>
          <th style="text-align:right;">Billed (₹)</th>
          <th style="text-align:right;">Paid (₹)</th>
          <th style="text-align:right;">Balance (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${txRows}
        <tr style="background:#f2f2f2;font-weight:800;">
          <td colspan="5" style="text-align:right;">CUMULATIVE WORK ORDER TOTAL</td>
          <td style="text-align:right;">${formatExactINR(totalBilledAll)}</td>
          <td style="text-align:right;">${formatExactINR(totalPaidAll)}</td>
          <td style="text-align:right;">${formatExactINR(totalBalanceAll)}</td>
        </tr>
      </tbody>
    </table>
    <div class="foot">
      <div class="foot-l">
        <div><strong>Bank &amp; Remittance Details:</strong> ${company.bankDetails}</div>
        <div style="margin-top:6px;color:#444;"><strong>Declaration:</strong> Certified that the work billed above has been executed in accordance with approved specifications and Measurement Book records.</div>
      </div>
      <div class="foot-r">
        <div style="font-weight:700;">For ${company.name}</div>
        <div style="margin-top:44px;border-top:1px solid #333;display:inline-block;padding-top:4px;min-width:170px;">Authorised Signatory</div>
      </div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bill.bill_number}-bill.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3 pb-8 max-w-[860px] mx-auto print:max-w-none print:p-0">
      {/* Toolbar (Never printed) */}
      <div className="print:hidden scandi-card p-3 flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/finance"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-bold text-[#141a16] transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Bills
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditingCompany((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-bold text-[#141a16] transition"
          >
            <Pencil className="w-3.5 h-3.5" /> {editingCompany ? 'Close Company Edit' : 'Company Details'}
          </button>
          <button
            type="button"
            onClick={downloadPrintableHtml}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-xs font-bold text-[#141a16] transition"
          >
            <Download className="w-4 h-4" /> Download Bill
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141a16] hover:bg-[#1a4d3e] text-white text-xs font-bold transition"
          >
            <Printer className="w-4 h-4" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Optional Company Letterhead Editor (Hidden on print) */}
      {editingCompany && (
        <form onSubmit={saveCompany} className="print:hidden scandi-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2 flex items-center gap-2 font-bold text-[#141a16]">
            <Building2 className="w-4 h-4 text-[#1a4d3e]" /> Company Letterhead &amp; Bank Details (Saved for Print)
          </div>
          <input
            value={company.name}
            onChange={(e) => setCompany({ ...company, name: e.target.value })}
            placeholder="Company Name"
            required
            className="px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5] font-semibold"
          />
          <input
            value={company.tagline}
            onChange={(e) => setCompany({ ...company, tagline: e.target.value })}
            placeholder="Registration / Tagline"
            className="px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5]"
          />
          <input
            value={company.address}
            onChange={(e) => setCompany({ ...company, address: e.target.value })}
            placeholder="Registered Office Address"
            className="sm:col-span-2 px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5]"
          />
          <input
            value={company.gstin}
            onChange={(e) => setCompany({ ...company, gstin: e.target.value })}
            placeholder="GSTIN"
            className="px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5]"
          />
          <input
            value={company.pan}
            onChange={(e) => setCompany({ ...company, pan: e.target.value })}
            placeholder="PAN"
            className="px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5]"
          />
          <input
            value={company.phone}
            onChange={(e) => setCompany({ ...company, phone: e.target.value })}
            placeholder="Phone"
            className="px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5]"
          />
          <input
            value={company.email}
            onChange={(e) => setCompany({ ...company, email: e.target.value })}
            placeholder="Billing Email"
            className="px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5]"
          />
          <input
            value={company.bankDetails}
            onChange={(e) => setCompany({ ...company, bankDetails: e.target.value })}
            placeholder="Bank Name · A/C · IFSC"
            className="sm:col-span-2 px-3 py-2 border border-[#e7e6e1] rounded-xl bg-[#f9f8f5]"
          />
          <div className="sm:col-span-2 flex justify-end">
            <button type="submit" className="px-4 py-1.5 rounded-full bg-[#1a4d3e] text-white font-bold">
              Save Company Header
            </button>
          </div>
        </form>
      )}

      {/* Official Print-Ready A4 Paper Bill Sheet */}
      <div className="bg-white text-[#111111] border-2 border-[#141a16] shadow-sm print:shadow-none text-xs leading-normal">
        {/* Top Bill Classification Strip */}
        <div className="bg-[#141a16] text-white px-4 py-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
          <span>
            {bill.bill_type === 'FINAL_BILL'
              ? 'Final Contract Bill / Tax Invoice'
              : 'Running Account (RA) Bill / Tax Invoice'}
          </span>
          <span>Original For Recipient</span>
        </div>

        {/* Company Letterhead + Invoice Reference Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 border-b border-[#141a16]">
          <div className="md:col-span-7 p-4 md:border-r border-b md:border-b-0 border-[#141a16] space-y-1">
            <div className="text-base sm:text-lg font-extrabold tracking-tight text-[#111111]">
              {company.name}
            </div>
            <div className="text-[11px] font-semibold text-[#444444]">{company.tagline}</div>
            <div className="pt-1.5 text-xs text-[#222222] space-y-0.5">
              <div>{company.address}</div>
              <div>
                <strong>GSTIN:</strong> {company.gstin} <span className="mx-1.5">|</span> <strong>PAN:</strong>{' '}
                {company.pan}
              </div>
              <div>
                <strong>Phone:</strong> {company.phone} <span className="mx-1.5">|</span> <strong>Email:</strong>{' '}
                {company.email}
              </div>
            </div>
          </div>

          <div className="md:col-span-5 divide-y divide-[#d4d4d4] text-xs">
            <div className="grid grid-cols-12">
              <div className="col-span-5 px-3 py-1.5 bg-[#f7f7f5] font-bold text-[#444444] border-r border-[#d4d4d4]">
                Bill / Invoice No.
              </div>
              <div className="col-span-7 px-3 py-1.5 font-extrabold text-[#111111]">{bill.bill_number}</div>
            </div>
            <div className="grid grid-cols-12">
              <div className="col-span-5 px-3 py-1.5 bg-[#f7f7f5] font-bold text-[#444444] border-r border-[#d4d4d4]">
                Bill Date
              </div>
              <div className="col-span-7 px-3 py-1.5 font-bold">{formatDate(bill.generated_date)}</div>
            </div>
            <div className="grid grid-cols-12">
              <div className="col-span-5 px-3 py-1.5 bg-[#f7f7f5] font-bold text-[#444444] border-r border-[#d4d4d4]">
                Work Order No.
              </div>
              <div className="col-span-7 px-3 py-1.5 font-bold">{bill.work_order_number}</div>
            </div>
            <div className="grid grid-cols-12">
              <div className="col-span-5 px-3 py-1.5 bg-[#f7f7f5] font-bold text-[#444444] border-r border-[#d4d4d4]">
                Bill Type
              </div>
              <div className="col-span-7 px-3 py-1.5 font-bold">{bill.bill_type.replace('_', ' ')}</div>
            </div>
            <div className="grid grid-cols-12">
              <div className="col-span-5 px-3 py-1.5 bg-[#f7f7f5] font-bold text-[#444444] border-r border-[#d4d4d4]">
                Payment Status
              </div>
              <div className="col-span-7 px-3 py-1.5 font-extrabold uppercase">{bill.status}</div>
            </div>
          </div>
        </div>

        {/* Client / Department + Contract Block */}
        <div className="grid grid-cols-1 md:grid-cols-12 border-b border-[#141a16]">
          <div className="md:col-span-7 p-3.5 md:border-r border-b md:border-b-0 border-[#141a16] space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#555555]">
              Billed To (Client / Department)
            </div>
            <div className="text-sm font-bold text-[#111111]">
              {project?.client_department || 'Government Public Works Department'}
            </div>
            <div className="text-xs text-[#333333]">
              Site Location: <strong>{project?.site_location || '—'}</strong>
              {project?.project_manager_name ? (
                <>
                  {' '}
                  · Site In-Charge: <strong>{project.project_manager_name}</strong>
                </>
              ) : null}
            </div>
          </div>
          <div className="md:col-span-5 p-3.5 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#555555]">
              Work / Contract Particulars
            </div>
            <div className="text-xs font-bold text-[#111111]">{bill.project_name}</div>
            <div className="text-xs text-[#333333]">
              Contract Value:{' '}
              <strong>{project ? formatExactINR(Number(project.contract_amount || 0)) : '—'}</strong>
            </div>
          </div>
        </div>

        {/* Main Itemized Bill Amount Table */}
        <div className="overflow-x-auto border-b border-[#141a16]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#f2f2ef] border-b border-[#141a16] text-[11px] uppercase">
                <th className="px-3 py-2 border-r border-[#cccccc] w-10 text-center">Sr.</th>
                <th className="px-3 py-2 border-r border-[#cccccc]">Particulars / Work Description</th>
                <th className="px-3 py-2 border-r border-[#cccccc] w-20 text-center">SAC</th>
                <th className="px-3 py-2 border-r border-[#cccccc] w-32 text-right">Bill Amount (₹)</th>
                <th className="px-3 py-2 border-r border-[#cccccc] w-32 text-right">Paid (₹)</th>
                <th className="px-3 py-2 w-32 text-right">Balance Due (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d4d4d4]">
              <tr>
                <td className="px-3 py-3 border-r border-[#d4d4d4] text-center font-semibold">1</td>
                <td className="px-3 py-3 border-r border-[#d4d4d4]">
                  <div className="font-bold text-[#111111]">
                    {bill.bill_type.replace('_', ' ')} — {bill.project_name}
                  </div>
                  <div className="text-[11px] text-[#444444] mt-0.5">
                    Work Order: {bill.work_order_number} · Bill Reference: {bill.bill_number}
                  </div>
                </td>
                <td className="px-3 py-3 border-r border-[#d4d4d4] text-center">9954</td>
                <td className="px-3 py-3 border-r border-[#d4d4d4] text-right font-bold">
                  {formatExactINR(billAmount)}
                </td>
                <td className="px-3 py-3 border-r border-[#d4d4d4] text-right font-bold text-[#1a4d3e]">
                  {formatExactINR(paidAmount)}
                </td>
                <td className="px-3 py-3 text-right font-bold">
                  {formatExactINR(balanceAmount)}
                </td>
              </tr>
              <tr className="bg-[#f7f7f5] font-extrabold text-xs">
                <td colSpan={3} className="px-3 py-2.5 border-r border-[#d4d4d4] text-right uppercase">
                  Current Bill Total
                </td>
                <td className="px-3 py-2.5 border-r border-[#d4d4d4] text-right">{formatExactINR(billAmount)}</td>
                <td className="px-3 py-2.5 border-r border-[#d4d4d4] text-right text-[#1a4d3e]">
                  {formatExactINR(paidAmount)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right ${
                    balanceAmount > 0 ? 'text-[#991b1b]' : 'text-[#1a4d3e]'
                  }`}
                >
                  {formatExactINR(balanceAmount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Amount in Words */}
        <div className="px-4 py-2.5 border-b border-[#141a16] bg-[#fafaf8] text-xs">
          <strong>Amount in Words:</strong> {amountToIndianWords(billAmount)}
        </div>

        {/* All Work Order Bill Transactions Ledger */}
        <div className="border-b border-[#141a16]">
          <div className="px-4 py-2 bg-[#f2f2ef] border-b border-[#141a16] text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
            Payment &amp; Bill Transactions Ledger ({bill.work_order_number})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#fafaf8] border-b border-[#d4d4d4] text-[11px] uppercase text-[#444444]">
                  <th className="px-3 py-2 border-r border-[#d4d4d4] w-10 text-center">#</th>
                  <th className="px-3 py-2 border-r border-[#d4d4d4]">Date</th>
                  <th className="px-3 py-2 border-r border-[#d4d4d4]">Bill / Transaction Ref</th>
                  <th className="px-3 py-2 border-r border-[#d4d4d4]">Type</th>
                  <th className="px-3 py-2 border-r border-[#d4d4d4]">Status</th>
                  <th className="px-3 py-2 border-r border-[#d4d4d4] text-right">Billed (₹)</th>
                  <th className="px-3 py-2 border-r border-[#d4d4d4] text-right">Paid (₹)</th>
                  <th className="px-3 py-2 text-right">Balance (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e2df]">
                {projectBills.map((pb, idx) => {
                  const amt = Number(pb.amount || 0);
                  const paid = Number(pb.paid_amount || 0);
                  const bal = Math.max(0, amt - paid);
                  const isCurrent = pb.id === bill.id;
                  return (
                    <tr key={pb.id} className={isCurrent ? 'bg-[#f4f3ef] font-bold' : ''}>
                      <td className="px-3 py-2 border-r border-[#d4d4d4] text-center">{idx + 1}</td>
                      <td className="px-3 py-2 border-r border-[#d4d4d4] whitespace-nowrap">
                        {formatDate(pb.generated_date)}
                      </td>
                      <td className="px-3 py-2 border-r border-[#d4d4d4]">
                        {isCurrent ? (
                          <span>{pb.bill_number} (Current)</span>
                        ) : (
                          <Link to={`/finance/bills/${pb.id}`} className="underline hover:text-[#1a4d3e] print:no-underline">
                            {pb.bill_number}
                          </Link>
                        )}
                      </td>
                      <td className="px-3 py-2 border-r border-[#d4d4d4]">{pb.bill_type.replace('_', ' ')}</td>
                      <td className="px-3 py-2 border-r border-[#d4d4d4]">{pb.status}</td>
                      <td className="px-3 py-2 border-r border-[#d4d4d4] text-right">{formatExactINR(amt)}</td>
                      <td className="px-3 py-2 border-r border-[#d4d4d4] text-right">{formatExactINR(paid)}</td>
                      <td className="px-3 py-2 text-right">{formatExactINR(bal)}</td>
                    </tr>
                  );
                })}
                <tr className="bg-[#f2f2ef] font-extrabold border-t border-[#141a16]">
                  <td colSpan={5} className="px-3 py-2 border-r border-[#d4d4d4] text-right uppercase">
                    Cumulative Work Order Total
                  </td>
                  <td className="px-3 py-2 border-r border-[#d4d4d4] text-right">{formatExactINR(totalBilledAll)}</td>
                  <td className="px-3 py-2 border-r border-[#d4d4d4] text-right text-[#1a4d3e]">
                    {formatExactINR(totalPaidAll)}
                  </td>
                  <td className="px-3 py-2 text-right">{formatExactINR(totalBalanceAll)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Bank Details + Declaration + Signature Block */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-7 p-4 md:border-r border-b md:border-b-0 border-[#141a16] space-y-2 text-[11px]">
            <div>
              <strong>Bank &amp; Remittance Details:</strong>
              <div className="text-[#222222] mt-0.5">{company.bankDetails}</div>
            </div>
            <div className="text-[#444444]">
              <strong>Declaration:</strong> Certified that the work billed above has been executed in accordance with
              contract terms, technical specifications, and Measurement Book (MB) records.
            </div>
          </div>
          <div className="md:col-span-5 p-4 flex flex-col justify-between min-h-[115px] text-right text-xs">
            <div className="font-bold text-[#111111]">For {company.name}</div>
            <div className="mt-10 pt-1 border-t border-[#444444] inline-block ml-auto min-w-[180px] text-[11px] font-semibold text-[#333333]">
              Authorised Signatory
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
