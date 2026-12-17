import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, HardHat, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, UserRole } from '../lib/api';
import { requestGoogleProfile } from '../lib/googleAuth';
import { Modal } from '../components/Modal';
import { SpotlightTour, TourStep } from '../components/SpotlightTour';

interface UserAccount {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  assigned_site_label?: string | null;
}

const LOGIN_TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="login-roles"]',
    badge: 'Start Here',
    title: '1. Select Your Role',
    description:
      'Pick Super Admin, Tender Mgr, Accountant, Project Mgr, Site Mgr, or Site Staff. Access and demo email auto-fill.',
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
    summary: 'Full visibility across all tenders, project sites, finance & audit logs.',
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
    role: 'SITE_MANAGER',
    label: 'Site Mgr',
    email: 'site.manager@civilerp.gov.in',
    summary: 'Full site muster roll access to mark daily attendance for all employees and submit to Admin.',
    steps: ['1. Open Site Attendance', '2. Mark All Employees', '3. Submit to notify Admin'],
  },
  {
    role: 'SITE_STAFF',
    label: 'Site Staff',
    email: 'site.001@civilerp.gov.in',
    summary: 'Individual employee login (auto-created when added in Site Attendance) to view only your own daily & monthly attendance.',
    steps: ['1. Open Site Attendance', '2. View Your Daily Status', '3. Check Monthly Summary'],
  },
];

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState(ROLE_OPTIONS[0].role);
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [email, setEmail] = useState(ROLE_OPTIONS[0].email);
  const [password, setPassword] = useState('Password@123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googlePickerOpen, setGooglePickerOpen] = useState(false);
  const [customGoogleName, setCustomGoogleName] = useState('');
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    api<UserAccount[]>('/auth/users').then(setAccounts).catch(() => {});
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
  const roleAccounts = accounts.filter((a) => a.role === selectedRole);

  function handleRoleSelect(roleCode: string) {
    setSelectedRole(roleCode);
    const matching = accounts.filter((a) => a.role === roleCode);
    const found = ROLE_OPTIONS.find((r) => r.role === roleCode);
    if (matching.length > 0) {
      setEmail(matching[0].email);
      setPassword('Password@123');
    } else if (found) {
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

  async function completeGoogleLogin(profile: { email: string; fullName: string; role?: UserRole }) {
    setError('');
    setGoogleBusy(true);
    try {
      await loginWithGoogle(profile);
      setGooglePickerOpen(false);
      navigate('/');
    } catch (err) {
      setError((err as Error).message || 'Google sign-in failed');
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleGoogleClick() {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      // shortcut: uses local Google account picker when VITE_GOOGLE_CLIENT_ID is unset; set VITE_GOOGLE_CLIENT_ID in .env for live Google OAuth
      setGooglePickerOpen(true);
      return;
    }
    setError('');
    setGoogleBusy(true);
    try {
      const profile = await requestGoogleProfile(clientId);
      await loginWithGoogle({ ...profile, role: selectedRole as UserRole });
      navigate('/');
    } catch (err) {
      setError((err as Error).message || 'Google sign-in failed');
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#f4f3ef] animate-page-in">
      {/* Left Half: Deep Forest Green & Charcoal Brand Panel matching Recording */}
      <div
        className="relative flex flex-col items-center justify-center px-6 py-7 sm:p-10 text-white min-h-[180px] lg:min-h-screen overflow-hidden"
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
      <div className="flex items-center justify-center p-4 sm:p-10 lg:p-14 bg-[#f4f3ef]">
        <div className="w-full max-w-xl bg-white rounded-3xl p-5 sm:p-10 border border-[#e7e6e1] shadow-[0_8px_30px_rgba(20,26,22,0.06)] space-y-5 sm:space-y-6">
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
          <div data-tour="login-roles" className="bg-[#f4f3ef] rounded-2xl p-1.5 grid grid-cols-2 sm:grid-cols-3 gap-1">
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
              disabled={busy || googleBusy}
              className="w-full py-3.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-sm font-bold transition shadow-sm disabled:opacity-50"
            >
              {busy ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#e7e6e1]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9c9b96]">or</span>
            <div className="h-px flex-1 bg-[#e7e6e1]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={busy || googleBusy}
            className="w-full py-3 px-4 rounded-full bg-white hover:bg-[#f4f3ef] border border-[#e7e6e1] hover:border-[#141a16]/30 text-[#141a16] text-sm font-semibold flex items-center justify-center gap-2.5 transition shadow-[0_1px_3px_rgba(20,26,22,0.04)] disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{googleBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          {/* Role Summary, All Accounts in Role & First Steps Box */}
          <div data-tour="login-role-steps" className="rounded-2xl bg-[#f4f3ef] border border-[#e7e6e1] p-4 text-xs space-y-2.5">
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

            {roleAccounts.length > 0 ? (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#52524e]">
                  Select Account ({roleAccounts.length}):
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {roleAccounts.map((acc) => {
                    const isSelected = email.toLowerCase() === acc.email.toLowerCase();
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          setEmail(acc.email);
                          setPassword('Password@123');
                        }}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition text-left ${
                          isSelected
                            ? 'bg-[#1a4d3e] text-white border-[#1a4d3e]'
                            : 'bg-white text-[#141a16] border-[#e7e6e1] hover:border-[#141a16]'
                        }`}
                      >
                        {acc.full_name}
                        {acc.assigned_site_label && (
                          <span className={`ml-1 font-medium ${isSelected ? 'text-[#bbf7d0]' : 'text-[#71716d]'}`}>
                            · {acc.assigned_site_label.split(' · ')[0]}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : selectedRole === 'SITE_STAFF' && (
              <div className="px-3 py-2 rounded-xl bg-white border border-[#e7e6e1] text-[11px] text-[#71716d]">
                No site employees added yet — add an employee in <strong className="text-[#141a16]">Site Attendance</strong> to create their login here.
              </div>
            )}

            <div className="text-[#52524e]">
              Email: <span className="font-bold text-[#141a16]">{email}</span>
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

      {googlePickerOpen && (
        <Modal
          title="Choose a Google account"
          subtitle="to continue to Civil Contractor ERP"
          onClose={() => setGooglePickerOpen(false)}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-3">
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {(accounts.length > 0
                ? accounts.filter((a) => a.role !== 'SITE_STAFF').concat(accounts.filter((a) => a.role === 'SITE_STAFF').slice(0, 3))
                : ROLE_OPTIONS.map((r, i) => ({
                    id: `role-${i}`,
                    full_name: r.label,
                    email: r.email,
                    role: r.role as UserRole,
                  }))
              ).map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={googleBusy}
                  onClick={() =>
                    completeGoogleLogin({
                      email: acc.email,
                      fullName: acc.full_name,
                      role: acc.role,
                    })
                  }
                  className="w-full flex items-center gap-3 p-3 rounded-2xl border border-[#e7e6e1] hover:bg-[#f4f3ef] hover:border-[#141a16]/25 transition text-left"
                >
                  <div className="w-9 h-9 rounded-full bg-[#1a4d3e] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {acc.full_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#141a16] truncate">{acc.full_name}</div>
                    <div className="text-[11px] text-[#71716d] truncate">{acc.email}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-[10px] font-bold shrink-0">
                    {acc.role.replace(/_/g, ' ')}
                  </span>
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customGoogleEmail.trim()) return;
                completeGoogleLogin({
                  email: customGoogleEmail.trim(),
                  fullName: customGoogleName.trim() || customGoogleEmail.split('@')[0],
                  role: selectedRole as UserRole,
                });
              }}
              className="pt-3 border-t border-[#e7e6e1] space-y-2.5"
            >
              <div className="text-[11px] font-bold text-[#52524e]">Use another Google account ({activeRole.label})</div>
              <input
                type="text"
                value={customGoogleName}
                onChange={(e) => setCustomGoogleName(e.target.value)}
                placeholder="Full name (e.g. Darshan Chopda)"
                className="w-full px-3.5 py-2.5 text-xs bg-[#f4f3ef] border border-[#e7e6e1] rounded-xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white"
              />
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={customGoogleEmail}
                  onChange={(e) => setCustomGoogleEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="flex-1 px-3.5 py-2.5 text-xs bg-[#f4f3ef] border border-[#e7e6e1] rounded-xl text-[#141a16] focus:outline-none focus:ring-2 focus:ring-[#1a4d3e] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={googleBusy}
                  className="px-4 py-2.5 rounded-xl bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-bold transition shrink-0 disabled:opacity-50"
                >
                  Continue
                </button>
              </div>
              <p className="text-[10px] text-[#71716d]">
                Demo account picker active. Set <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> in <code className="font-mono">.env</code> for live Google OAuth.
              </p>
            </form>
          </div>
        </Modal>
      )}

      {showGuide && (
        <SpotlightTour steps={LOGIN_TOUR_STEPS} onClose={closeGuide} />
      )}
    </div>
  );
}
