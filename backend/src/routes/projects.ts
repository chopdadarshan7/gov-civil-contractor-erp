import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, canAccessProject, requireRoles } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

const router = Router();

router.get('/', authenticate, async (req, res) => {
  const user = req.user!;
  const isSiteScoped = user.role === 'PROJECT_MANAGER' || user.role === 'SITE_STAFF';
  const params = isSiteScoped ? [user.id] : [];

  const result = await query(
    `
    SELECT
      p.*,
      u.full_name AS project_manager_name,
      COALESCE(
        (SELECT STRING_AGG(DISTINCT usr.full_name, ', ')
         FROM project_assignments pa2
         JOIN users usr ON usr.id = pa2.user_id
         WHERE pa2.project_id = p.id),
        ''
      ) AS assigned_staff_names,
      COALESCE(
        (SELECT STRING_AGG(DISTINCT emp.full_name, ', ')
         FROM employees emp
         WHERE emp.assigned_project_id = p.id),
        ''
      ) AS site_employee_names,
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
    ${isSiteScoped ? 'LEFT JOIN project_assignments pa ON pa.project_id = p.id AND pa.user_id = $1 WHERE (p.project_manager_id = $1 OR pa.user_id = $1)' : ''}
    GROUP BY p.id, u.full_name
    ORDER BY p.created_at DESC
    `,
    params
  );

  res.json(result.rows);
});

router.get('/:id', authenticate, async (req, res) => {
  const projectId = req.params.id;
  if (!(await canAccessProject(req.user!, projectId))) {
    res.status(403).json({ error: 'Forbidden: not assigned to this site' });
    return;
  }

  const pRes = await query(
    `SELECT p.*, u.full_name AS project_manager_name
     FROM projects p
     LEFT JOIN users u ON u.id = p.project_manager_id
     WHERE p.id = $1`,
    [projectId]
  );
  if (pRes.rowCount === 0) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  const [checklists, dailyUpdates, monthlyTargets, bills, expenses, assignments, documents] =
    await Promise.all([
      query(
        `SELECT pc.*, u.full_name AS assignee_name
         FROM project_checklists pc
         LEFT JOIN users u ON u.id = pc.assigned_to
         WHERE pc.project_id = $1
         ORDER BY pc.sort_order ASC, pc.created_at ASC`,
        [projectId]
      ),
      query(
        `SELECT du.*, u.full_name AS logged_by_name
         FROM daily_updates du
         LEFT JOIN users u ON u.id = du.logged_by
         WHERE du.project_id = $1
         ORDER BY du.update_date DESC, du.created_at DESC
         LIMIT 30`,
        [projectId]
      ),
      query(
        `SELECT * FROM monthly_targets WHERE project_id = $1 ORDER BY month_index ASC`,
        [projectId]
      ),
      query(
        `SELECT * FROM bills WHERE project_id = $1 ORDER BY generated_date DESC`,
        [projectId]
      ),
      query(
        `SELECT * FROM project_expenses WHERE project_id = $1 ORDER BY expense_date DESC`,
        [projectId]
      ),
      query(
        `SELECT pa.*, u.full_name, u.email, u.role
         FROM project_assignments pa
         JOIN users u ON u.id = pa.user_id
         WHERE pa.project_id = $1`,
        [projectId]
      ),
      query(
        `SELECT d.*, u.full_name AS uploaded_by_name
         FROM documents d
         LEFT JOIN users u ON u.id = d.uploaded_by
         WHERE d.entity_type = 'PROJECT' AND d.entity_id = $1
         ORDER BY d.created_at DESC`,
        [projectId]
      ),
    ]);

  const requiredItems = checklists.rows.filter((c) => c.is_required);
  const allRequiredDone =
    requiredItems.length > 0 && requiredItems.every((c) => c.status === 'COMPLETED');

  res.json({
    project: {
      ...pRes.rows[0],
      checklist_health: allRequiredDone ? 'GREEN' : 'RED',
    },
    checklists: checklists.rows,
    dailyUpdates: dailyUpdates.rows,
    monthlyTargets: monthlyTargets.rows,
    bills: bills.rows,
    expenses: expenses.rows,
    assignments: assignments.rows,
    documents: documents.rows,
  });
});

router.patch('/:id', authenticate, requireRoles('PROJECT_MANAGER', 'ACCOUNTANT'), async (req, res) => {
  const projectId = req.params.id;
  if (!(await canAccessProject(req.user!, projectId))) {
    res.status(403).json({ error: 'Forbidden: not assigned to this site' });
    return;
  }

  const allowed: Record<string, string> = {
    status: 'status',
    physicalProgress: 'physical_progress',
    financialProgress: 'financial_progress',
    completionCertificateStatus: 'completion_certificate_status',
    actualCompletionDate: 'actual_completion_date',
    projectManagerId: 'project_manager_id',
  };

  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [k, col] of Object.entries(allowed)) {
    if (req.body[k] !== undefined) {
      params.push(req.body[k]);
      sets.push(`${col} = $${params.length}`);
    }
  }
  if (!sets.length) {
    res.status(400).json({ error: 'No fields to update' });
    return;
  }
  params.push(projectId);
  const result = await query(
    `UPDATE projects SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
    params
  );
  if (result.rowCount === 0) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  await logAudit(req.user, 'PROJECT_UPDATED', 'PROJECT', projectId, req.body);
  res.json(result.rows[0]);
});

router.patch('/:id/checklists/:itemId', authenticate, async (req, res) => {
  const { id: projectId, itemId } = req.params;
  if (!(await canAccessProject(req.user!, projectId))) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  const { status, assignedTo, notes } = req.body;
  const sets: string[] = [];
  const params: unknown[] = [];

  if (status !== undefined) {
    params.push(status);
    sets.push(`status = $${params.length}`);
    sets.push(status === 'COMPLETED' ? `completed_at = NOW()` : `completed_at = NULL`);
  }
  if (assignedTo !== undefined) {
    params.push(assignedTo || null);
    sets.push(`assigned_to = $${params.length}`);
  }
  if (notes !== undefined) {
    params.push(notes);
    sets.push(`notes = $${params.length}`);
  }
  if (!sets.length) {
    res.status(400).json({ error: 'No updates provided' });
    return;
  }

  params.push(itemId, projectId);
  const result = await query(
    `UPDATE project_checklists SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND project_id = $${params.length} RETURNING *`,
    params
  );
  if (result.rowCount === 0) {
    res.status(404).json({ error: 'Checklist item not found' });
    return;
  }
  await logAudit(req.user, 'CHECKLIST_UPDATED', 'CHECKLIST', itemId, { projectId, status });
  res.json(result.rows[0]);
});

router.post('/:id/checklists', authenticate, requireRoles('PROJECT_MANAGER', 'TENDER_MANAGER'), async (req, res) => {
  const { title, category = 'CONTRACT', isRequired = true, assignedTo, dueDate } = req.body;
  if (!title) {
    res.status(400).json({ error: 'Checklist title is required' });
    return;
  }
  const result = await query(
    `INSERT INTO project_checklists (project_id, title, category, is_required, assigned_to, due_date, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6, 99) RETURNING *`,
    [req.params.id, title, category, isRequired, assignedTo ?? null, dueDate ?? null]
  );
  res.status(201).json(result.rows[0]);
});

const dailyUpdateSchema = z.object({
  workSummary: z.string().min(3),
  completedWork: z.string().min(2),
  pendingWork: z.string().optional(),
  delaysOrBlockers: z.string().optional(),
  physicalProgressAfter: z.number().min(0).max(100).optional(),
  workersOnSite: z.number().int().nonnegative().default(0),
});

router.post('/:id/daily-updates', authenticate, async (req, res) => {
  const projectId = req.params.id;
  if (!(await canAccessProject(req.user!, projectId))) {
    res.status(403).json({ error: 'Forbidden: not assigned to this site' });
    return;
  }
  const parsed = dailyUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update' });
    return;
  }
  const d = parsed.data;
  const result = await query(
    `INSERT INTO daily_updates (
      project_id, work_summary, completed_work, pending_work, delays_or_blockers,
      physical_progress_after, workers_on_site, logged_by
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [
      projectId,
      d.workSummary,
      d.completedWork,
      d.pendingWork ?? null,
      d.delaysOrBlockers ?? null,
      d.physicalProgressAfter ?? null,
      d.workersOnSite,
      req.user!.id,
    ]
  );
  if (d.physicalProgressAfter !== undefined) {
    await query(`UPDATE projects SET physical_progress = $1, updated_at = NOW() WHERE id = $2`, [
      d.physicalProgressAfter,
      projectId,
    ]);
  }
  await logAudit(req.user, 'DAILY_UPDATE_LOGGED', 'PROJECT', projectId, {
    progress: d.physicalProgressAfter,
  });
  res.status(201).json(result.rows[0]);
});

router.post('/:id/assignments', authenticate, requireRoles('PROJECT_MANAGER'), async (req, res) => {
  const { userId, siteRole = 'SITE_STAFF' } = req.body;
  if (!userId) {
    res.status(400).json({ error: 'userId is required' });
    return;
  }
  const result = await query(
    `INSERT INTO project_assignments (project_id, user_id, site_role)
     VALUES ($1, $2, $3)
     ON CONFLICT (project_id, user_id) DO UPDATE SET site_role = EXCLUDED.site_role
     RETURNING *`,
    [req.params.id, userId, siteRole]
  );
  res.status(201).json(result.rows[0]);
});

router.patch('/:id/monthly-targets/:monthIndex', authenticate, requireRoles('PROJECT_MANAGER', 'ACCOUNTANT'), async (req, res) => {
  const { actualAmount, actualPhysicalPct } = req.body;
  const result = await query(
    `UPDATE monthly_targets
     SET actual_amount = COALESCE($1, actual_amount),
         actual_physical_pct = COALESCE($2, actual_physical_pct)
     WHERE project_id = $3 AND month_index = $4
     RETURNING *`,
    [actualAmount ?? null, actualPhysicalPct ?? null, req.params.id, Number(req.params.monthIndex)]
  );
  if (result.rowCount === 0) {
    res.status(404).json({ error: 'Monthly target not found' });
    return;
  }
  res.json(result.rows[0]);
});

export default router;
