import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, HardHat, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SpotlightTour, TourStep } from '../components/SpotlightTour';

const LOGIN_TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="login-roles"]',
    badge: 'Start Here',
    title: '1. Select Your Role',
    description:
      'Pick Super Admin, Tender Mgr, Accountant, Project Mgr, or Site Staff. Access and demo email auto-fill.',
  },
  {
    selector: '[data-tour="login-role-steps"]',
    badge: 'Workflow Preview',
    title: '2. See Which Page Comes First',
    description:
      'As soon as you select a role, this card shows your starting page and exact step-by-step workflow.',
  },
  {
    selector: '[data-tour="login-creds"]',
    badge: 'Credentials',
    title: '3. Verify Email & Password',
    description:
      'Use the pre-filled role credentials or enter your own email and password.',
  },
  {
    selector: '[data-tour="login-submit"]',
    badge: 'Launch ERP',
    title: '4. Sign In',
    description:
      'Click Sign In to enter the ERP. Inside, you can step through each module with the Guide button.',
  },
];

const ROLE_OPTIONS = [
  {
    role: 'SUPER_ADMIN',
    label: 'Super Admin',
    email: 'owner@civilerp.gov.in',
    summary: 'Full visibility across all 24 tenders, 12 sites, finance & audit logs.',
    steps: ['1. Dashboard overview', '2. Track Tenders & Projects', '3. View Attendance & Finance'],
  },
  {
    role: 'TENDER_MANAGER',
    label: 'Tender Mgr',
    email: 'tender@civilerp.gov.in',
    summary: 'Tender registration, quotations, EMD tracking & work order awards.',
    steps: ['1. Register Tender & EMD', '2. Update Bid status', '3. Award WO to create Project'],
  },
  {
    role: 'ACCOUNTANT',
    label: 'Accountant',
    email: 'accounts@civilerp.gov.in',
    summary: 'RA/Final bills, client payments, expenses, EMD refunds & exports.',
    steps: ['1. Finance & Billing', '2. Generate Bills & Receipts', '3. Audit & CSV/PDF Reports'],
  },
  {
    role: 'PROJECT_MANAGER',
    label: 'Project Mgr',
    email: 'pm.west@civilerp.gov.in',
    summary: 'Assigned sites, GREEN/RED checklists, daily updates & monthly targets.',
    steps: ['1. Open Assigned Projects', '2. Complete Checklist (GREEN)', '3. Track Target vs Actual'],
  },
  {
    role: 'SITE_STAFF',
    label: 'Site Staff',
    email: 'site.pune@civilerp.gov.in',
    summary: 'Site daily work updates and daily employee attendance muster.',
    steps: ['1. Open Site Attendance', '2. Mark Present/Half/Leave', '3. Submit to notify Admin'],
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState(ROLE_OPTIONS[0].role);
  const [email, setEmail] = useState(ROLE_OPTIONS[0].email);
  const [password, setPassword] = useState('Password@123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (localStorage.getItem('civil_erp_login_tour_seen') !== '1') {
      const t = setTimeout(() => setShowGuide(true), 250);
      return () => clearTimeout(t);
    }
  }, []);

  function closeGuide() {
    localStorage.setItem('civil_erp_login_tour_seen', '1');
    setShowGuide(false);
  }

  const activeRole = ROLE_OPTIONS.find((r) => r.role === selectedRole) || ROLE_OPTIONS[0];

  function handleRoleSelect(roleCode: string) {
    setSelectedRole(roleCode);
    const found = ROLE_OPTIONS.find((r) => r.role === roleCode);
    if (found) {
      setEmail(found.email);
      setPassword('Password@123');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError((err as Error).message || 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#f4f3ef] animate-page-in">
      {/* Left Half: Deep Forest Green & Charcoal Brand Panel matching Recording */}
      <div
        className="relative flex flex-col items-center justify-center p-10 text-white min-h-[280px] lg:min-h-screen overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(135deg, #141a16 0%, #1a4d3e 100%)',
          backgroundSize: '22px 22px, 100% 100%',
        }}
      >
        <div className="relative z-10 max-w-sm text-center flex flex-col items-center">
          <div className="w-20 h-20 rounded-2xl bg-white/10 border-2 border-white/80 shadow-2xl flex items-center justify-center mb-6">
            <HardHat className="w-10 h-10 text-white" />
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Civil Contractor ERP
          </h1>
          <div className="text-xs font-bold tracking-[0.28em] text-[#bbf7d0] uppercase mt-2">
            Secure Access
          </div>

          <div className="w-14 h-1 bg-white rounded-full my-5" />

          <p className="text-sm text-white/80 leading-relaxed">
            Government infrastructure &amp; multi-site execution — tender to final bill
          </p>
        </div>
      </div>

      {/* Right Half: Clean Minimalist White Sign-In Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-[#f4f3ef]">
        <div className="w-full max-w-xl bg-white rounded-3xl p-8 sm:p-10 border border-[#e7e6e1] shadow-[0_8px_30px_rgba(20,26,22,0.06)] space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-3xl font-extrabold text-[#141a16] tracking-tight">Sign in</h2>
              <p className="text-sm text-[#71716d] mt-1">Login with your role credentials.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f4f3ef] hover:bg-[#1a4d3e] text-[#141a16] hover:text-white border border-[#e7e6e1] text-xs font-bold transition shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" /> Guide
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Segmented Role Selector Grid */}
          <div data-tour="login-roles" className="bg-[#f4f3ef] rounded-2xl p-1.5 grid grid-cols-3 gap-1">
            {ROLE_OPTIONS.map((r) => {
              const active = selectedRole === r.role;
              return (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => handleRoleSelect(r.role)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition focus:outline-none ${
                    active
                      ? 'bg-white text-[#1a4d3e] shadow-sm'
                      : 'text-[#71716d] hover:text-[#141a16]'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div data-tour="login-creds" className="space-y-4 rounded-2xl">
            <div>
              <label className="block text-xs font-bold text-[#141a16] mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#71716d] absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-3 text-sm font-medium bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#141a16] mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#71716d] absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-11 py-3 text-sm font-medium bg-[#f4f3ef] border border-[#e7e6e1] rounded-2xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3.5 top-3.5 text-[#71716d] hover:text-[#141a16] focus:outline-none"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            </div>

            <button
              data-tour="login-submit"
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-sm font-bold transition shadow-sm disabled:opacity-50"
            >
              {busy ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Role Summary & First Steps Box */}
          <div data-tour="login-role-steps" className="rounded-2xl bg-[#f4f3ef] border border-[#e7e6e1] p-4 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-[#141a16]">
                Selected Role ({activeRole.label})
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="text-[11px] font-bold text-[#1a4d3e] hover:underline shrink-0"
              >
                Full Flow →
              </button>
            </div>
            <div className="text-[#52524e]">
              Email: <span className="font-bold text-[#141a16]">{activeRole.email}</span>
            </div>
            <div className="text-[#71716d]">{activeRole.summary}</div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeRole.steps.map((st) => (
                <span
                  key={st}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#e7e6e1] text-[10px] font-semibold text-[#141a16]"
                >
                  {st}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showGuide && (
        <SpotlightTour steps={LOGIN_TOUR_STEPS} onClose={closeGuide} />
      )}
    </div>
  );
}
