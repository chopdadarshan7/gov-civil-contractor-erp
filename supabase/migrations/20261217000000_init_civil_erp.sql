-- Civil Contractor ERP & Project Management System - Supabase PostgreSQL Schema & RLS
-- Covers all 6 RBAC roles: SUPER_ADMIN, TENDER_MANAGER, ACCOUNTANT, PROJECT_MANAGER, SITE_MANAGER, SITE_STAFF

create extension if not exists pgcrypto;

-- 1. User Profiles (linked 1:1 to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (
    role in (
      'SUPER_ADMIN',
      'TENDER_MANAGER',
      'ACCOUNTANT',
      'PROJECT_MANAGER',
      'SITE_MANAGER',
      'SITE_STAFF'
    )
  ),
  phone text default '',
  assigned_project_id uuid,
  assigned_site_label text,
  created_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);

-- 2. Tenders & EMD Tracking
create table if not exists public.tenders (
  id uuid primary key default gen_random_uuid(),
  tender_number text not null unique,
  title text not null,
  department text not null,
  category text not null check (category in ('ROAD', 'DRAINAGE', 'BUILDING', 'INFRASTRUCTURE')),
  location text not null,
  estimated_value numeric(14,2) not null default 0,
  quotation_amount numeric(14,2) not null default 0,
  emd_amount numeric(14,2) not null default 0,
  emd_number text not null default '',
  emd_status text not null default 'PENDING' check (
    emd_status in ('PENDING', 'PAID', 'REFUND_REQUESTED', 'REFUNDED', 'FORFEITED')
  ),
  submission_deadline date not null,
  technical_bid_status text not null default 'PENDING' check (
    technical_bid_status in ('PENDING', 'QUALIFIED', 'DISQUALIFIED')
  ),
  financial_bid_status text not null default 'PENDING' check (
    financial_bid_status in ('PENDING', 'OPENED', 'L1_LOWEST', 'NOT_L1')
  ),
  status text not null default 'ASSIGNED' check (
    status in ('DRAFT', 'ASSIGNED', 'SUBMITTED', 'TECHNICAL_OPENED', 'FINANCIAL_OPENED', 'WON', 'REJECTED')
  ),
  assigned_manager_id uuid references public.profiles(id) on delete set null,
  total_expenses numeric(14,2) not null default 0,
  requirements_notes text,
  project_id uuid,
  work_order_number text,
  created_at timestamptz not null default now()
);

create index if not exists tenders_assigned_manager_id_idx on public.tenders (assigned_manager_id);
create index if not exists tenders_status_idx on public.tenders (status);

-- 3. Projects / Work Orders
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  tender_id uuid references public.tenders(id) on delete set null,
  work_order_number text not null unique,
  name text not null,
  site_location text not null,
  category text not null check (category in ('ROAD', 'DRAINAGE', 'BUILDING', 'INFRASTRUCTURE')),
  client_department text not null,
  contract_amount numeric(14,2) not null default 0,
  duration_months integer not null default 12,
  start_date date not null,
  completion_deadline date not null,
  physical_progress numeric(5,2) not null default 0,
  financial_progress numeric(5,2) not null default 0,
  status text not null default 'ACTIVE' check (
    status in ('PLANNING', 'ACTIVE', 'DELAYED', 'COMPLETED', 'CLOSED')
  ),
  completion_certificate_status text not null default 'PENDING' check (
    completion_certificate_status in ('PENDING', 'APPLIED', 'VERIFIED', 'ISSUED')
  ),
  project_manager_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists projects_tender_id_idx on public.projects (tender_id);
create index if not exists projects_project_manager_id_idx on public.projects (project_manager_id);

alter table public.profiles
  add constraint profiles_assigned_project_fk
  foreign key (assigned_project_id) references public.projects(id) on delete set null;

create index if not exists profiles_assigned_project_id_idx on public.profiles (assigned_project_id);

-- 4. Project Staff Assignments
create table if not exists public.project_staff (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (project_id, user_id)
);

create index if not exists project_staff_user_id_idx on public.project_staff (user_id);

-- 5. Project Compliance Checklists (13-point GREEN/RED tracking)
create table if not exists public.project_checklists (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  category text not null check (category in ('CONTRACT', 'COMPLIANCE', 'CLOSURE')),
  is_required boolean not null default true,
  status text not null default 'PENDING' check (status in ('PENDING', 'COMPLETED')),
  assigned_to uuid references public.profiles(id) on delete set null,
  due_date date
);

create index if not exists project_checklists_project_id_idx on public.project_checklists (project_id);
create index if not exists project_checklists_assigned_to_idx on public.project_checklists (assigned_to);

-- 6. Daily Site Updates & Monthly Target vs Actual
create table if not exists public.daily_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  update_date date not null default current_date,
  work_summary text not null,
  completed_work text not null,
  pending_work text,
  delays_or_blockers text,
  physical_progress_after numeric(5,2),
  workers_on_site integer not null default 0,
  logged_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists daily_updates_project_id_idx on public.daily_updates (project_id);
create index if not exists daily_updates_logged_by_idx on public.daily_updates (logged_by);

create table if not exists public.monthly_targets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  month_index integer not null,
  month_label text not null,
  target_amount numeric(14,2) not null default 0,
  actual_amount numeric(14,2) not null default 0,
  unique (project_id, month_index)
);

create index if not exists monthly_targets_project_id_idx on public.monthly_targets (project_id);

-- 7. Billing (RA & Final) & Project Expenses
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  bill_number text not null unique,
  bill_type text not null check (bill_type in ('RA_BILL', 'FINAL_BILL')),
  amount numeric(14,2) not null,
  paid_amount numeric(14,2) not null default 0,
  status text not null default 'GENERATED' check (status in ('GENERATED', 'SUBMITTED', 'APPROVED', 'PAID')),
  generated_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists bills_project_id_idx on public.bills (project_id);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  category text not null,
  vendor_name text,
  description text not null,
  amount numeric(14,2) not null,
  expense_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists expenses_project_id_idx on public.expenses (project_id);

-- 8. Employees & Daily Attendance
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  employee_code text not null unique,
  full_name text not null,
  designation text not null,
  phone text default '',
  daily_wage numeric(10,2) not null default 0,
  assigned_project_id uuid references public.projects(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists employees_user_id_idx on public.employees (user_id);
create index if not exists employees_assigned_project_id_idx on public.employees (assigned_project_id);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  attendance_date date not null,
  status text not null check (status in ('PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE')),
  check_in_time text,
  marked_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (employee_id, attendance_date)
);

create index if not exists attendance_employee_id_idx on public.attendance (employee_id);
create index if not exists attendance_project_id_idx on public.attendance (project_id);
create index if not exists attendance_date_idx on public.attendance (attendance_date);
create index if not exists attendance_marked_by_idx on public.attendance (marked_by);

create table if not exists public.attendance_submissions (
  id uuid primary key default gen_random_uuid(),
  attendance_date date not null unique,
  submitted_by_id uuid references public.profiles(id) on delete set null,
  submitted_at timestamptz not null default now(),
  total_marked integer not null default 0,
  present_count integer not null default 0,
  half_count integer not null default 0,
  absent_count integer not null default 0,
  leave_count integer not null default 0
);

create index if not exists attendance_submissions_by_idx on public.attendance_submissions (submitted_by_id);

-- 9. Documents, Scoped Notifications & Audit Logs
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  doc_type text not null,
  file_name text not null,
  storage_path text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists documents_entity_idx on public.documents (entity_type, entity_id);
create index if not exists documents_uploaded_by_idx on public.documents (uploaded_by);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  severity text not null default 'INFO' check (severity in ('INFO', 'WARNING', 'URGENT')),
  link text,
  target_roles text[] not null default '{}',
  target_user_ids uuid[] not null default '{}',
  project_id uuid references public.projects(id) on delete cascade,
  read_by_user_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists notifications_project_id_idx on public.notifications (project_id);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null,
  entity_type text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.tenders enable row level security;
alter table public.projects enable row level security;
alter table public.project_staff enable row level security;
alter table public.project_checklists enable row level security;
alter table public.daily_updates enable row level security;
alter table public.monthly_targets enable row level security;
alter table public.bills enable row level security;
alter table public.expenses enable row level security;
alter table public.employees enable row level security;
alter table public.attendance enable row level security;
alter table public.attendance_submissions enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: users read their own profile; Super Admin / managers can view directory
create policy "profiles_select_self_or_staff_directory" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'PROJECT_MANAGER', 'SITE_MANAGER')
    )
  );

create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Tenders: Admin, Tender Manager, Accountant can view; Admin/Tender Manager can insert & update
create policy "tenders_select_authorized" on public.tenders
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT')
    )
  );

create policy "tenders_insert_admin_or_tm" on public.tenders
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER')
    )
  );

create policy "tenders_update_authorized" on public.tenders
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT')
    )
  )
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT')
    )
  );

-- Projects: Admin/TM/Accountant/Site Manager see all; PM/Site Staff see assigned projects
create policy "projects_select_scoped" on public.projects
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'SITE_MANAGER')
    )
    or project_manager_id = (select auth.uid())
    or exists (
      select 1 from public.project_staff ps
      where ps.project_id = projects.id and ps.user_id = (select auth.uid())
    )
  );

create policy "projects_insert_tm_or_admin" on public.projects
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER')
    )
  );

create policy "projects_update_admin_or_pm" on public.projects
  for update to authenticated
  using (
    project_manager_id = (select auth.uid())
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = 'SUPER_ADMIN'
    )
  )
  with check (
    project_manager_id = (select auth.uid())
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = 'SUPER_ADMIN'
    )
  );

-- Project Staff, Checklists, Daily Updates, Monthly Targets
create policy "project_staff_select_auth" on public.project_staff
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER')
    )
  );

create policy "checklists_select_scoped" on public.project_checklists
  for select to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_checklists.project_id
    )
  );

create policy "checklists_update_pm_or_admin" on public.project_checklists
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'PROJECT_MANAGER')
    )
  )
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'PROJECT_MANAGER')
    )
  );

create policy "daily_updates_select_scoped" on public.daily_updates
  for select to authenticated
  using (
    exists (select 1 from public.projects p where p.id = daily_updates.project_id)
  );

create policy "daily_updates_insert_scoped" on public.daily_updates
  for insert to authenticated
  with check (logged_by = (select auth.uid()));

create policy "monthly_targets_select_scoped" on public.monthly_targets
  for select to authenticated
  using (
    exists (select 1 from public.projects p where p.id = monthly_targets.project_id)
  );

-- Bills & Expenses
create policy "bills_select_finance" on public.bills
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'ACCOUNTANT', 'PROJECT_MANAGER')
    )
  );

create policy "bills_modify_accountant_or_admin" on public.bills
  for all to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role in ('SUPER_ADMIN', 'ACCOUNTANT')
    )
  )
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role in ('SUPER_ADMIN', 'ACCOUNTANT')
    )
  );

create policy "expenses_select_finance" on public.expenses
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'ACCOUNTANT', 'PROJECT_MANAGER')
    )
  );

-- Employees: SITE_STAFF sees only their own record; SITE_MANAGER / Admin / Accountant see all
create policy "employees_select_scoped" on public.employees
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'SITE_MANAGER')
    )
    or exists (
      select 1 from public.projects p
      where p.id = employees.assigned_project_id
        and p.project_manager_id = (select auth.uid())
    )
  );

create policy "employees_insert_managers" on public.employees
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'ACCOUNTANT', 'PROJECT_MANAGER', 'SITE_MANAGER')
    )
  );

-- Attendance: SITE_STAFF sees only their own rows; ONLY SITE_MANAGER marks/updates attendance
create policy "attendance_select_scoped" on public.attendance
  for select to authenticated
  using (
    exists (
      select 1 from public.employees e
      where e.id = attendance.employee_id and e.user_id = (select auth.uid())
    )
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'SITE_MANAGER')
    )
    or exists (
      select 1 from public.projects p
      where p.id = attendance.project_id and p.project_manager_id = (select auth.uid())
    )
  );

create policy "attendance_insert_site_manager_only" on public.attendance
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = 'SITE_MANAGER'
    )
  );

create policy "attendance_update_site_manager_only" on public.attendance
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = 'SITE_MANAGER'
    )
  )
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = 'SITE_MANAGER'
    )
  );

create policy "attendance_submissions_select_non_staff" on public.attendance_submissions
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role <> 'SITE_STAFF'
    )
  );

create policy "attendance_submissions_insert_site_manager" on public.attendance_submissions
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = 'SITE_MANAGER'
    )
  );

-- Documents, Scoped Notifications & Audit Logs
create policy "documents_select_auth" on public.documents
  for select to authenticated
  using (
    uploaded_by = (select auth.uid())
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid())
        and me.role in ('SUPER_ADMIN', 'TENDER_MANAGER', 'ACCOUNTANT', 'PROJECT_MANAGER')
    )
  );

create policy "documents_insert_auth" on public.documents
  for insert to authenticated
  with check (uploaded_by = (select auth.uid()));

create policy "notifications_select_targeted" on public.notifications
  for select to authenticated
  using (
    (select auth.uid()) = any(target_user_ids)
    or (
      cardinality(target_user_ids) = 0
      and exists (
        select 1 from public.profiles me
        where me.id = (select auth.uid())
          and me.role = any(notifications.target_roles)
          and (
            notifications.project_id is null
            or me.role not in ('PROJECT_MANAGER', 'SITE_STAFF')
            or exists (
              select 1 from public.projects p
              where p.id = notifications.project_id
                and (
                  p.project_manager_id = (select auth.uid())
                  or exists (
                    select 1 from public.project_staff ps
                    where ps.project_id = p.id and ps.user_id = (select auth.uid())
                  )
                )
            )
          )
      )
    )
  );

create policy "notifications_update_read_state" on public.notifications
  for update to authenticated
  using (
    (select auth.uid()) = any(target_user_ids)
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = any(notifications.target_roles)
    )
  )
  with check (
    (select auth.uid()) = any(target_user_ids)
    or exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role = any(notifications.target_roles)
    )
  );

create policy "audit_logs_select_admin_or_accountant" on public.audit_logs
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles me
      where me.id = (select auth.uid()) and me.role in ('SUPER_ADMIN', 'ACCOUNTANT')
    )
  );

create policy "audit_logs_insert_auth" on public.audit_logs
  for insert to authenticated
  with check (actor_id = (select auth.uid()));

-- Grant API access to authenticated role (RLS policies above enforce per-role & per-user rows)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

