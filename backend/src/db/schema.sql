-- Government Civil Contractor ERP & Project Management System
-- PostgreSQL Schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users & Roles
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(32) NOT NULL CHECK (role IN (
    'SUPER_ADMIN',
    'TENDER_MANAGER',
    'ACCOUNTANT',
    'PROJECT_MANAGER',
    'SITE_STAFF'
  )),
  phone VARCHAR(24),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tenders
CREATE TABLE IF NOT EXISTS tenders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_number VARCHAR(80) UNIQUE NOT NULL,
  title VARCHAR(255) NOT NULL,
  department VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL CHECK (category IN ('ROAD', 'DRAINAGE', 'BUILDING', 'INFRASTRUCTURE')),
  location VARCHAR(180) NOT NULL,
  estimated_value NUMERIC(15, 2) NOT NULL DEFAULT 0,
  quotation_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  emd_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  emd_status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (emd_status IN (
    'PENDING', 'PAID', 'REFUND_REQUESTED', 'REFUNDED', 'FORFEITED'
  )),
  emd_paid_date DATE,
  emd_refund_date DATE,
  emd_reference VARCHAR(100),
  submission_deadline DATE NOT NULL,
  technical_bid_date DATE,
  technical_bid_status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (technical_bid_status IN (
    'PENDING', 'QUALIFIED', 'DISQUALIFIED'
  )),
  financial_bid_date DATE,
  financial_bid_status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (financial_bid_status IN (
    'PENDING', 'L1_LOWEST', 'NOT_L1'
  )),
  status VARCHAR(32) NOT NULL DEFAULT 'DRAFT' CHECK (status IN (
    'DRAFT', 'SUBMITTED', 'TECHNICAL_OPENED', 'FINANCIAL_OPENED', 'WON', 'REJECTED'
  )),
  requirements_notes TEXT,
  assigned_manager_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tender_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_id UUID NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
  description VARCHAR(255) NOT NULL,
  category VARCHAR(80) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Projects & Work Orders
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_id UUID UNIQUE REFERENCES tenders(id) ON DELETE SET NULL,
  work_order_number VARCHAR(80) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  site_location VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL CHECK (category IN ('ROAD', 'DRAINAGE', 'BUILDING', 'INFRASTRUCTURE')),
  client_department VARCHAR(180) NOT NULL,
  contract_amount NUMERIC(15, 2) NOT NULL CHECK (contract_amount >= 0),
  duration_months INTEGER NOT NULL CHECK (duration_months > 0),
  start_date DATE NOT NULL,
  completion_deadline DATE NOT NULL,
  actual_completion_date DATE,
  physical_progress NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (physical_progress >= 0 AND physical_progress <= 100),
  financial_progress NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (financial_progress >= 0 AND financial_progress <= 100),
  status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN (
    'PLANNING', 'ACTIVE', 'DELAYED', 'COMPLETED', 'CLOSED'
  )),
  completion_certificate_status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (completion_certificate_status IN (
    'PENDING', 'APPLIED', 'VERIFIED', 'ISSUED'
  )),
  project_manager_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Site-specific user assignments (Project Managers & Site Staff)
CREATE TABLE IF NOT EXISTS project_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  site_role VARCHAR(40) NOT NULL DEFAULT 'SITE_STAFF',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, user_id)
);

-- 4. Configurable Work Order / Closure Checklists (10-15 items per project)
CREATE TABLE IF NOT EXISTS project_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'CONTRACT' CHECK (category IN ('CONTRACT', 'COMPLIANCE', 'CLOSURE')),
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED')),
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  due_date DATE,
  completed_at TIMESTAMPTZ,
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Daily Site Work Updates
CREATE TABLE IF NOT EXISTS daily_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  update_date DATE NOT NULL DEFAULT CURRENT_DATE,
  work_summary TEXT NOT NULL,
  completed_work TEXT NOT NULL,
  pending_work TEXT,
  delays_or_blockers TEXT,
  physical_progress_after NUMERIC(5, 2) CHECK (physical_progress_after >= 0 AND physical_progress_after <= 100),
  workers_on_site INTEGER NOT NULL DEFAULT 0,
  logged_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Financial & Billing Management
CREATE TABLE IF NOT EXISTS monthly_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  month_index INTEGER NOT NULL CHECK (month_index >= 1),
  month_label VARCHAR(20) NOT NULL,
  target_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  actual_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  target_physical_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  actual_physical_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  UNIQUE (project_id, month_index)
);

CREATE TABLE IF NOT EXISTS bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  bill_number VARCHAR(80) NOT NULL,
  bill_type VARCHAR(24) NOT NULL DEFAULT 'RA_BILL' CHECK (bill_type IN ('RA_BILL', 'FINAL_BILL')),
  amount NUMERIC(15, 2) NOT NULL CHECK (amount >= 0),
  paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'GENERATED' CHECK (status IN (
    'GENERATED', 'SUBMITTED', 'APPROVED', 'PAID'
  )),
  generated_date DATE NOT NULL DEFAULT CURRENT_DATE,
  submitted_date DATE,
  approved_date DATE,
  paid_date DATE,
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, bill_number)
);

CREATE TABLE IF NOT EXISTS project_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  category VARCHAR(80) NOT NULL,
  vendor_name VARCHAR(160),
  description VARCHAR(255) NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  bill_reference VARCHAR(100),
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Employees & Site-wise Attendance
CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code VARCHAR(40) UNIQUE NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  designation VARCHAR(80) NOT NULL,
  phone VARCHAR(24),
  daily_wage NUMERIC(10, 2) NOT NULL DEFAULT 0,
  assigned_project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE')),
  check_in_time VARCHAR(20),
  notes VARCHAR(255),
  marked_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, attendance_date)
);

-- 8. Documents (Contracts, Bills, Certificates, Tender Docs)
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(32) NOT NULL CHECK (entity_type IN ('TENDER', 'PROJECT', 'BILL', 'CHECKLIST')),
  entity_id UUID NOT NULL,
  doc_type VARCHAR(60) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  file_size INTEGER NOT NULL,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Notifications & Reminders
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARNING', 'URGENT')),
  entity_type VARCHAR(32),
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(120),
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_tenders_status ON tenders(status);
CREATE INDEX IF NOT EXISTS idx_tenders_emd_status ON tenders(emd_status);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_checklists_project ON project_checklists(project_id);
CREATE INDEX IF NOT EXISTS idx_bills_project ON bills(project_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(attendance_date);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
