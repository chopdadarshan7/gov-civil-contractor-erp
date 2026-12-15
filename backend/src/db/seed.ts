import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const DEFAULT_CHECKLIST_ITEMS = [
  { title: 'Signed Contract Agreement & Stamp Duty', category: 'CONTRACT', is_required: true },
  { title: 'Performance Bank Guarantee (PBG) Submission', category: 'CONTRACT', is_required: true },
  { title: 'Workmen Compensation & CAR Insurance Policy', category: 'COMPLIANCE', is_required: true },
  { title: 'Labour License & BOCW Registration', category: 'COMPLIANCE', is_required: true },
  { title: 'EPF & ESIC Site Compliance Certificate', category: 'COMPLIANCE', is_required: true },
  { title: 'Site Handover & Zero-Level Survey Sign-off', category: 'CONTRACT', is_required: true },
  { title: 'Quality Control Lab & Mix Design Approval', category: 'COMPLIANCE', is_required: true },
  { title: 'Safety & PPE Compliance Audit', category: 'COMPLIANCE', is_required: true },
  { title: 'Traffic Diversion & Utility Shifting NOC', category: 'CONTRACT', is_required: false },
  { title: 'Monthly Progress & Measurement Book (MB) Verification', category: 'CONTRACT', is_required: true },
  { title: 'Royalty Clearance & Quarry Permits', category: 'COMPLIANCE', is_required: true },
  { title: 'Final Bill Submission & Reconciliation', category: 'CLOSURE', is_required: true },
  { title: 'Completion Certificate & Defect Liability Sign-off', category: 'CLOSURE', is_required: true },
];

async function seed() {
  console.log('Seeding Government Civil Contractor ERP database...');

  const existing = await pool.query('SELECT COUNT(*)::int AS cnt FROM users');
  if (existing.rows[0].cnt > 0) {
    console.log('Database already seeded. Skipping.');
    await pool.end();
    return;
  }

  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 1. Seed Users
  const usersData = [
    { name: 'Rajesh Deshmukh', email: 'owner@civilerp.gov.in', role: 'SUPER_ADMIN', phone: '+91 98201 10001' },
    { name: 'Anita Kulkarni', email: 'tender@civilerp.gov.in', role: 'TENDER_MANAGER', phone: '+91 98201 10002' },
    { name: 'Vikram Joshi', email: 'accounts@civilerp.gov.in', role: 'ACCOUNTANT', phone: '+91 98201 10003' },
    { name: 'Suresh Patil', email: 'pm.west@civilerp.gov.in', role: 'PROJECT_MANAGER', phone: '+91 98201 10004' },
    { name: 'Meera Nair', email: 'pm.central@civilerp.gov.in', role: 'PROJECT_MANAGER', phone: '+91 98201 10005' },
    { name: 'Ramesh Yadav', email: 'site.pune@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10006' },
    { name: 'Kiran Verma', email: 'site.nashik@civilerp.gov.in', role: 'SITE_STAFF', phone: '+91 98201 10007' },
  ];

  const userIds: Record<string, string> = {};
  for (const u of usersData) {
    const res = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [u.name, u.email, passwordHash, u.role, u.phone]
    );
    userIds[u.email] = res.rows[0].id;
  }

  const ownerId = userIds['owner@civilerp.gov.in'];
  const tenderMgrId = userIds['tender@civilerp.gov.in'];
  const accountantId = userIds['accounts@civilerp.gov.in'];
  const pmWestId = userIds['pm.west@civilerp.gov.in'];
  const pmCentralId = userIds['pm.central@civilerp.gov.in'];
  const sitePuneId = userIds['site.pune@civilerp.gov.in'];
  const siteNashikId = userIds['site.nashik@civilerp.gov.in'];

  // 2. Seed 24 Tenders
  const categories = ['ROAD', 'DRAINAGE', 'BUILDING', 'INFRASTRUCTURE'] as const;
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

  const tenderIds: string[] = [];
  for (let i = 0; i < 24; i++) {
    const num = `TND-2026-${String(i + 1).padStart(3, '0')}`;
    const cat = categories[i % categories.length];
    const dept = departments[i % departments.length];
    const loc = locations[i % locations.length];
    const estVal = i === 0 ? 185000000 : (45 + ((i * 17) % 140)) * 1000000;
    const quotVal = i === 0 ? 180000000 : Math.round(estVal * 0.96);
    const emdAmt = Math.round(estVal * 0.02);
    const st = tenderStatuses[i];
    const emdSt = emdStatuses[i];
    const subDays = i < 12 ? -120 + i * 5 : 10 + (i - 12) * 4;

    const subDate = new Date(Date.now() + subDays * 86400000).toISOString().slice(0, 10);
    const techDate = new Date(Date.now() + (subDays + 5) * 86400000).toISOString().slice(0, 10);
    const finDate = new Date(Date.now() + (subDays + 12) * 86400000).toISOString().slice(0, 10);
    const hasEmdPaid = ['PAID', 'REFUND_REQUESTED', 'REFUNDED'].includes(emdSt);
    const emdPaidDate = hasEmdPaid ? new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10) : null;
    const emdRef = hasEmdPaid ? `EMD-UTR-${202600 + i}` : null;
    const techStatus = ['TECHNICAL_OPENED', 'FINANCIAL_OPENED', 'WON'].includes(st) ? 'QUALIFIED' : 'PENDING';
    const finStatus = st === 'WON' ? 'L1_LOWEST' : st === 'REJECTED' ? 'NOT_L1' : 'PENDING';

    const res = await pool.query(
      `INSERT INTO tenders (
        tender_number, title, department, category, location,
        estimated_value, quotation_amount, emd_amount, emd_status,
        emd_paid_date, emd_reference, submission_deadline,
        technical_bid_date, technical_bid_status,
        financial_bid_date, financial_bid_status,
        status, requirements_notes, assigned_manager_id, created_by
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10::date, $11, $12::date,
        $13::date, $14,
        $15::date, $16,
        $17, $18, $19, $20
      ) RETURNING id`,
      [
        num,
        tenderTitles[i],
        dept,
        cat,
        loc,
        estVal,
        quotVal,
        emdAmt,
        emdSt,
        emdPaidDate,
        emdRef,
        subDate,
        techDate,
        techStatus,
        finDate,
        finStatus,
        st,
        `Class-A civil contractor registration, ISO 9001, 5-year ${cat.toLowerCase()} experience required.`,
        tenderMgrId,
        ownerId,
      ]
    );
    tenderIds.push(res.rows[0].id);

    if (i < 8) {
      await pool.query(
        `INSERT INTO tender_expenses (tender_id, description, category, amount, recorded_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [res.rows[0].id, 'Tender Document Fee & Processing Charges', 'DOCUMENT_FEE', 25000 + i * 5000, accountantId]
      );
    }
  }

  // 3. Seed 12 Projects from the 12 WON tenders
  const projectConfigs = [
    { idx: 0, wo: 'WO-2026-001', amt: 180000000, dur: 12, phys: 68, fin: 62, status: 'ACTIVE', pm: pmWestId, green: true, delayed: false },
    { idx: 1, wo: 'WO-2026-002', amt: 92000000, dur: 10, phys: 54, fin: 48, status: 'ACTIVE', pm: pmWestId, green: false, delayed: false },
    { idx: 2, wo: 'WO-2026-003', amt: 145000000, dur: 18, phys: 42, fin: 38, status: 'DELAYED', pm: pmCentralId, green: false, delayed: true },
    { idx: 3, wo: 'WO-2026-004', amt: 110000000, dur: 12, phys: 81, fin: 78, status: 'ACTIVE', pm: pmWestId, green: true, delayed: false },
    { idx: 4, wo: 'WO-2026-005', amt: 76000000, dur: 9, phys: 95, fin: 90, status: 'COMPLETED', pm: pmCentralId, green: true, delayed: false },
    { idx: 5, wo: 'WO-2026-006', amt: 128000000, dur: 14, phys: 35, fin: 30, status: 'DELAYED', pm: pmCentralId, green: false, delayed: true },
    { idx: 6, wo: 'WO-2026-007', amt: 88000000, dur: 12, phys: 60, fin: 55, status: 'ACTIVE', pm: pmWestId, green: true, delayed: false },
    { idx: 7, wo: 'WO-2026-008', amt: 64000000, dur: 8, phys: 72, fin: 66, status: 'ACTIVE', pm: pmWestId, green: false, delayed: false },
    { idx: 8, wo: 'WO-2026-009', amt: 105000000, dur: 15, phys: 48, fin: 44, status: 'ACTIVE', pm: pmCentralId, green: true, delayed: false },
    { idx: 9, wo: 'WO-2026-010', amt: 132000000, dur: 16, phys: 29, fin: 25, status: 'ACTIVE', pm: pmCentralId, green: false, delayed: false },
    { idx: 10, wo: 'WO-2026-011', amt: 154000000, dur: 18, phys: 51, fin: 47, status: 'ACTIVE', pm: pmWestId, green: true, delayed: false },
    { idx: 11, wo: 'WO-2026-012', amt: 52000000, dur: 6, phys: 88, fin: 84, status: 'ACTIVE', pm: pmCentralId, green: false, delayed: false },
  ];

  const projectIds: string[] = [];
  for (const pc of projectConfigs) {
    const i = pc.idx;
    const deadlineDate = new Date(Date.now() + (pc.dur * 30 - 180) * 86400000).toISOString().slice(0, 10);
    const res = await pool.query(
      `INSERT INTO projects (
        tender_id, work_order_number, name, site_location, category, client_department,
        contract_amount, duration_months, start_date, completion_deadline,
        physical_progress, financial_progress, status, completion_certificate_status, project_manager_id
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, CURRENT_DATE - INTERVAL '180 days',
        $14::date,
        $9, $10, $11, $12, $13
      ) RETURNING id`,
      [
        tenderIds[i],
        pc.wo,
        tenderTitles[i],
        locations[i % locations.length],
        categories[i % categories.length],
        departments[i % departments.length],
        pc.amt,
        pc.dur,
        pc.phys,
        pc.fin,
        pc.status,
        pc.status === 'COMPLETED' ? 'ISSUED' : 'PENDING',
        pc.pm,
        deadlineDate,
      ]
    );
    const projectId = res.rows[0].id;
    projectIds.push(projectId);

    // Assign PM & Site Staff
    await pool.query(
      `INSERT INTO project_assignments (project_id, user_id, site_role) VALUES ($1, $2, 'PROJECT_MANAGER')`,
      [projectId, pc.pm]
    );
    await pool.query(
      `INSERT INTO project_assignments (project_id, user_id, site_role) VALUES ($1, $2, 'SITE_STAFF')`,
      [projectId, i % 2 === 0 ? sitePuneId : siteNashikId]
    );

    // Seed 13 checklist items
    for (let c = 0; c < DEFAULT_CHECKLIST_ITEMS.length; c++) {
      const item = DEFAULT_CHECKLIST_ITEMS[c];
      const isDone = pc.green ? true : c < 10; // non-green projects have last 3 items pending
      await pool.query(
        `INSERT INTO project_checklists (
          project_id, title, category, is_required, status, assigned_to, due_date, completed_at, sort_order
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE + INTERVAL '15 days', $7, $8)`,
        [
          projectId,
          item.title,
          item.category,
          item.is_required,
          isDone ? 'COMPLETED' : 'PENDING',
          c % 2 === 0 ? pmWestId : accountantId,
          isDone ? new Date() : null,
          c + 1,
        ]
      );
    }

    // Seed monthly targets for the ₹18 Cr 12-month project (and first 6 months for others)
    const monthsCount = i === 0 ? 12 : 6;
    const monthlyTarget = Math.round(pc.amt / pc.dur);
    for (let m = 1; m <= monthsCount; m++) {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const actualFactor = m <= 8 ? (m === 3 || m === 6 ? 0.85 : 1.04) : 0;
      await pool.query(
        `INSERT INTO monthly_targets (
          project_id, month_index, month_label, target_amount, actual_amount, target_physical_pct, actual_physical_pct
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          projectId,
          m,
          `${monthNames[(m - 1) % 12]} 2026`,
          monthlyTarget,
          Math.round(monthlyTarget * actualFactor),
          Math.min(100, Math.round((m / pc.dur) * 100)),
          m <= 8 ? Math.min(100, Math.round((m / pc.dur) * 100 * actualFactor)) : 0,
        ]
      );
    }

    // Seed Bills (RA Bills + Final Bill for completed)
    await pool.query(
      `INSERT INTO bills (project_id, bill_number, bill_type, amount, paid_amount, status, generated_date, submitted_date, approved_date, paid_date, created_by)
       VALUES ($1, $2, 'RA_BILL', $3, $3, 'PAID', CURRENT_DATE - INTERVAL '90 days', CURRENT_DATE - INTERVAL '85 days', CURRENT_DATE - INTERVAL '75 days', CURRENT_DATE - INTERVAL '65 days', $4)`,
      [projectId, `${pc.wo}-RA-01`, Math.round(pc.amt * 0.25), accountantId]
    );
    await pool.query(
      `INSERT INTO bills (project_id, bill_number, bill_type, amount, paid_amount, status, generated_date, submitted_date, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE - INTERVAL '15 days', CURRENT_DATE - INTERVAL '10 days', $7)`,
      [
        projectId,
        pc.status === 'COMPLETED' ? `${pc.wo}-FINAL` : `${pc.wo}-RA-02`,
        pc.status === 'COMPLETED' ? 'FINAL_BILL' : 'RA_BILL',
        Math.round(pc.amt * 0.2),
        0,
        i % 2 === 0 ? 'SUBMITTED' : 'APPROVED',
        accountantId,
      ]
    );

    // Seed Project Expenses
    await pool.query(
      `INSERT INTO project_expenses (project_id, category, vendor_name, description, amount, expense_date, bill_reference, recorded_by)
       VALUES
       ($1, 'MATERIALS', 'UltraTech Bulk Cement', 'OPC 53 Grade Cement & Aggregates', $2, CURRENT_DATE - INTERVAL '25 days', 'INV-UT-881', $4),
       ($1, 'LABOUR', 'Site Subcontractor Crew', 'Monthly Skilled & Unskilled Labour', $3, CURRENT_DATE - INTERVAL '12 days', 'LAB-2026-09', $4)`,
      [projectId, Math.round(pc.amt * 0.14), Math.round(pc.amt * 0.08), accountantId]
    );

    // Seed Daily Site Updates
    await pool.query(
      `INSERT INTO daily_updates (project_id, update_date, work_summary, completed_work, pending_work, delays_or_blockers, physical_progress_after, workers_on_site, logged_by)
       VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, $7, $8)`,
      [
        projectId,
        `Sub-base compaction and RCC retaining wall pouring at ${locations[i % locations.length]} site.`,
        '420m kerb stone alignment and 180 cum M30 concrete pour completed.',
        'Bituminous macadam wearing coat & street light pole grouting.',
        pc.delayed ? 'Utility cable shifting clearance awaited from electricity board.' : 'None',
        pc.phys,
        24 + (i % 15),
        i % 2 === 0 ? sitePuneId : siteNashikId,
      ]
    );
  }

  // 4. Seed Employees & Today's Attendance
  const empDesignations = ['Site Engineer', 'Junior Engineer', 'Foreman', 'Mason', 'Surveyor', 'Safety Officer'];
  const empNames = [
    'Arjun Shinde', 'Prakash Jadhav', 'Sanjay Pawar', 'Deepak Mane', 'Nitin More', 'Mahesh Rajgor',
    'Ganesh Kadam', 'Rahul Bhosale', 'Santosh Kale', 'Vinod Gaikwad', 'Ashok Sawant', 'Manoj Deshpande',
    'Sunil Salunkhe', 'Vijay Jagtap', 'Amol Gokhale', 'Pravin Kulkarni', 'Sagar Rane', 'Tushar Bane',
  ];

  for (let e = 0; e < empNames.length; e++) {
    const projId = projectIds[e % projectIds.length];
    const empRes = await pool.query(
      `INSERT INTO employees (employee_code, full_name, designation, phone, daily_wage, assigned_project_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        `EMP-${String(e + 1).padStart(3, '0')}`,
        empNames[e],
        empDesignations[e % empDesignations.length],
        `+91 98765 ${10000 + e}`,
        850 + (e % 4) * 250,
        projId,
      ]
    );
    const status = e % 7 === 0 ? 'ABSENT' : e % 9 === 0 ? 'HALF_DAY' : 'PRESENT';
    await pool.query(
      `INSERT INTO attendance (employee_id, project_id, attendance_date, status, check_in_time, marked_by)
       VALUES ($1, $2, CURRENT_DATE, $3, $4, $5)`,
      [empRes.rows[0].id, projId, status, status === 'ABSENT' ? null : '08:45 AM', sitePuneId]
    );
  }

  // 5. Seed Notifications & Audit Logs
  await pool.query(
    `INSERT INTO notifications (user_id, title, message, severity, entity_type)
     VALUES
     ($1, '3 EMD Refunds Pending', 'Rejected tenders TND-2026-021, 022 have pending EMD refund follow-ups.', 'URGENT', 'TENDER'),
     ($1, 'Insurance Policy Pending on WO-2026-002', 'Workmen Compensation & CAR Insurance checklist item is RED/PENDING.', 'WARNING', 'PROJECT'),
     ($2, 'Upcoming Bid Submission Deadline', 'TND-2026-013 Outer Bypass Resurfacing due within 14 days.', 'INFO', 'TENDER')`,
    [ownerId, tenderMgrId]
  );

  await pool.query(
    `INSERT INTO audit_logs (actor_id, actor_name, action, entity_type, details)
     VALUES
     ($1, 'Rajesh Deshmukh', 'SYSTEM_SEED', 'SYSTEM', '{"message": "Initialized Civil Contractor ERP demo dataset"}'),
     ($2, 'Anita Kulkarni', 'TENDER_AWARDED', 'TENDER', '{"tender_number": "TND-2026-001", "contract_amount": 180000000}')`,
    [ownerId, tenderMgrId]
  );

  console.log('Seed completed successfully!');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
