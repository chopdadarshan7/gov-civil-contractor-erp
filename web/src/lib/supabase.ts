const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export interface SupabaseQueryOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string | null;
  prefer?: string;
}

/** Lightweight PostgREST client using VITE_SUPABASE_URL and publishable/anon key. */
export async function supabaseRest<T>(path: string, opts: SupabaseQueryOptions = {}): Promise<T> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }

  const headers: Record<string, string> = {
    apikey: supabaseKey,
    Authorization: `Bearer ${opts.accessToken || supabaseKey}`,
    'Content-Type': 'application/json',
  };
  if (opts.prefer) {
    headers.Prefer = opts.prefer;
  }

  const res = await fetch(`${supabaseUrl}/rest/v1/${path.replace(/^\/+/, '')}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(errText || `Supabase request failed (${res.status})`);
  }

  if (res.status === 204) return null as T;
  return (await res.json()) as T;
}
