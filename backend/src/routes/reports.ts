import { Router } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/export', authenticate, async (req, res) => {
  const type = typeof req.query.type === 'string' ? req.query.type : 'projects';
  const format = typeof req.query.format === 'string' ? req.query.format : 'xlsx';

  let title = 'Projects Report';
  let columns: { header: string; key: string; width: number }[] = [];
  let rows: Record<string, unknown>[] = [];

  if (type === 'tenders') {
    title = 'Government Tenders Report';
    const data = await query(
      `SELECT tender_number, title, department, category, location, estimated_value, quotation_amount, emd_amount, emd_status, status
       FROM tenders ORDER BY created_at DESC`
    );
    columns = [
      { header: 'Tender No', key: 'tender_number', width: 18 },
      { header: 'Title', key: 'title', width: 38 },
      { header: 'Department', key: 'department', width: 28 },
      { header: 'Category', key: 'category', width: 16 },
      { header: 'Location', key: 'location', width: 14 },
      { header: 'Quotation (INR)', key: 'quotation_amount', width: 18 },
      { header: 'EMD (INR)', key: 'emd_amount', width: 16 },
      { header: 'EMD Status', key: 'emd_status', width: 16 },
      { header: 'Status', key: 'status', width: 16 },
    ];
    rows = data.rows;
  } else if (type === 'finance') {
    title = 'Financial & Billing Report';
    const data = await query(
      `SELECT b.bill_number, p.work_order_number, p.name AS project_name, b.bill_type, b.amount, b.paid_amount, b.status, b.generated_date
       FROM bills b JOIN projects p ON p.id = b.project_id ORDER BY b.generated_date DESC`
    );
    columns = [
      { header: 'Bill No', key: 'bill_number', width: 20 },
      { header: 'Work Order', key: 'work_order_number', width: 18 },
      { header: 'Project', key: 'project_name', width: 34 },
      { header: 'Type', key: 'bill_type', width: 14 },
      { header: 'Amount (INR)', key: 'amount', width: 16 },
      { header: 'Paid (INR)', key: 'paid_amount', width: 16 },
      { header: 'Status', key: 'status', width: 14 },
    ];
    rows = data.rows;
  } else {
    const data = await query(
      `SELECT work_order_number, name, site_location, category, contract_amount, physical_progress, financial_progress, status
       FROM projects ORDER BY created_at DESC`
    );
    columns = [
      { header: 'Work Order', key: 'work_order_number', width: 18 },
      { header: 'Project Name', key: 'name', width: 36 },
      { header: 'Site', key: 'site_location', width: 14 },
      { header: 'Category', key: 'category', width: 15 },
      { header: 'Contract (INR)', key: 'contract_amount', width: 18 },
      { header: 'Physical %', key: 'physical_progress', width: 12 },
      { header: 'Financial %', key: 'financial_progress', width: 12 },
      { header: 'Status', key: 'status', width: 14 },
    ];
    rows = data.rows;
  }

  if (format === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-report.pdf"`);
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    doc.pipe(res);
    doc.fontSize(16).text(`Civil Contractor ERP - ${title}`, { align: 'left' });
    doc.fontSize(9).fillColor('#666666').text(`Generated: ${new Date().toISOString()}`);
    doc.moveDown(1);

    doc.fontSize(9).fillColor('#111111');
    const headers = columns.map((c) => c.header).join('  |  ');
    doc.font('Helvetica-Bold').text(headers);
    doc.moveDown(0.4);
    doc.font('Helvetica');

    for (const r of rows) {
      const line = columns.map((c) => String(r[c.key] ?? '')).join('  |  ');
      doc.text(line);
      doc.moveDown(0.25);
    }
    doc.end();
    return;
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(title);
  ws.columns = columns;
  ws.getRow(1).font = { bold: true };
  rows.forEach((r) => ws.addRow(r));

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${type}-report.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

router.get('/notifications', authenticate, async (req, res) => {
  const result = await query(
    `SELECT * FROM notifications
     WHERE user_id IS NULL OR user_id = $1
     ORDER BY created_at DESC LIMIT 30`,
    [req.user!.id]
  );
  res.json(result.rows);
});

router.patch('/notifications/:id/read', authenticate, async (req, res) => {
  await query('UPDATE notifications SET is_read = TRUE WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

router.get('/audit-logs', authenticate, async (_req, res) => {
  const result = await query(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`
  );
  res.json(result.rows);
});

export default router;
