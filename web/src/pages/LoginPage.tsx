import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, HardHat, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_OPTIONS = [
  {
    role: 'SUPER_ADMIN',
    label: 'Super Admin',
    email: 'owner@civilerp.gov.in',
    summary: 'Full visibility across all 24 tenders, 12 sites, finance & audit logs.',
  },
  {
    role: 'TENDER_MANAGER',
    label: 'Tender Mgr',
    email: 'tender@civilerp.gov.in',
    summary: 'Tender registration, quotations, EMD tracking & work order awards.',
  },
  {
    role: 'ACCOUNTANT',
    label: 'Accountant',
    email: 'accounts@civilerp.gov.in',
    summary: 'RA/Final bills, client payments, expenses, EMD refunds & exports.',
  },
  {
    role: 'PROJECT_MANAGER',
    label: 'Project Mgr',
    email: 'pm.west@civilerp.gov.in',
    summary: 'Assigned sites, GREEN/RED checklists, daily updates & monthly targets.',
  },
  {
    role: 'SITE_STAFF',
    label: 'Site Staff',
    email: 'site.pune@civilerp.gov.in',
    summary: 'Site daily work updates and daily employee attendance muster.',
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
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-white animate-page-in">
      {/* Left Half: Orange & Black Gradient Brand Panel with Subtle Dot Grid */}
      <div
        className="relative flex flex-col items-center justify-center p-10 text-white min-h-[300px] lg:min-h-screen bg-gradient-to-br from-neutral-950 via-neutral-900 to-orange-600 overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(135deg, #0a0a0a 0%, #171717 45%, #ea580c 100%)',
          backgroundSize: '22px 22px, 100% 100%',
        }}
      >
        <div className="relative z-10 max-w-sm text-center flex flex-col items-center">
          <div className="w-20 h-20 rounded-2xl bg-orange-500 border-4 border-white/90 shadow-2xl flex items-center justify-center mb-6">
            <HardHat className="w-10 h-10 text-white" />
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Civil Contractor ERP
          </h1>
          <div className="text-xs font-bold tracking-[0.28em] text-orange-300 uppercase mt-2">
            Secure Access
          </div>

          <div className="w-14 h-1 bg-white rounded-full my-5" />

          <p className="text-sm text-neutral-200 leading-relaxed">
            Government infrastructure &amp; multi-site execution — tender to final bill
          </p>
        </div>
      </div>

      {/* Right Half: Larger 3D Tactile White Sign-In Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-neutral-50">
        <div className="w-full max-w-xl bg-white rounded-3xl p-8 sm:p-10 border border-neutral-200 shadow-[0_20px_50px_-15px_rgba(10,10,10,0.18),0_4px_0_0_#e5e5e5] space-y-6">
          <div>
            <h2 className="text-4xl font-black text-neutral-950 tracking-tight">Sign in</h2>
            <p className="text-sm text-neutral-500 mt-1.5 font-medium">Login with your role credentials.</p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-300 text-neutral-950 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* 3D Segmented Role Selector Grid */}
          <div className="bg-neutral-100 rounded-2xl p-2 grid grid-cols-3 gap-1.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.08)] border border-neutral-200/80">
            {ROLE_OPTIONS.map((r) => {
              const active = selectedRole === r.role;
              return (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => handleRoleSelect(r.role)}
                  className={`py-3 px-2 rounded-xl text-xs font-extrabold transition focus:outline-none ${
                    active
                      ? 'bg-white text-orange-600 border border-orange-300 shadow-[0_3px_0_0_#f97316,0_4px_10px_rgba(0,0,0,0.08)]'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-extrabold text-neutral-900 mb-1.5 uppercase tracking-wide">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-orange-500 absolute left-4 top-4" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full pl-11 pr-4 py-3.5 text-sm font-semibold bg-neutral-50 border border-neutral-300 border-b-2 rounded-xl text-neutral-950 shadow-[inset_0_2px_5px_rgba(0,0,0,0.07)] focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-neutral-900 mb-1.5 uppercase tracking-wide">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-orange-500 absolute left-4 top-4" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-11 pr-11 py-3.5 text-sm font-semibold bg-neutral-50 border border-neutral-300 border-b-2 rounded-xl text-neutral-950 shadow-[inset_0_2px_5px_rgba(0,0,0,0.07)] focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-4 top-4 text-neutral-500 hover:text-neutral-950 focus:outline-none"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-base font-extrabold transition shadow-[0_5px_0_0_#c2410c,0_12px_20px_rgba(249,115,22,0.3)] active:translate-y-1 active:shadow-[0_2px_0_0_#c2410c] disabled:opacity-50"
            >
              {busy ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* 3D Role Summary Box */}
          <div className="rounded-2xl bg-neutral-950 text-white p-4 text-xs space-y-1 shadow-[0_6px_0_0_#f97316]">
            <div className="font-extrabold text-orange-400">
              Selected Role ({activeRole.label})
            </div>
            <div className="text-neutral-200">
              Email: <span className="font-bold text-white">{activeRole.email}</span>
            </div>
            <div className="text-neutral-400 pt-0.5">{activeRole.summary}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
