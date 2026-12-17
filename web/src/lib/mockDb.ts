export type UserRole =
  | 'SUPER_ADMIN'
  | 'TENDER_MANAGER'
  | 'ACCOUNTANT'
  | 'PROJECT_MANAGER'
  | 'SITE_MANAGER'
  | 'SITE_STAFF';

export interface DemoUser {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  assigned_project_id?: string | null;
  assigned_site_label?: string | null;
}

const DEFAULT_CHECKLIST_TITLES = [
  'Signed Contract Agreement & Stamp Duty',
  'Performance Bank Guarantee (PBG) Submission',
  'Workmen Compensation & CAR Insurance Policy',
  'Labour License & BOCW Registration',
  'EPF & ESIC Site Compliance Certificate',
  'Site Handover & Zero-Level Survey Sign-off',
  'Quality Control Lab & Mix Design Approval',
  'Safety & PPE Compliance Audit',
  'Traffic Diversion & Utility Shifting NOC',
  'Monthly Progress & Measurement Book (MB) Verification',
  'Royalty Clearance & Quarry Permits',
  'Final Bill Submission & Reconciliation',
  'Completion Certificate & Defect Liability Sign-off',
];

const SITE_STAFF_ACCOUNTS: DemoUser[] = [
  { id: 'u-site-1', full_name: 'Ramesh Yadav', email: 'site.001@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10101', assigned_project_id: 'prj-1', assigned_site_label: 'WO-2026-001 · Pune' },
  { id: 'u-site-2', full_name: 'Kiran Verma', email: 'site.002@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10102', assigned_project_id: 'prj-2', assigned_site_label: 'WO-2026-002 · Nashik' },
  { id: 'u-site-3', full_name: 'Sanjay Pawar', email: 'site.003@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10103', assigned_project_id: 'prj-3', assigned_site_label: 'WO-2026-003 · Nagpur' },
  { id: 'u-site-4', full_name: 'Deepak Mane', email: 'site.004@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10104', assigned_project_id: 'prj-4', assigned_site_label: 'WO-2026-004 · Thane' },
  { id: 'u-site-5', full_name: 'Nitin More', email: 'site.005@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10105', assigned_project_id: 'prj-5', assigned_site_label: 'WO-2026-005 · Aurangabad' },
  { id: 'u-site-6', full_name: 'Ganesh Kadam', email: 'site.006@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10106', assigned_project_id: 'prj-6', assigned_site_label: 'WO-2026-006 · Kolhapur' },
  { id: 'u-site-7', full_name: 'Rahul Bhosale', email: 'site.007@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10107', assigned_project_id: 'prj-7', assigned_site_label: 'WO-2026-007 · Solapur' },
  { id: 'u-site-8', full_name: 'Santosh Kale', email: 'site.008@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10108', assigned_project_id: 'prj-8', assigned_site_label: 'WO-2026-008 · Satara' },
  { id: 'u-site-9', full_name: 'Vinod Gaikwad', email: 'site.009@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10109', assigned_project_id: 'prj-9', assigned_site_label: 'WO-2026-009 · Pune' },
  { id: 'u-site-10', full_name: 'Ashok Sawant', email: 'site.010@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10110', assigned_project_id: 'prj-10', assigned_site_label: 'WO-2026-010 · Nashik' },
  { id: 'u-site-11', full_name: 'Manoj Deshpande', email: 'site.011@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10111', assigned_project_id: 'prj-11', assigned_site_label: 'WO-2026-011 · Nagpur' },
  { id: 'u-site-12', full_name: 'Sunil Salunkhe', email: 'site.012@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10112', assigned_project_id: 'prj-12', assigned_site_label: 'WO-2026-012 · Thane' },
];

const SITE_MANAGER_ACCOUNTS: DemoUser[] = [
  { id: 'u-sm-1', full_name: 'Harish Deshmukh', email: 'site.manager@civilerp.gov.in', role: 'SITE_MANAGER', phone: '+91 98201 10006' },
];

const USERS: DemoUser[] = [
  { id: 'u-1', full_name: 'Mahesh Rajgor', email: 'owner@civilerp.gov.in', role: 'SUPER_ADMIN', phone: '+91 98201 10001' },
  { id: 'u-2', full_name: 'Anita Kulkarni', email: 'tender@civilerp.gov.in', role: 'TENDER_MANAGER', phone: '+91 98201 10002' },
  { id: 'u-3', full_name: 'Vikram Joshi', email: 'accounts@civilerp.gov.in', role: 'ACCOUNTANT', phone: '+91 98201 10003' },
  { id: 'u-4', full_name: 'Suresh Patil', email: 'pm.west@civilerp.gov.in', role: 'PROJECT_MANAGER', phone: '+91 98201 10004' },
  { id: 'u-5', full_name: 'Meera Nair', email: 'pm.central@civilerp.gov.in', role: 'PROJECT_MANAGER', phone: '+91 98201 10005' },
  ...SITE_MANAGER_ACCOUNTS,
  ...SITE_STAFF_ACCOUNTS,
];

export interface LocalDb {
  users: DemoUser[];
  tenders: Array<{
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
    assigned_manager_id: string | null;
    assigned_manager_name: string | null;
    assigned_by_name?: string | null;
    total_expenses: string;
    requirements_notes?: string;
    project_id: string | null;
    project_manager_id?: string | null;
    project_manager_name?: string | null;
    work_order_number: string | null;
    created_at: string;
  }>;
  projects: Array<{
    id: string;
    tender_id: string | null;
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
    project_manager_id: string | null;
    project_manager_name: string | null;
    assigned_staff_ids: string[];
    created_at: string;
  }>;
  checklists: Array<{
    id: string;
    project_id: string;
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
    project_id: string;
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
    project_id: string;
    month_index: number;
    month_label: string;
    target_amount: string;
    actual_amount: string;
    target_physical_pct: string;
    actual_physical_pct: string;
  }>;
  bills: Array<{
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
  }>;
  expenses: Array<{
    id: string;
    project_id: string;
    work_order_number: string;
    project_name: string;
    category: string;
    vendor_name: string | null;
    description: string;
    amount: string;
    expense_date: string;
  }>;
  employees: Array<{
    id: string;
    user_id?: string;
    employee_code: string;
    full_name: string;
    designation: string;
    phone: string;
    daily_wage: number;
    assigned_project_id: string | null;
    project_name: string | null;
    work_order_number: string | null;
  }>;
  attendance: Array<{
    id: string;
    employee_id: string;
    project_id: string;
    attendance_date: string;
    status: string;
    check_in_time: string | null;
  }>;
  attendanceSubmissions: Array<{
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
  }>;
  documents: Array<{
    id: string;
    entity_type: string;
    entity_id: string;
    doc_type: string;
    file_name: string;
    created_at: string;
    uploaded_by_name: string | null;
    data_url?: string;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    severity: string;
    is_read: boolean;
    link?: string;
    target_roles?: UserRole[];
    target_user_ids?: string[];
    project_id?: string;
    read_by_user_ids?: string[];
  }>;
  auditLogs: Array<{
    id: string;
    actor_name: string | null;
    action: string;
    entity_type: string;
    details: Record<string, unknown> | null;
    created_at: string;
  }>;
}

const STORAGE_KEY = 'civil_erp_standalone_db_v3';
const LEGACY_KEYS = ['civil_erp_standalone_db_v2', 'civil_erp_clean_db_v1'];

function isoOffset(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function seedPreviousMonthAttendance(
  employees: LocalDb['employees'],
  attendance: LocalDb['attendance'],
  todayStr: string
): boolean {
  const monthPrefix = todayStr.slice(0, 7);
  const todayDay = Number(todayStr.slice(8, 10));
  const [y, m] = monthPrefix.split('-').map(Number);
  let changed = false;

  employees.forEach((emp, idx) => {
    if (!emp.assigned_project_id) return;
    const monthCount = attendance.filter(
      (a) => a.employee_id === emp.id && a.attendance_date.startsWith(monthPrefix)
    ).length;
    if (monthCount > 1) return;

    for (let day = 1; day < todayDay; day++) {
      const dateStr = `${monthPrefix}-${String(day).padStart(2, '0')}`;
      const weekday = new Date(y, m - 1, day).getDay();
      if (weekday === 0) continue; // skip Sundays
      if (attendance.some((a) => a.employee_id === emp.id && a.attendance_date === dateStr)) continue;
      const roll = (idx + day * 3) % 14;
      const status = roll === 0 ? 'ABSENT' : roll === 5 ? 'HALF_DAY' : roll === 11 ? 'LEAVE' : 'PRESENT';
      attendance.push({
        id: `att-hist-${emp.id}-${dateStr}`,
        employee_id: emp.id,
        project_id: emp.assigned_project_id,
        attendance_date: dateStr,
        status,
        check_in_time: status === 'ABSENT' || status === 'LEAVE' ? null : '08:45 AM',
      });
      changed = true;
    }
  });
  return changed;
}

function createInitialDb(): LocalDb {
  const categories = ['ROAD', 'DRAINAGE', 'BUILDING', 'INFRASTRUCTURE'];
  const departments = [
    'Public Works Department (PWD)',
    'National Highways Authority (NHAI)',
    'Pune Municipal Corporation',
    'Maharashtra Jeevan Pradhikaran',
    'Smart City Mission Corp',
    'State Irrigation Department',
  ];
  const locations = ['Pune', 'Nashik', 'Nagpur', 'Thane', 'Aurangabad', 'Kolhapur', 'Solapur', 'Satara'];
  const tenderStatuses = [
    'WON', 'WON', 'WON', 'WON', 'WON', 'WON', 'WON', 'WON', 'WON', 'WON', 'WON', 'WON',
    'SUBMITTED', 'SUBMITTED', 'TECHNICAL_OPENED', 'TECHNICAL_OPENED', 'FINANCIAL_OPENED',
    'FINANCIAL_OPENED', 'DRAFT', 'DRAFT', 'REJECTED', 'REJECTED', 'REJECTED', 'SUBMITTED',
  ];
  const emdStatuses = [
    'PAID', 'PAID', 'PAID', 'PAID', 'PAID', 'PAID', 'PAID', 'PAID', 'PAID', 'PAID', 'PAID', 'PAID',
    'PAID', 'PENDING', 'PAID', 'REFUND_REQUESTED', 'PAID', 'PAID', 'PENDING', 'PENDING',
    'REFUND_REQUESTED', 'REFUND_REQUESTED', 'REFUNDED', 'PAID',
  ];
  const tenderTitles = [
    'NH-48 Six-Lane Strengthening & Drainage Works',
    'Ring Road Stormwater Drainage Network Phase II',
    'District Civil Hospital Annex Building Construction',
    'Smart City Integrated Utility Duct & Roadway',
    'State Highway SH-27 Widening & Culvert Upgrade',
    'Municipal Underground Sewerage & STP Civil Works',
    'Government Polytechnic Academic Block & Hostel',
    'MIDC Industrial Estate Concrete Road & Drain',
    'Riverfront Retaining Wall & Flood Protection',
    'Taluka Court Complex & Judicial Quarters',
    'Expressway Approach Flyover & Service Road',
    'Water Supply Overhead Tank & Distribution Line',
    'Outer Bypass Four-Lane Asphalt Resurfacing',
    'Sub-District Primary Health Center Buildings',
    'Railway Overbridge Approach Ramp & Box Culvert',
    'Urban Storm Drain Desilting & RCC Lining',
    'Collectorate Administrative Building Renovation',
    'Rural Connectivity PMGSY Package IV Roads',
    'Bus Rapid Transit Corridor Concrete Pavement',
    'Irrigation Canal Lining & Inspection Road',
    'Municipal Solid Waste Transfer Station Civil',
    'Metro Feeder Road & Pedestrian Plaza Works',
    'Agricultural Market Yard Shed & Internal Roads',
    'Regional Sports Complex Stadium & Track',
  ];

  const projectConfigs = [
    { idx: 0, wo: 'WO-2026-001', amt: 180000000, dur: 12, phys: 68, fin: 62, status: 'ACTIVE', pm: 'u-4', green: true },
    { idx: 1, wo: 'WO-2026-002', amt: 92000000, dur: 10, phys: 54, fin: 48, status: 'ACTIVE', pm: 'u-4', green: false },
    { idx: 2, wo: 'WO-2026-003', amt: 145000000, dur: 18, phys: 42, fin: 38, status: 'DELAYED', pm: 'u-5', green: false },
    { idx: 3, wo: 'WO-2026-004', amt: 110000000, dur: 12, phys: 81, fin: 78, status: 'ACTIVE', pm: 'u-4', green: true },
    { idx: 4, wo: 'WO-2026-005', amt: 76000000, dur: 9, phys: 95, fin: 90, status: 'COMPLETED', pm: 'u-5', green: true },
    { idx: 5, wo: 'WO-2026-006', amt: 128000000, dur: 14, phys: 35, fin: 30, status: 'DELAYED', pm: 'u-5', green: false },
    { idx: 6, wo: 'WO-2026-007', amt: 88000000, dur: 12, phys: 60, fin: 55, status: 'ACTIVE', pm: 'u-4', green: true },
    { idx: 7, wo: 'WO-2026-008', amt: 64000000, dur: 8, phys: 72, fin: 66, status: 'ACTIVE', pm: 'u-4', green: false },
    { idx: 8, wo: 'WO-2026-009', amt: 105000000, dur: 15, phys: 48, fin: 44, status: 'ACTIVE', pm: 'u-5', green: true },
    { idx: 9, wo: 'WO-2026-010', amt: 132000000, dur: 16, phys: 29, fin: 25, status: 'ACTIVE', pm: 'u-5', green: false },
    { idx: 10, wo: 'WO-2026-011', amt: 154000000, dur: 18, phys: 51, fin: 47, status: 'ACTIVE', pm: 'u-4', green: true },
    { idx: 11, wo: 'WO-2026-012', amt: 52000000, dur: 6, phys: 88, fin: 84, status: 'ACTIVE', pm: 'u-5', green: false },
  ];

  const tenders: LocalDb['tenders'] = [];
  for (let i = 0; i < 24; i++) {
    const estVal = i === 0 ? 185000000 : (45 + ((i * 17) % 140)) * 1000000;
    const quotVal = i === 0 ? 180000000 : Math.round(estVal * 0.96);
    const emdAmt = Math.round(estVal * 0.02);
    const st = tenderStatuses[i];
    const subDays = i < 12 ? -120 + i * 5 : 10 + (i - 12) * 4;
    const pmId = i < 12 ? projectConfigs[i].pm : null;
    const pmName = pmId ? USERS.find((u) => u.id === pmId)?.full_name || null : null;
    tenders.push({
      id: `tnd-${i + 1}`,
      tender_number: `TND-2026-${String(i + 1).padStart(3, '0')}`,
      title: tenderTitles[i],
      department: departments[i % departments.length],
      category: categories[i % categories.length],
      location: locations[i % locations.length],
      estimated_value: String(estVal),
      quotation_amount: String(quotVal),
      emd_amount: String(emdAmt),
      emd_number: `EMD-DD-2026-${String(i + 101)}`,
      emd_status: emdStatuses[i],
      submission_deadline: isoOffset(subDays),
      technical_bid_status: ['TECHNICAL_OPENED', 'FINANCIAL_OPENED', 'WON'].includes(st) ? 'QUALIFIED' : 'PENDING',
      financial_bid_status: st === 'WON' ? 'L1_LOWEST' : st === 'REJECTED' ? 'NOT_L1' : 'PENDING',
      status: st,
      assigned_manager_id: 'u-2',
      assigned_manager_name: 'Anita Kulkarni',
      assigned_by_name: 'Mahesh Rajgor',
      total_expenses: i < 8 ? String(25000 + i * 5000) : '0',
      project_id: i < 12 ? `prj-${i + 1}` : null,
      project_manager_id: pmId,
      project_manager_name: pmName,
      work_order_number: i < 12 ? `WO-2026-${String(i + 1).padStart(3, '0')}` : null,
      created_at: new Date(Date.now() - (24 - i) * 86400000).toISOString(),
    });
  }

  const projects: LocalDb['projects'] = [];
  const checklists: LocalDb['checklists'] = [];
  const dailyUpdates: LocalDb['dailyUpdates'] = [];
  const monthlyTargets: LocalDb['monthlyTargets'] = [];
  const bills: LocalDb['bills'] = [];
  const expenses: LocalDb['expenses'] = [];

  for (const pc of projectConfigs) {
    const i = pc.idx;
    const pid = `prj-${i + 1}`;
    const pmUser = USERS.find((u) => u.id === pc.pm)!;
    const staffId = `u-site-${i + 1}`;

    projects.push({
      id: pid,
      tender_id: `tnd-${i + 1}`,
      work_order_number: pc.wo,
      name: tenderTitles[i],
      site_location: locations[i % locations.length],
      category: categories[i % categories.length],
      client_department: departments[i % departments.length],
      contract_amount: String(pc.amt),
      duration_months: pc.dur,
      start_date: isoOffset(-180),
      completion_deadline: isoOffset(pc.dur * 30 - 180),
      physical_progress: String(pc.phys),
      financial_progress: String(pc.fin),
      status: pc.status,
      completion_certificate_status: pc.status === 'COMPLETED' ? 'ISSUED' : 'PENDING',
      project_manager_id: pc.pm,
      project_manager_name: pmUser.full_name,
      assigned_staff_ids: [pc.pm, staffId],
      created_at: new Date(Date.now() - (12 - i) * 86400000).toISOString(),
    });

    DEFAULT_CHECKLIST_TITLES.forEach((title, c) => {
      const done = pc.green ? true : c < 10;
      const assignee = c % 2 === 0 ? USERS[3] : USERS[2];
      checklists.push({
        id: `chk-${pid}-${c + 1}`,
        project_id: pid,
        title,
        category: c < 2 || c === 5 || c === 8 || c === 9 ? 'CONTRACT' : c >= 11 ? 'CLOSURE' : 'COMPLIANCE',
        is_required: c !== 8,
        status: done ? 'COMPLETED' : 'PENDING',
        assigned_to: assignee.id,
        assignee_name: assignee.full_name,
        due_date: isoOffset(15),
      });
    });

    const monthsCount = i === 0 ? 12 : 6;
    const monthlyTarget = Math.round(pc.amt / pc.dur);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let m = 1; m <= monthsCount; m++) {
      const factor = m <= 8 ? (m === 3 || m === 6 ? 0.85 : 1.04) : 0;
      monthlyTargets.push({
        project_id: pid,
        month_index: m,
        month_label: `${monthNames[(m - 1) % 12]} 2026`,
        target_amount: String(monthlyTarget),
        actual_amount: String(Math.round(monthlyTarget * factor)),
        target_physical_pct: String(Math.min(100, Math.round((m / pc.dur) * 100))),
        actual_physical_pct: String(m <= 8 ? Math.min(100, Math.round((m / pc.dur) * 100 * factor)) : 0),
      });
    }

    bills.push(
      {
        id: `bill-${pid}-1`,
        project_id: pid,
        bill_number: `${pc.wo}-RA-01`,
        work_order_number: pc.wo,
        project_name: tenderTitles[i],
        bill_type: 'RA_BILL',
        amount: String(Math.round(pc.amt * 0.25)),
        paid_amount: String(Math.round(pc.amt * 0.25)),
        status: 'PAID',
        generated_date: isoOffset(-90),
      },
      {
        id: `bill-${pid}-2`,
        project_id: pid,
        bill_number: pc.status === 'COMPLETED' ? `${pc.wo}-FINAL` : `${pc.wo}-RA-02`,
        work_order_number: pc.wo,
        project_name: tenderTitles[i],
        bill_type: pc.status === 'COMPLETED' ? 'FINAL_BILL' : 'RA_BILL',
        amount: String(Math.round(pc.amt * 0.2)),
        paid_amount: '0',
        status: i % 2 === 0 ? 'UNPAID' : 'ON_HOLD',
        generated_date: isoOffset(-15),
      }
    );

    expenses.push(
      {
        id: `exp-${pid}-1`,
        project_id: pid,
        work_order_number: pc.wo,
        project_name: tenderTitles[i],
        category: 'MATERIALS',
        vendor_name: 'UltraTech Bulk Cement',
        description: 'OPC 53 Grade Cement & Aggregates',
        amount: String(Math.round(pc.amt * 0.14)),
        expense_date: isoOffset(-25),
      },
      {
        id: `exp-${pid}-2`,
        project_id: pid,
        work_order_number: pc.wo,
        project_name: tenderTitles[i],
        category: 'LABOUR',
        vendor_name: 'Site Subcontractor Crew',
        description: 'Monthly Skilled & Unskilled Labour',
        amount: String(Math.round(pc.amt * 0.08)),
        expense_date: isoOffset(-12),
      }
    );

    dailyUpdates.push({
      id: `du-${pid}-1`,
      project_id: pid,
      update_date: isoOffset(0),
      work_summary: `Sub-base compaction and RCC retaining wall pouring at ${locations[i % locations.length]} site.`,
      completed_work: '420m kerb stone alignment and 180 cum M30 concrete pour completed.',
      pending_work: 'Bituminous macadam wearing coat & street light pole grouting.',
      delays_or_blockers: pc.status === 'DELAYED' ? 'Utility cable shifting clearance awaited from electricity board.' : 'None',
      physical_progress_after: String(pc.phys),
      workers_on_site: 24 + (i % 15),
      logged_by_name: i % 2 === 0 ? 'Ramesh Yadav' : 'Kiran Verma',
    });
  }

  const empDesignations = ['Site Engineer', 'Junior Engineer', 'Foreman', 'Mason', 'Surveyor', 'Safety Officer'];
  const extraEmpNames = [
    'Arjun Shinde', 'Prakash Jadhav', 'Vijay Jagtap', 'Amol Gokhale', 'Pravin Kulkarni', 'Sagar Rane',
  ];

  const today = isoOffset(0);
  const employees: LocalDb['employees'] = [];
  const attendance: LocalDb['attendance'] = [];

  SITE_STAFF_ACCOUNTS.forEach((sa, idx) => {
    const p = projects.find((pr) => pr.id === sa.assigned_project_id) || projects[idx % projects.length];
    const eid = `emp-staff-${idx + 1}`;
    employees.push({
      id: eid,
      user_id: sa.id,
      employee_code: `EMP-${String(idx + 1).padStart(3, '0')}`,
      full_name: sa.full_name,
      designation: empDesignations[idx % empDesignations.length],
      phone: sa.phone,
      daily_wage: 950 + (idx % 4) * 200,
      assigned_project_id: p.id,
      project_name: p.name,
      work_order_number: p.work_order_number,
    });
    const status = idx % 7 === 0 ? 'HALF_DAY' : 'PRESENT';
    attendance.push({
      id: `att-staff-${idx + 1}`,
      employee_id: eid,
      project_id: p.id,
      attendance_date: today,
      status,
      check_in_time: '08:45 AM',
    });
  });

  extraEmpNames.forEach((name, e) => {
    const num = SITE_STAFF_ACCOUNTS.length + e + 1;
    const p = projects[e % projects.length];
    const eid = `emp-${num}`;
    employees.push({
      id: eid,
      employee_code: `EMP-${String(num).padStart(3, '0')}`,
      full_name: name,
      designation: empDesignations[num % empDesignations.length],
      phone: `+91 98765 ${10000 + num}`,
      daily_wage: 850 + (e % 4) * 250,
      assigned_project_id: p.id,
      project_name: p.name,
      work_order_number: p.work_order_number,
    });
    const status = e % 4 === 0 ? 'ABSENT' : e % 3 === 0 ? 'HALF_DAY' : 'PRESENT';
    attendance.push({
      id: `att-${num}`,
      employee_id: eid,
      project_id: p.id,
      attendance_date: today,
      status,
      check_in_time: status === 'ABSENT' ? null : '08:45 AM',
    });
  });

  seedPreviousMonthAttendance(employees, attendance, today);

  const attendanceSubmissions: LocalDb['attendanceSubmissions'] = [
    {
      id: 'sub-initial',
      attendance_date: today,
      submitted_by_id: 'u-sm-1',
      submitted_by_name: 'Harish Deshmukh',
      submitted_at: new Date().toISOString(),
      total_marked: attendance.length,
      present_count: attendance.filter((a) => a.status === 'PRESENT').length,
      half_count: attendance.filter((a) => a.status === 'HALF_DAY').length,
      absent_count: attendance.filter((a) => a.status === 'ABSENT').length,
      leave_count: attendance.filter((a) => a.status === 'LEAVE').length,
    },
  ];

  const db: LocalDb = {
    users: USERS,
    tenders,
    projects,
    checklists,
    dailyUpdates,
    monthlyTargets,
    bills,
    expenses,
    employees,
    attendance,
    attendanceSubmissions,
    documents: [],
    notifications: [
      {
        id: 'n-1',
        title: '3 EMD Refunds Pending',
        message: 'Rejected tenders TND-2026-021, 022 have pending EMD refund follow-ups.',
        severity: 'URGENT',
        is_read: false,
        link: '/tenders',
        target_roles: ['SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT'],
      },
      {
        id: 'n-2',
        title: 'Insurance Policy Pending on WO-2026-002',
        message: 'Workmen Compensation & CAR Insurance checklist item is RED/PENDING.',
        severity: 'WARNING',
        is_read: false,
        link: '/projects/prj-2',
        target_roles: ['SUPER_ADMIN', 'PROJECT_MANAGER', 'SITE_STAFF'],
        project_id: 'prj-2',
      },
      {
        id: 'n-3',
        title: 'Upcoming Bid Submission Deadline',
        message: 'TND-2026-013 Outer Bypass Resurfacing due within 14 days.',
        severity: 'INFO',
        is_read: false,
        link: '/tenders',
        target_roles: ['SUPER_ADMIN', 'TENDER_MANAGER'],
      },
    ],
    auditLogs: [
      {
        id: 'aud-1',
        actor_name: 'Mahesh Rajgor',
        action: 'SYSTEM_INITIALIZED',
        entity_type: 'SYSTEM',
        details: { mode: 'standalone' },
        created_at: new Date().toISOString(),
      },
      {
        id: 'aud-2',
        actor_name: 'Anita Kulkarni',
        action: 'TENDER_AWARDED',
        entity_type: 'TENDER',
        details: { tender_number: 'TND-2026-001', contract_amount: 180000000 },
        created_at: new Date(Date.now() - 3600000).toISOString(),
      },
    ],
  };

  db.employees.forEach((emp) => {
    ensureEmployeeUser(db, emp);
  });
  return db;
}

/** Ensures every site employee has a matching SITE_STAFF login and site access. */
export function ensureEmployeeUser(db: LocalDb, emp: LocalDb['employees'][number]): boolean {
  if (!db.users) return false;
  let changed = false;
  const proj = emp.assigned_project_id ? db.projects?.find((p) => p.id === emp.assigned_project_id) : undefined;
  const siteLabel = emp.work_order_number
    ? `${emp.work_order_number}${proj?.site_location ? ` · ${proj.site_location}` : ''}`
    : null;

  let user = db.users.find(
    (u) =>
      (emp.user_id && u.id === emp.user_id) ||
      (u.role === 'SITE_STAFF' && u.full_name.trim().toLowerCase() === emp.full_name.trim().toLowerCase())
  );

  if (!user) {
    const codeSlug = emp.employee_code.toLowerCase().replace(/[^a-z0-9]/g, '') || emp.id.toLowerCase();
    let email = `${codeSlug}@civilerp.gov.in`;
    let suffix = 2;
    while (db.users.some((u) => u.email.toLowerCase() === email)) {
      email = `${codeSlug}.${suffix}@civilerp.gov.in`;
      suffix += 1;
    }
    user = {
      id: emp.user_id || `u-emp-${emp.id}`,
      full_name: emp.full_name,
      email,
      role: 'SITE_STAFF',
      phone: emp.phone || '',
      assigned_project_id: emp.assigned_project_id,
      assigned_site_label: siteLabel,
    };
    db.users.push(user);
    changed = true;
  } else {
    if (emp.assigned_project_id && user.assigned_project_id !== emp.assigned_project_id) {
      user.assigned_project_id = emp.assigned_project_id;
      changed = true;
    }
    if (siteLabel && user.assigned_site_label !== siteLabel) {
      user.assigned_site_label = siteLabel;
      changed = true;
    }
  }

  if (emp.user_id !== user.id) {
    emp.user_id = user.id;
    changed = true;
  }
  if (proj && !proj.assigned_staff_ids.includes(user.id)) {
    proj.assigned_staff_ids.push(user.id);
    changed = true;
  }
  return changed;
}

export function loadDb(): LocalDb {
  try {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDb;
      let dirty = false;
      parsed.users?.forEach((u) => {
        if (u.id === 'u-1' && u.full_name === 'Rajesh Deshmukh') {
          u.full_name = 'Mahesh Rajgor';
          dirty = true;
        }
      });
      parsed.bills?.forEach((b) => {
        if (b.status === 'GENERATED' || b.status === 'SUBMITTED') {
          b.status = 'UNPAID';
          dirty = true;
        } else if (b.status === 'APPROVED') {
          b.status = 'ON_HOLD';
          dirty = true;
        }
      });
      if (!parsed.attendanceSubmissions) {
        parsed.attendanceSubmissions = [];
        dirty = true;
      }
      if (parsed.users && !parsed.users.some((u) => u.role === 'SITE_MANAGER')) {
        const insertIdx = parsed.users.findIndex((u) => u.role === 'SITE_STAFF');
        if (insertIdx >= 0) {
          parsed.users.splice(insertIdx, 0, ...SITE_MANAGER_ACCOUNTS);
        } else {
          parsed.users.push(...SITE_MANAGER_ACCOUNTS);
        }
        dirty = true;
      }
      parsed.employees?.forEach((emp) => {
        if (ensureEmployeeUser(parsed, emp)) {
          dirty = true;
        }
      });
      if (dirty) localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      return parsed;
    }
  } catch {
    // ignore corrupt storage and initialize sample store
  }
  const initial = createInitialDb();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

export function saveDb(db: LocalDb): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}
