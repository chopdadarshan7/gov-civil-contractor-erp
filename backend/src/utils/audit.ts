import { query } from '../config/db.js';
import { AuthUser } from '../middleware/auth.js';

export async function logAudit(
  actor: AuthUser | undefined,
  action: string,
  entityType: string,
  entityId: string | null,
  details?: Record<string, unknown>
): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs (actor_id, actor_name, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        actor?.id ?? null,
        actor?.fullName ?? 'System',
        action,
        entityType,
        entityId,
        details ? JSON.stringify(details) : null,
      ]
    );
  } catch (err) {
    console.error('Audit log error:', err);
  }
}
