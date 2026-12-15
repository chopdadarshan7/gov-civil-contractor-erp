import { useEffect, useState } from 'react';
import { api } from '../lib/api';

interface AuditEntry {
  id: string;
  actor_name: string | null;
  action: string;
  entity_type: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

export function AuditPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);

  useEffect(() => {
    api<AuditEntry[]>('/reports/audit-logs').then(setLogs).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl glass-black p-5 border-b-4 border-b-orange-500">
        <h2 className="text-xl font-extrabold">System Audit Trail</h2>
        <p className="text-xs text-neutral-300 mt-0.5">Immutable log of tender awards, billing updates, checklists, and logins</p>
      </div>
      <div className="glass-white rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 text-slate-500">{new Date(l.created_at).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 font-semibold text-slate-900">{l.actor_name || 'System'}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-brand-700">{l.action}</td>
                <td className="px-4 py-3">{l.entity_type}</td>
                <td className="px-4 py-3 text-slate-600 font-mono text-[11px] max-w-xs truncate">
                  {l.details ? JSON.stringify(l.details) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
