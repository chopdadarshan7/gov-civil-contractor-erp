import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

const router = Router();

router.get('/summary', authenticate, requireRoles('ACCOUNTANT', 'PROJECT_MANAGER', 'TENDER_MANAGER'), async (_req, res) => {
  const [totals, projectWise] = await Promise.all([
    query(`
      SELECT
        (SELECT COALESCE(SUM(contract_amount), 0)::numeric FROM projects) AS total_contract_value,
        (SELECT COALESCE(SUM(amount), 0)::numeric FROM bills) AS total_billed,
        (SELECT COALESCE(SUM(paid_amount), 0)::numeric FROM bills) AS total_received,
        (SELECT COALESCE(SUM(amount - paid_amount), 0)::numeric FROM bills WHERE status != 'PAID') AS total_outstanding,
        (SELECT COALESCE(SUM(amount), 0)::numeric FROM project_expenses) AS total_project_expenses,
        (SELECT COALESCE(SUM(amount), 0)::numeric FROM tender_expenses) AS total_tender_expenses
    `),
    query(`
      SELECT
        p.id,
        p.work_order_number,
        p.name,
        p.contract_amount,
        p.financial_progress,
        COALESCE(SUM(DISTINCT b.amount), 0)::numeric AS billed_amount,
        COALESCE(SUM(DISTINCT b.paid_amount), 0)::numeric AS paid_amount,
        COALESCE((SELECT SUM(pe.amount) FROM project_expenses pe WHERE pe.project_id = p.id), 0)::numeric AS expenses_amount
      FROM projects p
      LEFT JOIN bills b ON b.project_id = p.id
      GROUP BY p.id
      ORDER BY p.contract_amount DESC
    `),
  ]);

  res.json({
    totals: totals.rows[0],
    projectWise: projectWise.rows,
  });
});

router.get('/bills', authenticate, async (req, res) => {
  const { projectId, status } = req.query;
  const conds: string[] = [];
  const params: unknown[] = [];
  if (typeof projectId === 'string' && projectId) {
    params.push(projectId);
    conds.push(`b.project_id = $${params.length}`);
  }
  if (typeof status === 'string' && status) {
    params.push(status);
    conds.push(`b.status = $${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const result = await query(
    `SELECT b.*, p.work_order_number, p.name AS project_name
     FROM bills b
     JOIN projects p ON p.id = b.project_id
     ${where}
     ORDER BY b.generated_date DESC`,
    params
  );
  res.json(result.rows);
});

const billSchema = z.object({
  projectId: z.string().uuid(),
  billNumber: z.string().min(2),
  billType: z.enum(['RA_BILL', 'FINAL_BILL']).default('RA_BILL'),
  amount: z.number().positive(),
  notes: z.string().optional(),
});

router.post('/bills', authenticate, requireRoles('ACCOUNTANT', 'PROJECT_MANAGER'), async (req, res) => {
  const parsed = billSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bill payload' });
    return;
  }
  const d = parsed.data;
  const result = await query(
    `INSERT INTO bills (project_id, bill_number, bill_type, amount, notes, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [d.projectId, d.billNumber, d.billType, d.amount, d.notes ?? null, req.user!.id]
  );
  await logAudit(req.user, 'BILL_GENERATED', 'BILL', result.rows[0].id, {
    billNumber: d.billNumber,
    amount: d.amount,
  });
  res.status(201).json(result.rows[0]);
});

router.patch('/bills/:id', authenticate, requireRoles('ACCOUNTANT'), async (req, res) => {
  const { status, paidAmount } = req.body;
  const bRes = await query('SELECT * FROM bills WHERE id = $1', [req.params.id]);
  if (bRes.rowCount === 0) {
    res.status(404).json({ error: 'Bill not found' });
    return;
  }
  const bill = bRes.rows[0];
  const nextStatus = status ?? bill.status;
  const nextPaid = paidAmount !== undefined ? Number(paidAmount) : Number(bill.paid_amount);

  const result = await query(
    `UPDATE bills
     SET status = $1,
         paid_amount = $2,
         submitted_date = CASE WHEN $1 = 'SUBMITTED' AND submitted_date IS NULL THEN CURRENT_DATE ELSE submitted_date END,
         approved_date = CASE WHEN $1 = 'APPROVED' AND approved_date IS NULL THEN CURRENT_DATE ELSE approved_date END,
         paid_date = CASE WHEN $1 = 'PAID' AND paid_date IS NULL THEN CURRENT_DATE ELSE paid_date END
     WHERE id = $3 RETURNING *`,
    [nextStatus, nextPaid, req.params.id]
  );

  // Recalculate project financial progress from total paid/billed vs contract
  await query(
    `UPDATE projects p
     SET financial_progress = LEAST(100, ROUND((
       SELECT COALESCE(SUM(b.amount), 0) FROM bills b WHERE b.project_id = p.id
     ) / NULLIF(p.contract_amount, 0) * 100, 1))
     WHERE p.id = $1`,
    [bill.project_id]
  );

  await logAudit(req.user, 'BILL_UPDATED', 'BILL', req.params.id, { status: nextStatus, paidAmount: nextPaid });
  res.json(result.rows[0]);
});

router.get('/expenses', authenticate, async (req, res) => {
  const { projectId } = req.query;
  const params: unknown[] = [];
  const where = typeof projectId === 'string' && projectId ? (params.push(projectId), 'WHERE pe.project_id = $1') : '';
  const result = await query(
    `SELECT pe.*, p.work_order_number, p.name AS project_name, u.full_name AS recorded_by_name
     FROM project_expenses pe
     JOIN projects p ON p.id = pe.project_id
     LEFT JOIN users u ON u.id = pe.recorded_by
     ${where}
     ORDER BY pe.expense_date DESC`,
    params
  );
  res.json(result.rows);
});

const expenseSchema = z.object({
  projectId: z.string().uuid(),
  category: z.string().min(2),
  vendorName: z.string().optional(),
  description: z.string().min(2),
  amount: z.number().positive(),
  expenseDate: z.string().optional(),
  billReference: z.string().optional(),
});

router.post('/expenses', authenticate, requireRoles('ACCOUNTANT', 'PROJECT_MANAGER'), async (req, res) => {
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid expense' });
    return;
  }
  const d = parsed.data;
  const result = await query(
    `INSERT INTO project_expenses (project_id, category, vendor_name, description, amount, expense_date, bill_reference, recorded_by)
     VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7,$8) RETURNING *`,
    [
      d.projectId,
      d.category,
      d.vendorName ?? null,
      d.description,
      d.amount,
      d.expenseDate ?? null,
      d.billReference ?? null,
      req.user!.id,
    ]
  );
  await logAudit(req.user, 'EXPENSE_RECORDED', 'EXPENSE', result.rows[0].id, {
    projectId: d.projectId,
    amount: d.amount,
  });
  res.status(201).json(result.rows[0]);
});

export default router;
