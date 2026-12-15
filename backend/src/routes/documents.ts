import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { upload } from '../utils/upload.js';
import { logAudit } from '../utils/audit.js';

const router = Router();

router.get('/', authenticate, async (req, res) => {
  const { entityType, entityId } = req.query;
  const conds: string[] = [];
  const params: unknown[] = [];
  if (typeof entityType === 'string' && entityType) {
    params.push(entityType);
    conds.push(`d.entity_type = $${params.length}`);
  }
  if (typeof entityId === 'string' && entityId) {
    params.push(entityId);
    conds.push(`d.entity_id = $${params.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const result = await query(
    `SELECT d.*, u.full_name AS uploaded_by_name
     FROM documents d
     LEFT JOIN users u ON u.id = d.uploaded_by
     ${where}
     ORDER BY d.created_at DESC`,
    params
  );
  res.json(result.rows);
});

router.post('/upload', authenticate, upload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'File is required' });
    return;
  }
  const { entityType = 'PROJECT', entityId, docType = 'CONTRACT_DOC' } = req.body;
  if (!entityId) {
    res.status(400).json({ error: 'entityId is required' });
    return;
  }
  const result = await query(
    `INSERT INTO documents (entity_type, entity_id, doc_type, file_name, stored_path, mime_type, file_size, uploaded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [
      entityType,
      entityId,
      docType,
      req.file.originalname,
      req.file.path,
      req.file.mimetype,
      req.file.size,
      req.user!.id,
    ]
  );
  await logAudit(req.user, 'DOCUMENT_UPLOADED', 'DOCUMENT', result.rows[0].id, {
    fileName: req.file.originalname,
    entityType,
    entityId,
  });
  res.status(201).json(result.rows[0]);
});

router.get('/:id/download', authenticate, async (req, res) => {
  const result = await query('SELECT * FROM documents WHERE id = $1', [req.params.id]);
  if (result.rowCount === 0) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  const doc = result.rows[0];
  const filePath = path.resolve(doc.stored_path);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File missing on server' });
    return;
  }
  res.download(filePath, doc.file_name);
});

export default router;
