import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

const router = Router();

router.get('/employees', authenticate, async (req, res) => {
  const { projectId } = req.query;
  const params: unknown[] = [];
  const where = typeof projectId === 'string' && projectId ? (params.push(projectId), 'WHERE e.assigned_project_id = $1') : '';
  const result = await query(
    `SELECT e.*, p.work_order_number, p.name AS project_name
     FROM employees e
     LEFT JOIN projects p ON p.id = e.assigned_project_id
     ${where}
     ORDER BY e.employee_code ASC`,
    params
  );
  res.json(result.rows);
});

const employeeSchema = z.object({
  employeeCode: z.string().min(2),
  fullName: z.string().min(2),
  designation: z.string().min(2),
  phone: z.string().optional(),
  dailyWage: z.number().nonnegative().default(0),
  assignedProjectId: z.string().uuid().optional().nullable(),
});

router.post('/employees', authenticate, requireRoles('PROJECT_MANAGER', 'ACCOUNTANT'), async (req, res) => {
  const parsed = employeeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid employee' });
    return;
  }
  const d = parsed.data;
  const result = await query(
    `INSERT INTO employees (employee_code, full_name, designation, phone, daily_wage, assigned_project_id)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [d.employeeCode, d.fullName, d.designation, d.phone ?? null, d.dailyWage, d.assignedProjectId ?? null]
  );
  res.status(201).json(result.rows[0]);
});

router.get('/', authenticate, async (req, res) => {
  const { date, projectId } = req.query;
  const targetDate = typeof date === 'string' && date ? date : new Date().toISOString().slice(0, 10);
  const params: unknown[] = [targetDate];
  const projFilter = typeof projectId === 'string' && projectId ? (params.push(projectId), `AND a.project_id = $2`) : '';

  const result = await query(
    `SELECT a.*, e.employee_code, e.full_name, e.designation, p.work_order_number, p.name AS project_name
     FROM attendance a
     JOIN employees e ON e.id = a.employee_id
     JOIN projects p ON p.id = a.project_id
     WHERE a.attendance_date = $1 ${projFilter}
     ORDER BY e.employee_code ASC`,
    params
  );
  res.json(result.rows);
});

const markAttendanceSchema = z.object({
  employeeId: z.string().uuid(),
  projectId: z.string().uuid(),
  attendanceDate: z.string().optional(),
  status: z.enum(['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE']),
  checkInTime: z.string().optional(),
  notes: z.string().optional(),
});

router.post('/', authenticate, async (req, res) => {
  const parsed = markAttendanceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid attendance input' });
    return;
  }
  const d = parsed.data;
  const result = await query(
    `INSERT INTO attendance (employee_id, project_id, attendance_date, status, check_in_time, notes, marked_by)
     VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4, $5, $6, $7)
     ON CONFLICT (employee_id, attendance_date)
     DO UPDATE SET status = EXCLUDED.status, project_id = EXCLUDED.project_id,
                   check_in_time = EXCLUDED.check_in_time, notes = EXCLUDED.notes, marked_by = EXCLUDED.marked_by
     RETURNING *`,
    [
      d.employeeId,
      d.projectId,
      d.attendanceDate ?? null,
      d.status,
      d.checkInTime ?? (d.status === 'ABSENT' ? null : '09:00 AM'),
      d.notes ?? null,
      req.user!.id,
    ]
  );
  await logAudit(req.user, 'ATTENDANCE_MARKED', 'ATTENDANCE', result.rows[0].id, {
    employeeId: d.employeeId,
    status: d.status,
  });
  res.status(201).json(result.rows[0]);
});

router.get('/monthly-summary', authenticate, async (req, res) => {
  const month = typeof req.query.month === 'string' && req.query.month
    ? req.query.month
    : new Date().toISOString().slice(0, 7);

  const result = await query(
    `SELECT
       e.id AS employee_id,
       e.employee_code,
       e.full_name,
       e.designation,
       p.name AS project_name,
       COUNT(a.id) FILTER (WHERE a.status = 'PRESENT')::int AS present_days,
       COUNT(a.id) FILTER (WHERE a.status = 'HALF_DAY')::int AS half_days,
       COUNT(a.id) FILTER (WHERE a.status = 'ABSENT')::int AS absent_days,
       COUNT(a.id) FILTER (WHERE a.status = 'LEAVE')::int AS leave_days
     FROM employees e
     LEFT JOIN projects p ON p.id = e.assigned_project_id
     LEFT JOIN attendance a ON a.employee_id = e.id AND TO_CHAR(a.attendance_date, 'YYYY-MM') = $1
     GROUP BY e.id, p.name
     ORDER BY e.employee_code ASC`,
    [month]
  );
  res.json(result.rows);
});

export default router;
