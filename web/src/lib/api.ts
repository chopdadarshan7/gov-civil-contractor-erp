export type UserRole =
  | 'SUPER_ADMIN'
  | 'TENDER_MANAGER'
  | 'ACCOUNTANT'
  | 'PROJECT_MANAGER'
  | 'SITE_STAFF';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

const API_BASE = '/api';

export function getToken(): string | null {
  return localStorage.getItem('civil_erp_token');
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem('civil_erp_token', token);
  } else {
    localStorage.removeItem('civil_erp_token');
  }
}

export async function api<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    setToken(null);
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }

  return res.json() as Promise<T>;
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(2)} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2)} L`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadExport(type: 'tenders' | 'projects' | 'finance', format: 'xlsx' | 'pdf'): void {
  const token = getToken();
  const url = `${API_BASE}/reports/export?type=${type}&format=${format}&token=${encodeURIComponent(token || '')}`;
  window.open(url, '_blank');
}
