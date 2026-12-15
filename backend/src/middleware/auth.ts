import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

export type UserRole =
  | 'SUPER_ADMIN'
  | 'TENDER_MANAGER'
  | 'ACCOUNTANT'
  | 'PROJECT_MANAGER'
  | 'SITE_STAFF';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-civil-erp-secret-change-in-production';

export function signToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : queryToken;

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (req.user.role === 'SUPER_ADMIN' || roles.includes(req.user.role)) {
      next();
      return;
    }
    res.status(403).json({ error: `Forbidden: requires role ${roles.join(' or ')}` });
  };
}

export async function canAccessProject(user: AuthUser, projectId: string): Promise<boolean> {
  if (['SUPER_ADMIN', 'ACCOUNTANT', 'TENDER_MANAGER'].includes(user.role)) {
    return true;
  }
  const res = await query(
    `SELECT 1 FROM projects p
     LEFT JOIN project_assignments pa ON pa.project_id = p.id AND pa.user_id = $2
     WHERE p.id = $1 AND (p.project_manager_id = $2 OR pa.user_id = $2)
     LIMIT 1`,
    [projectId, user.id]
  );
  return (res.rowCount ?? 0) > 0;
}
