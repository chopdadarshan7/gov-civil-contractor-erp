import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, requireRoles, signToken, UserRole } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required' });
    return;
  }
  const { email, password } = parsed.data;
  const result = await query<{
    id: string;
    full_name: string;
    email: string;
    password_hash: string;
    role: UserRole;
    is_active: boolean;
  }>('SELECT id, full_name, email, password_hash, role, is_active FROM users WHERE email = $1', [
    email.toLowerCase(),
  ]);

  const user = result.rows[0];
  if (!user || !user.is_active) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const authUser = {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
  };
  const token = signToken(authUser);
  await logAudit(authUser, 'USER_LOGIN', 'USER', user.id);

  res.json({ token, user: authUser });
});

router.get('/me', authenticate, async (req, res) => {
  const result = await query(
    'SELECT id, full_name, email, role, phone, is_active, created_at FROM users WHERE id = $1',
    [req.user!.id]
  );
  if (result.rowCount === 0) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const row = result.rows[0];
  res.json({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    isActive: row.is_active,
  });
});

router.get('/users', authenticate, async (_req, res) => {
  const result = await query(
    'SELECT id, full_name, email, role, phone, is_active, created_at FROM users ORDER BY full_name ASC'
  );
  res.json(result.rows);
});

const createUserSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'PROJECT_MANAGER', 'SITE_STAFF']),
  phone: z.string().optional(),
});

router.post('/users', authenticate, requireRoles('SUPER_ADMIN'), async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user payload' });
    return;
  }
  const { fullName, email, password, role, phone } = parsed.data;
  const hash = await bcrypt.hash(password, 10);
  try {
    const result = await query(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, role, phone, is_active, created_at`,
      [fullName, email.toLowerCase(), hash, role, phone ?? null]
    );
    await logAudit(req.user, 'USER_CREATED', 'USER', result.rows[0].id, { email, role });
    res.status(201).json(result.rows[0]);
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }
    throw err;
  }
});

export default router;
