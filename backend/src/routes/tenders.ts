import { Router } from 'express';
import { z } from 'zod';
import { pool, query } from '../config/db.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

const router = Router();

const DEFAULT_WORK_ORDER_CHECKLIST = [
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

router.get('/', authenticate, async (req, res) => {
  const { status, category, emdStatus, search } = req.query;
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (typeof status === 'string' && status) {
    params.push(status);
    conditions.push(`t.status = $${params.length}`);
  }
  if (typeof category === 'string' && category) {
    params.push(category);
    conditions.push(`t.category = $${params.length}`);
  }
  if (typeof emdStatus === 'string' && emdStatus) {
    params.push(emdStatus);
    conditions.push(`t.emd_status = $${params.length}`);
  }
  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(`(t.title ILIKE $${params.length} OR t.tender_number ILIKE $${params.length} OR t.department ILIKE $${params.length})`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `
    SELECT
      t.*,
      u.full_name AS assigned_manager_name,
      COALESCE(SUM(te.amount), 0)::numeric AS total_expenses,
      p.id AS project_id,
      p.work_order_number
    FROM tenders t
    LEFT JOIN users u ON u.id = t.assigned_manager_id
    LEFT JOIN tender_expenses te ON te.tender_id = t.id
    LEFT JOIN projects p ON p.tender_id = t.id
    ${where}
    GROUP BY t.id, u.full_name, p.id, p.work_order_number
    ORDER BY t.created_at DESC
    `,
    params
  );

  res.json(result.rows);
});

const createTenderSchema = z.object({
  tenderNumber: z.string().min(2),
  title: z.string().min(3),
  department: z.string().min(2),
  category: z.enum(['ROAD', 'DRAINAGE', 'BUILDING', 'INFRASTRUCTURE']),
  location: z.string().min(2),
  estimatedValue: z.number().nonnegative(),
  quotationAmount: z.number().nonnegative(),
  emdAmount: z.number().nonnegative(),
  submissionDeadline: z.string(),
  assignedManagerId: z.string().uuid().optional().nullable(),
  requirementsNotes: z.string().optional(),
});

router.post('/', authenticate, requireRoles('TENDER_MANAGER'), async (req, res) => {
  const parsed = createTenderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid tender input' });
    return;
  }
  const d = parsed.data;
  try {
    const result = await query(
      `INSERT INTO tenders (
        tender_number, title, department, category, location,
        estimated_value, quotation_amount, emd_amount, submission_deadline,
        assigned_manager_id, requirements_notes, created_by
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      RETURNING *`,
      [
        d.tenderNumber,
        d.title,
        d.department,
        d.category,
        d.location,
        d.estimatedValue,
        d.quotationAmount,
        d.emdAmount,
        d.submissionDeadline,
        d.assignedManagerId ?? null,
        d.requirementsNotes ?? null,
        req.user!.id,
      ]
    );
    await logAudit(req.user, 'TENDER_CREATED', 'TENDER', result.rows[0].id, {
      tenderNumber: d.tenderNumber,
      title: d.title,
    });
    res.status(201).json(result.rows[0]);
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({ error: 'Tender number already exists' });
      return;
    }
    throw err;
  }
});

router.patch('/:id', authenticate, requireRoles('TENDER_MANAGER', 'ACCOUNTANT'), async (req, res) => {
  const { id } = req.params;
  const allowedFields: Record<string, string> = {
    status: 'status',
    emdStatus: 'emd_status',
    emdReference: 'emd_reference',
    emdPaidDate: 'emd_paid_date',
    emdRefundDate: 'emd_refund_date',
    technicalBidStatus: 'technical_bid_status',
    technicalBidDate: 'technical_bid_date',
    financialBidStatus: 'financial_bid_status',
    financialBidDate: 'financial_bid_date',
    quotationAmount: 'quotation_amount',
    assignedManagerId: 'assigned_manager_id',
    requirementsNotes: 'requirements_notes',
  };

  const sets: string[] = [];
  const params: unknown[] = [];

  for (const [bodyKey, col] of Object.entries(allowedFields)) {
    if (req.body[bodyKey] !== undefined) {
      params.push(req.body[bodyKey]);
      sets.push(`${col} = $${params.length}`);
    }
  }

  if (sets.length === 0) {
    res.status(400).json({ error: 'No updatable fields provided' });
    return;
  }

  params.push(id);
  const result = await query(
    `UPDATE tenders SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
    params
  );
  if (result.rowCount === 0) {
    res.status(404).json({ error: 'Tender not found' });
    return;
  }

  await logAudit(req.user, 'TENDER_UPDATED', 'TENDER', id, req.body);
  res.json(result.rows[0]);
});

router.get('/:id/expenses', authenticate, async (req, res) => {
  const result = await query(
    `SELECT te.*, u.full_name AS recorded_by_name
     FROM tender_expenses te
     LEFT JOIN users u ON u.id = te.recorded_by
     WHERE te.tender_id = $1
     ORDER BY te.expense_date DESC`,
    [req.params.id]
  );
  res.json(result.rows);
});

router.post('/:id/expenses', authenticate, requireRoles('TENDER_MANAGER', 'ACCOUNTANT'), async (req, res) => {
  const { description, category, amount, expenseDate } = req.body;
  if (!description || !category || typeof amount !== 'number' || amount < 0) {
    res.status(400).json({ error: 'Valid description, category, and non-negative amount required' });
    return;
  }
  const result = await query(
    `INSERT INTO tender_expenses (tender_id, description, category, amount, expense_date, recorded_by)
     VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6) RETURNING *`,
    [req.params.id, description, category, amount, expenseDate ?? null, req.user!.id]
  );
  await logAudit(req.user, 'TENDER_EXPENSE_ADDED', 'TENDER', req.params.id, { description, amount });
  res.status(201).json(result.rows[0]);
});

const awardSchema = z.object({
  workOrderNumber: z.string().min(2),
  contractAmount: z.number().positive(),
  durationMonths: z.number().int().positive(),
  startDate: z.string(),
  completionDeadline: z.string(),
  projectManagerId: z.string().uuid().optional().nullable(),
});

router.post('/:id/award', authenticate, requireRoles('TENDER_MANAGER'), async (req, res) => {
  const parsed = awardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid work order details' });
    return;
  }
  const d = parsed.data;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const tRes = await client.query('SELECT * FROM tenders WHERE id = $1', [req.params.id]);
    if (tRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Tender not found' });
      return;
    }
    const tender = tRes.rows[0];

    await client.query(
      `UPDATE tenders SET status = 'WON', financial_bid_status = 'L1_LOWEST', updated_at = NOW() WHERE id = $1`,
      [tender.id]
    );

    const pRes = await client.query(
      `INSERT INTO projects (
        tender_id, work_order_number, name, site_location, category, client_department,
        contract_amount, duration_months, start_date, completion_deadline, project_manager_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        tender.id,
        d.workOrderNumber,
        tender.title,
        tender.location,
        tender.category,
        tender.department,
        d.contractAmount,
        d.durationMonths,
        d.startDate,
        d.completionDeadline,
        d.projectManagerId ?? null,
      ]
    );
    const project = pRes.rows[0];

    if (d.projectManagerId) {
      await client.query(
        `INSERT INTO project_assignments (project_id, user_id, site_role) VALUES ($1, $2, 'PROJECT_MANAGER')
         ON CONFLICT (project_id, user_id) DO NOTHING`,
        [project.id, d.projectManagerId]
      );
    }

    for (let i = 0; i < DEFAULT_WORK_ORDER_CHECKLIST.length; i++) {
      const title = DEFAULT_WORK_ORDER_CHECKLIST[i];
      const cat = i < 2 || i === 5 || i === 8 || i === 9 ? 'CONTRACT' : i >= 11 ? 'CLOSURE' : 'COMPLIANCE';
      await client.query(
        `INSERT INTO project_checklists (project_id, title, category, is_required, status, assigned_to, sort_order)
         VALUES ($1, $2, $3, $4, 'PENDING', $5, $6)`,
        [project.id, title, cat, i !== 8, d.projectManagerId ?? null, i + 1]
      );
    }

    const monthlyTarget = Math.round(d.contractAmount / d.durationMonths);
    for (let m = 1; m <= d.durationMonths; m++) {
      await client.query(
        `INSERT INTO monthly_targets (project_id, month_index, month_label, target_amount, target_physical_pct)
         VALUES ($1, $2, $3, $4, $5)`,
        [project.id, m, `Month ${m}`, monthlyTarget, Math.min(100, Math.round((m / d.durationMonths) * 100))]
      );
    }

    await client.query('COMMIT');
    await logAudit(req.user, 'TENDER_AWARDED_TO_PROJECT', 'PROJECT', project.id, {
      tenderId: tender.id,
      workOrderNumber: d.workOrderNumber,
    });
    res.status(201).json(project);
  } catch (err: unknown) {
    await client.query('ROLLBACK');
    const pgErr = err as { code?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({ error: 'Work order number or project for this tender already exists' });
      return;
    }
    throw err;
  } finally {
    client.release();
  }
});

export default router;
