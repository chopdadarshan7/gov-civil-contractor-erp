# Government Civil Contractor ERP & Project Management System

A full-stack, role-based ERP & multi-site project management system for government civil contracting companies (roads, drainage, buildings, and infrastructure).

## Architecture

- **`backend/`**: Node.js + Express + TypeScript + PostgreSQL (`pg`), JWT authentication, RBAC middleware, Multer file uploads, Excel (`exceljs`) & PDF (`pdfkit`) report exports, notifications, and audit logs.
- **`web/`**: React 18 + TypeScript + Tailwind CSS + Vite responsive web application.
- **`mobile/`**: React Native + TypeScript (Expo) mobile app for Android and iOS field & executive workflows.

## Key Modules Implemented

1. **Role-Based Access Control (RBAC)**:
   - `SUPER_ADMIN` (Owner): Full visibility across tenders, sites, finance, attendance, and audit logs.
   - `TENDER_MANAGER`: Tender registration, quotations, EMD & bid tracking, awarding tenders to work orders.
   - `ACCOUNTANT`: RA/Final billing, client payments, project/tender expenses, EMD refunds, Excel/PDF exports.
   - `PROJECT_MANAGER`: Assigned site progress, checklist compliance, daily updates, monthly targets.
   - `SITE_STAFF`: Site-scoped daily updates and daily employee attendance.
2. **Tender Management**: 24 realistic demo tenders, EMD payment & refund tracking, technical & financial bid status, tender expenses, and 1-click **Award -> Work Order Project** conversion.
3. **Work Order & Contract Checklists**: 13 configurable checklist items per project with automatic **GREEN** (all required items completed) / **RED** (any required item pending) health status.
4. **Multi-Site Project Management**: 12+ active/delayed/completed sites, separate physical & financial progress, daily work updates, and monthly target vs actual execution (e.g., ₹18 Cr over 12 months).
5. **Financial & Billing Management**: RA & Final bills (`GENERATED` → `SUBMITTED` → `APPROVED` → `PAID`), outstanding balance, project expenses, and Excel/PDF exports.
6. **Employee Attendance & Document Management**: Daily site-wise muster roll, monthly attendance summary, and document upload/download for contracts, insurance, and completion certificates.

## Demo Accounts (Password: `Password@123`)

| Role | Email |
| --- | --- |
| Super Admin / Owner | `owner@civilerp.gov.in` |
| Tender Manager | `tender@civilerp.gov.in` |
| Accountant | `accounts@civilerp.gov.in` |
| Project Manager (West) | `pm.west@civilerp.gov.in` |
| Project Manager (Central) | `pm.central@civilerp.gov.in` |
| Site Staff (Pune) | `site.pune@civilerp.gov.in` |
| Site Staff (Nashik) | `site.nashik@civilerp.gov.in` |

## Installation & Local Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+

### 1. Database & Backend API
```bash
cd backend
cp .env.example .env   # Update DATABASE_URL & JWT_SECRET if needed
createdb civil_erp
npm install
npm run db:setup       # Runs schema.sql migration and seeds demo data
npm run dev            # Starts API on http://localhost:4000
```

### 2. Web Frontend
```bash
cd web
npm install
npm run dev            # Starts Vite dev server on http://localhost:5173
```

### 3. Mobile App (Android & iOS)
```bash
cd mobile
npm install
npm run start          # Opens Expo CLI (press 'a' for Android, 'i' for iOS)
```

## Production Deployment

1. **PostgreSQL**: Provision managed PostgreSQL (e.g. RDS / Supabase / Cloud SQL), set `DATABASE_URL`, and run `npm run db:migrate` in `backend/`.
2. **Backend**: Run `npm run build && npm start` in `backend/` behind Nginx/ALB with HTTPS and persistent volume for `uploads/`.
3. **Web**: Run `npm run build` in `web/` and serve `web/dist/` via CDN or Nginx, proxying `/api` to the backend.
4. **Mobile**: Update `API_URL` in `mobile/src/api.ts` to your production HTTPS API URL and build with `eas build --platform all`.
