import { Router } from 'express';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, async (req, res) => {
  const user = req.user!;
  const isSiteScoped = user.role === 'PROJECT_MANAGER' || user.role === 'SITE_STAFF';

  const projectFilterJoin = isSiteScoped
    ? `LEFT JOIN project_assignments pa ON pa.project_id = p.id AND pa.user_id = $1`
    : '';
  const projectFilterWhere = isSiteScoped
    ? `WHERE (p.project_manager_id = $1 OR pa.user_id = $1)`
    : '';
  const projectParams = isSiteScoped ? [user.id] : [];

  const [
    tenderStats,
    emdStats,
    projectStats,
    billStats,
    attendanceStats,
    siteStatuses,
    pendingChecklists,
    upcomingTenders,
  ] = await Promise.all([
    query(`
      SELECT
        COUNT(*)::int AS total_tenders,
        COUNT(*) FILTER (WHERE status = 'WON')::int AS won_tenders,
        COUNT(*) FILTER (WHERE status IN ('SUBMITTED','TECHNICAL_OPENED','FINANCIAL_OPENED'))::int AS open_tenders,
        COUNT(*) FILTER (WHERE status = 'REJECTED')::int AS rejected_tenders
      FROM tenders
    `),
    query(`
      SELECT
        COUNT(*) FILTER (WHERE emd_status IN ('PENDING','REFUND_REQUESTED'))::int AS pending_emd_count,
        COALESCE(SUM(emd_amount) FILTER (WHERE emd_status IN ('PENDING','REFUND_REQUESTED')), 0)::numeric AS pending_emd_amount
      FROM tenders
    `),
    query(
      `
      SELECT
        COUNT(DISTINCT p.id)::int AS total_projects,
        COUNT(DISTINCT p.id) FILTER (WHERE p.status IN ('ACTIVE','DELAYED','PLANNING'))::int AS active_projects,
        COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'DELAYED')::int AS delayed_projects,
        COALESCE(SUM(p.contract_amount), 0)::numeric AS total_contract_value,
        COALESCE(ROUND(AVG(p.physical_progress), 1), 0)::numeric AS avg_physical_progress,
        COALESCE(ROUND(AVG(p.financial_progress), 1), 0)::numeric AS avg_financial_progress
      FROM projects p
      ${projectFilterJoin}
      ${projectFilterWhere}
    `,
      projectParams
    ),
    query(
      `
      SELECT
        COUNT(*) FILTER (WHERE b.status IN ('GENERATED','SUBMITTED','APPROVED'))::int AS pending_bills_count,
        COALESCE(SUM(b.amount - b.paid_amount) FILTER (WHERE b.status != 'PAID'), 0)::numeric AS outstanding_amount
      FROM bills b
      JOIN projects p ON p.id = b.project_id
      ${projectFilterJoin}
      ${projectFilterWhere}
    `,
      projectParams
    ),
    query(
      `
      SELECT
        COUNT(*) FILTER (WHERE a.attendance_date = CURRENT_DATE AND a.status = 'PRESENT')::int AS present_today,
        COUNT(*) FILTER (WHERE a.attendance_date = CURRENT_DATE)::int AS marked_today,
        (SELECT COUNT(*)::int FROM employees WHERE is_active = TRUE) AS total_employees
      FROM attendance a
      JOIN projects p ON p.id = a.project_id
      ${projectFilterJoin}
      ${projectFilterWhere}
    `,
      projectParams
    ),
    query(
      `
      SELECT
        p.id,
        p.work_order_number,
        p.name,
        p.site_location,
        p.category,
        p.contract_amount,
        p.physical_progress,
        p.financial_progress,
        p.status,
        p.completion_deadline,
        u.full_name AS project_manager_name,
        COUNT(pc.id) FILTER (WHERE pc.is_required = TRUE)::int AS required_checklist_count,
        COUNT(pc.id) FILTER (WHERE pc.is_required = TRUE AND pc.status = 'COMPLETED')::int AS completed_required_count,
        CASE
          WHEN COUNT(pc.id) FILTER (WHERE pc.is_required = TRUE AND pc.status != 'COMPLETED') = 0
               AND COUNT(pc.id) FILTER (WHERE pc.is_required = TRUE) > 0
          THEN 'GREEN'
          ELSE 'RED'
        END AS checklist_health
      FROM projects p
      LEFT JOIN users u ON u.id = p.project_manager_id
      LEFT JOIN project_checklists pc ON pc.project_id = p.id
      ${projectFilterJoin}
      ${projectFilterWhere}
      GROUP BY p.id, u.full_name
      ORDER BY p.created_at DESC
    `,
      projectParams
    ),
    query(
      `
      SELECT
        pc.id,
        pc.title,
        pc.status,
        pc.due_date,
        p.id AS project_id,
        p.work_order_number,
        p.name AS project_name,
        u.full_name AS assignee_name
      FROM project_checklists pc
      JOIN projects p ON p.id = pc.project_id
      LEFT JOIN users u ON u.id = pc.assigned_to
      ${projectFilterJoin}
      ${isSiteScoped ? 'WHERE (p.project_manager_id = $1 OR pa.user_id = $1) AND pc.is_required = TRUE AND pc.status != \'COMPLETED\'' : 'WHERE pc.is_required = TRUE AND pc.status != \'COMPLETED\''}
      ORDER BY pc.due_date ASC NULLS LAST
      LIMIT 8
    `,
      projectParams
    ),
    query(`
      SELECT id, tender_number, title, submission_deadline, emd_status
      FROM tenders
      WHERE status IN ('DRAFT','SUBMITTED')
        AND submission_deadline >= CURRENT_DATE
      ORDER BY submission_deadline ASC
      LIMIT 5
    `),
  ]);

  const incompleteProjectsCount = siteStatuses.rows.filter(
    (s) => s.checklist_health !== 'GREEN'
  ).length;

  res.json({
    kpis: {
      totalTenders: tenderStats.rows[0].total_tenders,
      wonTenders: tenderStats.rows[0].won_tenders,
      openTenders: tenderStats.rows[0].open_tenders,
      rejectedTenders: tenderStats.rows[0].rejected_tenders,
      activeProjects: projectStats.rows[0].active_projects,
      totalProjects: projectStats.rows[0].total_projects,
      delayedProjects: projectStats.rows[0].delayed_projects,
      totalContractValue: Number(projectStats.rows[0].total_contract_value),
      avgPhysicalProgress: Number(projectStats.rows[0].avg_physical_progress),
      avgFinancialProgress: Number(projectStats.rows[0].avg_financial_progress),
      pendingEmdCount: emdStats.rows[0].pending_emd_count,
      pendingEmdAmount: Number(emdStats.rows[0].pending_emd_amount),
      pendingBillsCount: billStats.rows[0].pending_bills_count,
      outstandingPayments: Number(billStats.rows[0].outstanding_amount),
      incompleteChecklistProjects: incompleteProjectsCount,
      presentToday: attendanceStats.rows[0].present_today,
      markedToday: attendanceStats.rows[0].marked_today,
      totalEmployees: attendanceStats.rows[0].total_employees,
    },
    siteStatuses: siteStatuses.rows,
    pendingChecklists: pendingChecklists.rows,
    upcomingTenders: upcomingTenders.rows,
  });
});

export default router;
