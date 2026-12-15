import { loadDb, saveDb, UserRole } from './mockDb';

export type { UserRole };

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

const TOKEN_KEY = 'civil_erp_token';
const USER_KEY = 'civil_erp_user';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

function getCurrentUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as User;
    if (parsed.id === 'u-1' && parsed.fullName === 'Rajesh Deshmukh') {
      parsed.fullName = 'Mahesh Rajgor';
      localStorage.setItem(USER_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return null;
  }
}

function addAudit(action: string, entityType: string, details?: Record<string, unknown>) {
  const db = loadDb();
  const u = getCurrentUser();
  db.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actor_name: u?.fullName || 'System',
    action,
    entity_type: entityType,
    details: details || null,
    created_at: new Date().toISOString(),
  });
  saveDb(db);
}

function getScopedProjects(db: ReturnType<typeof loadDb>, user: User | null) {
  if (!user || !['PROJECT_MANAGER', 'SITE_STAFF'].includes(user.role)) {
    return db.projects;
  }
  return db.projects.filter(
    (p) => p.project_manager_id === user.id || p.assigned_staff_ids.includes(user.id)
  );
}

function computeChecklistHealth(db: ReturnType<typeof loadDb>, projectId: string) {
  const req = db.checklists.filter((c) => c.project_id === projectId && c.is_required);
  const done = req.filter((c) => c.status === 'COMPLETED').length;
  return {
    required_checklist_count: req.length,
    completed_required_count: done,
    checklist_health: (req.length > 0 && done === req.length ? 'GREEN' : 'RED') as 'GREEN' | 'RED',
  };
}

export async function api<T = unknown>(
  rawPath: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const [pathname, queryString] = rawPath.split('?');
  const params = new URLSearchParams(queryString || '');
  const body =
    options.body && !(options.body instanceof FormData)
      ? JSON.parse(options.body as string)
      : options.body;

  const db = loadDb();
  const user = getCurrentUser();

  // --- AUTH ---
  if (pathname === '/auth/login' && method === 'POST') {
    const email = String(body.email || '').toLowerCase();
    const found = db.users.find((u) => u.email.toLowerCase() === email);
    if (!found || !body.password) {
      throw new Error('Invalid credentials');
    }
    const authUser: User = {
      id: found.id,
      email: found.email,
      fullName: found.full_name,
      role: found.role,
    };
    const token = `local-token-${found.id}`;
    localStorage.setItem(USER_KEY, JSON.stringify(authUser));
    setToken(token);
    addAudit('USER_LOGIN', 'USER', { email });
    return { token, user: authUser } as T;
  }

  if (pathname === '/auth/me') {
    if (!user) throw new Error('Authentication required');
    return user as T;
  }

  if (pathname === '/auth/users') {
    return db.users as T;
  }

  // --- DASHBOARD ---
  if (pathname === '/dashboard') {
    const scoped = getScopedProjects(db, user);
    const scopedIds = new Set(scoped.map((p) => p.id));
    const totalContract = scoped.reduce((a, p) => a + Number(p.contract_amount), 0);
    const avgPhys = scoped.length
      ? Number((scoped.reduce((a, p) => a + Number(p.physical_progress), 0) / scoped.length).toFixed(1))
      : 0;
    const avgFin = scoped.length
      ? Number((scoped.reduce((a, p) => a + Number(p.financial_progress), 0) / scoped.length).toFixed(1))
      : 0;

    const siteStatuses = scoped.map((p) => ({
      ...p,
      ...computeChecklistHealth(db, p.id),
    }));

    const pendingEmd = db.tenders.filter((t) => ['PENDING', 'REFUND_REQUESTED'].includes(t.emd_status));
    const scopedBills = db.bills.filter((b) => scopedIds.has(b.project_id) && b.status !== 'PAID');
    const today = new Date().toISOString().slice(0, 10);
    const todayAtt = db.attendance.filter((a) => a.attendance_date === today && scopedIds.has(a.project_id));

    return {
      kpis: {
        totalTenders: db.tenders.length,
        wonTenders: db.tenders.filter((t) => t.status === 'WON').length,
        openTenders: db.tenders.filter((t) => ['SUBMITTED', 'TECHNICAL_OPENED', 'FINANCIAL_OPENED'].includes(t.status)).length,
        activeProjects: scoped.filter((p) => ['ACTIVE', 'DELAYED', 'PLANNING'].includes(p.status)).length,
        totalProjects: scoped.length,
        delayedProjects: scoped.filter((p) => p.status === 'DELAYED').length,
        totalContractValue: totalContract,
        avgPhysicalProgress: avgPhys,
        avgFinancialProgress: avgFin,
        pendingEmdCount: pendingEmd.length,
        pendingEmdAmount: pendingEmd.reduce((a, t) => a + Number(t.emd_amount), 0),
        pendingBillsCount: scopedBills.length,
        outstandingPayments: scopedBills.reduce((a, b) => a + (Number(b.amount) - Number(b.paid_amount)), 0),
        incompleteChecklistProjects: siteStatuses.filter((s) => s.checklist_health !== 'GREEN').length,
        presentToday: todayAtt.filter((a) => a.status === 'PRESENT').length,
        markedToday: todayAtt.length,
        totalEmployees: db.employees.length,
      },
      latestAttendanceSubmission:
        db.attendanceSubmissions.find((s) => s.attendance_date === today) ||
        db.attendanceSubmissions[0] ||
        null,
      siteStatuses,
      pendingChecklists: db.checklists
        .filter((c) => scopedIds.has(c.project_id) && c.is_required && c.status !== 'COMPLETED')
        .slice(0, 8)
        .map((c) => {
          const p = db.projects.find((pr) => pr.id === c.project_id)!;
          return { ...c, work_order_number: p.work_order_number, project_name: p.name };
        }),
      upcomingTenders: db.tenders
        .filter((t) => ['DRAFT', 'SUBMITTED'].includes(t.status))
        .slice(0, 5),
    } as T;
  }

  // --- TENDERS ---
  if (pathname === '/tenders' && method === 'GET') {
    const status = params.get('status') || '';
    const emdStatus = params.get('emdStatus') || '';
    const search = (params.get('search') || '').trim().toLowerCase();
    const list = db.tenders.filter((t) => {
      if (status && t.status !== status) return false;
      if (emdStatus && t.emd_status !== emdStatus) return false;
      if (search && !`${t.tender_number} ${t.title} ${t.department} ${t.location}`.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });
    return list as T;
  }

  if (pathname === '/tenders' && method === 'POST') {
    const mgr = db.users.find((u) => u.id === body.assignedManagerId);
    const created = {
      id: `tnd-${Date.now()}`,
      tender_number: body.tenderNumber,
      title: body.title,
      department: body.department,
      category: body.category,
      location: body.location,
      estimated_value: String(body.estimatedValue),
      quotation_amount: String(body.quotationAmount),
      emd_amount: String(body.emdAmount),
      emd_status: 'PENDING',
      submission_deadline: body.submissionDeadline,
      technical_bid_status: 'PENDING',
      financial_bid_status: 'PENDING',
      status: 'SUBMITTED',
      assigned_manager_id: body.assignedManagerId || null,
      assigned_manager_name: mgr?.full_name || null,
      total_expenses: '0',
      requirements_notes: body.requirementsNotes,
      project_id: null,
      work_order_number: null,
      created_at: new Date().toISOString(),
    };
    db.tenders.unshift(created);
    saveDb(db);
    addAudit('TENDER_CREATED', 'TENDER', { tenderNumber: body.tenderNumber });
    return created as T;
  }

  const tenderAwardMatch = pathname.match(/^\/tenders\/([^/]+)\/award$/);
  if (tenderAwardMatch && method === 'POST') {
    const t = db.tenders.find((x) => x.id === tenderAwardMatch[1]);
    if (!t) throw new Error('Tender not found');
    const pid = `prj-${Date.now()}`;
    const pm = db.users.find((u) => u.id === body.projectManagerId);
    t.status = 'WON';
    t.financial_bid_status = 'L1_LOWEST';
    t.project_id = pid;
    t.work_order_number = body.workOrderNumber;

    const proj = {
      id: pid,
      tender_id: t.id,
      work_order_number: body.workOrderNumber,
      name: t.title,
      site_location: t.location,
      category: t.category,
      client_department: t.department,
      contract_amount: String(body.contractAmount),
      duration_months: Number(body.durationMonths),
      start_date: body.startDate,
      completion_deadline: body.completionDeadline,
      physical_progress: '0',
      financial_progress: '0',
      status: 'ACTIVE',
      completion_certificate_status: 'PENDING',
      project_manager_id: body.projectManagerId || null,
      project_manager_name: pm?.full_name || null,
      assigned_staff_ids: body.projectManagerId ? [body.projectManagerId] : [],
      created_at: new Date().toISOString(),
    };
    db.projects.unshift(proj);
    saveDb(db);
    addAudit('TENDER_AWARDED_TO_PROJECT', 'PROJECT', { workOrderNumber: body.workOrderNumber });
    return proj as T;
  }

  const tenderPatchMatch = pathname.match(/^\/tenders\/([^/]+)$/);
  if (tenderPatchMatch && method === 'PATCH') {
    const t = db.tenders.find((x) => x.id === tenderPatchMatch[1]);
    if (!t) throw new Error('Tender not found');
    if (body.emdStatus !== undefined) t.emd_status = body.emdStatus;
    if (body.status !== undefined) t.status = body.status;
    saveDb(db);
    addAudit('TENDER_UPDATED', 'TENDER', body);
    return t as T;
  }

  // --- PROJECTS ---
  if (pathname === '/projects' && method === 'GET') {
    const scoped = getScopedProjects(db, user);
    return scoped.map((p) => {
      const assignedStaffNames = p.assigned_staff_ids
        .map((id) => db.users.find((u) => u.id === id)?.full_name)
        .filter(Boolean)
        .join(', ');
      const siteEmployeeNames = db.employees
        .filter((e) => e.assigned_project_id === p.id)
        .map((e) => e.full_name)
        .join(', ');
      return {
        ...p,
        assigned_staff_names: assignedStaffNames,
        site_employee_names: siteEmployeeNames,
        ...computeChecklistHealth(db, p.id),
      };
    }) as T;
  }

  const checklistMatch = pathname.match(/^\/projects\/([^/]+)\/checklists\/([^/]+)$/);
  if (checklistMatch && method === 'PATCH') {
    const item = db.checklists.find((c) => c.id === checklistMatch[2] && c.project_id === checklistMatch[1]);
    if (!item) throw new Error('Checklist item not found');
    if (body.status) item.status = body.status;
    saveDb(db);
    addAudit('CHECKLIST_UPDATED', 'CHECKLIST', { itemId: item.id, status: item.status });
    return item as T;
  }

  const dailyMatch = pathname.match(/^\/projects\/([^/]+)\/daily-updates$/);
  if (dailyMatch && method === 'POST') {
    const pid = dailyMatch[1];
    const update = {
      id: `du-${Date.now()}`,
      project_id: pid,
      update_date: new Date().toISOString().slice(0, 10),
      work_summary: body.workSummary,
      completed_work: body.completedWork,
      pending_work: body.pendingWork || null,
      delays_or_blockers: body.delaysOrBlockers || null,
      physical_progress_after: body.physicalProgressAfter !== undefined ? String(body.physicalProgressAfter) : null,
      workers_on_site: Number(body.workersOnSite || 0),
      logged_by_name: user?.fullName || 'Staff',
    };
    db.dailyUpdates.unshift(update);
    if (body.physicalProgressAfter !== undefined) {
      const prj = db.projects.find((p) => p.id === pid);
      if (prj) prj.physical_progress = String(body.physicalProgressAfter);
    }
    saveDb(db);
    addAudit('DAILY_UPDATE_LOGGED', 'PROJECT', { projectId: pid });
    return update as T;
  }

  const projectMatch = pathname.match(/^\/projects\/([^/]+)$/);
  if (projectMatch && method === 'GET') {
    const pid = projectMatch[1];
    const p = db.projects.find((x) => x.id === pid);
    if (!p) throw new Error('Project not found');
    return {
      project: { ...p, ...computeChecklistHealth(db, pid) },
      checklists: db.checklists.filter((c) => c.project_id === pid),
      dailyUpdates: db.dailyUpdates.filter((d) => d.project_id === pid),
      monthlyTargets: db.monthlyTargets.filter((m) => m.project_id === pid),
      bills: db.bills.filter((b) => b.project_id === pid),
      expenses: db.expenses.filter((e) => e.project_id === pid),
      assignments: [],
      documents: db.documents.filter((d) => d.entity_type === 'PROJECT' && d.entity_id === pid),
    } as T;
  }

  if (projectMatch && method === 'PATCH') {
    const p = db.projects.find((x) => x.id === projectMatch[1]);
    if (!p) throw new Error('Project not found');
    if (body.completionCertificateStatus) p.completion_certificate_status = body.completionCertificateStatus;
    if (body.status) p.status = body.status;
    saveDb(db);
    return p as T;
  }

  // --- FINANCE ---
  if (pathname === '/finance/summary') {
    const totalContract = db.projects.reduce((a, p) => a + Number(p.contract_amount), 0);
    const totalBilled = db.bills.reduce((a, b) => a + Number(b.amount), 0);
    const totalReceived = db.bills.reduce((a, b) => a + Number(b.paid_amount), 0);
    const totalOut = db.bills.filter((b) => b.status !== 'PAID').reduce((a, b) => a + (Number(b.amount) - Number(b.paid_amount)), 0);
    const totalProjExp = db.expenses.reduce((a, e) => a + Number(e.amount), 0);
    const totalTndExp = db.tenders.reduce((a, t) => a + Number(t.total_expenses), 0);
    return {
      totals: {
        total_contract_value: String(totalContract),
        total_billed: String(totalBilled),
        total_received: String(totalReceived),
        total_outstanding: String(totalOut),
        total_project_expenses: String(totalProjExp),
        total_tender_expenses: String(totalTndExp),
      },
    } as T;
  }

  if (pathname === '/finance/bills' && method === 'GET') {
    return db.bills as T;
  }

  if (pathname === '/finance/bills' && method === 'POST') {
    const p = db.projects.find((pr) => pr.id === body.projectId);
    const bill = {
      id: `bill-${Date.now()}`,
      project_id: body.projectId,
      bill_number: body.billNumber,
      work_order_number: p?.work_order_number || '',
      project_name: p?.name || '',
      bill_type: body.billType,
      amount: String(body.amount),
      paid_amount: '0',
      status: 'GENERATED',
      generated_date: new Date().toISOString().slice(0, 10),
    };
    db.bills.unshift(bill);
    saveDb(db);
    addAudit('BILL_GENERATED', 'BILL', { billNumber: body.billNumber });
    return bill as T;
  }

  const billPatchMatch = pathname.match(/^\/finance\/bills\/([^/]+)$/);
  if (billPatchMatch && method === 'PATCH') {
    const b = db.bills.find((x) => x.id === billPatchMatch[1]);
    if (!b) throw new Error('Bill not found');
    if (body.status) b.status = body.status;
    if (body.paidAmount !== undefined) b.paid_amount = String(body.paidAmount);
    saveDb(db);
    addAudit('BILL_UPDATED', 'BILL', { billNumber: b.bill_number, status: b.status });
    return b as T;
  }

  if (pathname === '/finance/expenses') {
    return db.expenses as T;
  }

  // --- ATTENDANCE ---
  if (pathname === '/attendance/employees' && method === 'GET') {
    return db.employees as T;
  }

  if (pathname === '/attendance/employees' && method === 'POST') {
    const p = db.projects.find((pr) => pr.id === body.assignedProjectId);
    const emp = {
      id: `emp-${Date.now()}`,
      employee_code: body.employeeCode,
      full_name: body.fullName,
      designation: body.designation,
      phone: body.phone || '',
      daily_wage: Number(body.dailyWage || 0),
      assigned_project_id: body.assignedProjectId || null,
      project_name: p?.name || null,
      work_order_number: p?.work_order_number || null,
    };
    db.employees.push(emp);
    saveDb(db);
    addAudit('EMPLOYEE_ADDED', 'EMPLOYEE', { employeeCode: emp.employee_code });
    return emp as T;
  }

  if (pathname === '/attendance' && method === 'GET') {
    const date = params.get('date') || new Date().toISOString().slice(0, 10);
    return db.attendance.filter((a) => a.attendance_date === date) as T;
  }

  if (pathname === '/attendance/submission' && method === 'GET') {
    const date = params.get('date') || new Date().toISOString().slice(0, 10);
    return (db.attendanceSubmissions.find((s) => s.attendance_date === date) || null) as T;
  }

  if (pathname === '/attendance/submit' && method === 'POST') {
    const date = String(body.attendanceDate || new Date().toISOString().slice(0, 10));
    const entries = (body.entries || []) as Array<{ employeeId: string; projectId: string; status: string }>;
    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    entries.forEach((entry, idx) => {
      const existing = db.attendance.find(
        (a) => a.employee_id === entry.employeeId && a.attendance_date === date
      );
      if (existing) {
        existing.status = entry.status;
        existing.project_id = entry.projectId || existing.project_id;
        existing.check_in_time = entry.status === 'ABSENT' || entry.status === 'LEAVE' ? null : nowTime;
      } else {
        db.attendance.push({
          id: `att-${Date.now()}-${idx}`,
          employee_id: entry.employeeId,
          project_id: entry.projectId,
          attendance_date: date,
          status: entry.status,
          check_in_time: entry.status === 'ABSENT' || entry.status === 'LEAVE' ? null : nowTime,
        });
      }
    });

    const dayRecs = db.attendance.filter((a) => a.attendance_date === date);
    const presentCount = dayRecs.filter((r) => r.status === 'PRESENT').length;
    const halfCount = dayRecs.filter((r) => r.status === 'HALF_DAY').length;
    const absentCount = dayRecs.filter((r) => r.status === 'ABSENT').length;
    const leaveCount = dayRecs.filter((r) => r.status === 'LEAVE').length;

    const submission = {
      id: `sub-${Date.now()}`,
      attendance_date: date,
      submitted_by_id: user?.id || 'u-6',
      submitted_by_name: user?.fullName || 'Site Staff',
      submitted_at: new Date().toISOString(),
      total_marked: dayRecs.length,
      present_count: presentCount,
      half_count: halfCount,
      absent_count: absentCount,
      leave_count: leaveCount,
    };

    db.attendanceSubmissions = [
      submission,
      ...db.attendanceSubmissions.filter((s) => s.attendance_date !== date),
    ];

    db.notifications.unshift({
      id: `n-att-${Date.now()}`,
      title: `Attendance Arrived (${formatDate(date)})`,
      message: `Submitted by ${submission.submitted_by_name}: ${presentCount} Present, ${halfCount} Half, ${absentCount} Absent, ${leaveCount} Leave.`,
      severity: 'INFO',
      is_read: false,
    });

    saveDb(db);
    addAudit('ATTENDANCE_SUBMITTED', 'ATTENDANCE', {
      date,
      totalMarked: dayRecs.length,
      presentCount,
      halfCount,
      absentCount,
      leaveCount,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('civil-erp-notifications-updated'));
    }
    return { submission, records: dayRecs } as T;
  }

  if (pathname === '/attendance' && method === 'POST') {
    const date = body.attendanceDate || new Date().toISOString().slice(0, 10);
    const existing = db.attendance.find((a) => a.employee_id === body.employeeId && a.attendance_date === date);
    if (existing) {
      existing.status = body.status;
      saveDb(db);
      return existing as T;
    }
    const rec = {
      id: `att-${Date.now()}`,
      employee_id: body.employeeId,
      project_id: body.projectId,
      attendance_date: date,
      status: body.status,
      check_in_time: body.status === 'ABSENT' ? null : '09:00 AM',
    };
    db.attendance.push(rec);
    saveDb(db);
    return rec as T;
  }

  if (pathname === '/attendance/monthly-summary') {
    const month = params.get('month') || new Date().toISOString().slice(0, 7);
    return db.employees.map((e) => {
      const recs = db.attendance.filter((a) => a.employee_id === e.id && a.attendance_date.startsWith(month));
      return {
        employee_id: e.id,
        employee_code: e.employee_code,
        full_name: e.full_name,
        designation: e.designation,
        project_name: e.project_name,
        present_days: recs.filter((r) => r.status === 'PRESENT').length,
        half_days: recs.filter((r) => r.status === 'HALF_DAY').length,
        absent_days: recs.filter((r) => r.status === 'ABSENT').length,
        leave_days: recs.filter((r) => r.status === 'LEAVE').length,
      };
    }) as T;
  }

  // --- DOCUMENTS ---
  if (pathname === '/documents/upload' && method === 'POST' && body instanceof FormData) {
    const file = body.get('file') as File | null;
    const entityType = String(body.get('entityType') || 'PROJECT');
    const entityId = String(body.get('entityId') || '');
    const docType = String(body.get('docType') || 'CONTRACT_DOC');
    let dataUrl: string | undefined;
    if (file && file.size <= 512 * 1024) {
      dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
    }
    const doc = {
      id: `doc-${Date.now()}`,
      entity_type: entityType,
      entity_id: entityId,
      doc_type: docType,
      file_name: file?.name || 'document.pdf',
      created_at: new Date().toISOString(),
      uploaded_by_name: user?.fullName || 'User',
      data_url: dataUrl,
    };
    db.documents.unshift(doc);
    saveDb(db);
    return doc as T;
  }

  // --- REPORTS / NOTIFICATIONS / AUDIT ---
  if (pathname === '/reports/notifications') {
    return db.notifications as T;
  }

  const notifReadMatch = pathname.match(/^\/reports\/notifications\/([^/]+)\/read$/);
  if (notifReadMatch && method === 'PATCH') {
    const n = db.notifications.find((x) => x.id === notifReadMatch[1]);
    if (n) n.is_read = true;
    saveDb(db);
    return { ok: true } as T;
  }

  if (pathname === '/reports/audit-logs') {
    return db.auditLogs as T;
  }

  throw new Error(`Endpoint ${pathname} not handled`);
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(2)} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2)} L`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadExport(type: 'tenders' | 'projects' | 'finance', format: 'xlsx' | 'pdf'): void {
  const db = loadDb();
  let rows: string[][] = [];
  if (type === 'tenders') {
    rows = [
      ['Tender No', 'Title', 'Department', 'Location', 'Quotation', 'EMD', 'EMD Status', 'Status'],
      ...db.tenders.map((t) => [t.tender_number, t.title, t.department, t.location, t.quotation_amount, t.emd_amount, t.emd_status, t.status]),
    ];
  } else if (type === 'finance') {
    rows = [
      ['Bill No', 'Work Order', 'Project', 'Type', 'Amount', 'Paid', 'Status'],
      ...db.bills.map((b) => [b.bill_number, b.work_order_number, b.project_name, b.bill_type, b.amount, b.paid_amount, b.status]),
    ];
  } else {
    rows = [
      ['Work Order', 'Project', 'Site', 'Contract', 'Physical %', 'Financial %', 'Status'],
      ...db.projects.map((p) => [p.work_order_number, p.name, p.site_location, p.contract_amount, p.physical_progress, p.financial_progress, p.status]),
    ];
  }

  if (format === 'pdf') {
    window.print();
    return;
  }

  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${type}-report.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
