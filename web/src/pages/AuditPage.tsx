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
    <div className="flex flex-col gap-3 pb-6">
      <div className="md:hidden space-y-2.5 pb-2">
        {logs.map((l) => (
          <div key={l.id} className="scandi-card p-4 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#1a4d3e] font-bold">{l.action}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#f4f3ef] text-[10px] font-semibold text-[#52524e]">
                {l.entity_type}
              </span>
            </div>
            <div className="font-bold text-[#141a16]">{l.actor_name || 'System'}</div>
            <div className="text-[11px] text-[#71716d]">{new Date(l.created_at).toLocaleString('en-IN')}</div>
            {l.details && (
              <div className="text-[11px] font-mono text-[#52524e] bg-[#f4f3ef] rounded-xl p-2 break-all">
                {JSON.stringify(l.details)}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="hidden md:block scandi-card max-h-[calc(100dvh-135px)] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-[#141a16] text-white">
            <tr>
              <th className="px-4 py-3.5 font-semibold">Timestamp</th>
              <th className="px-4 py-3.5 font-semibold">Actor</th>
              <th className="px-4 py-3.5 font-semibold">Action</th>
              <th className="px-4 py-3.5 font-semibold">Entity</th>
              <th className="px-4 py-3.5 font-semibold">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f4f3ef]">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-[#faf9f6]">
                <td className="px-4 py-3 text-[#71716d]">{new Date(l.created_at).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3 font-bold text-[#141a16]">{l.actor_name || 'System'}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#1a4d3e] font-semibold">{l.action}</td>
                <td className="px-4 py-3">{l.entity_type}</td>
                <td className="px-4 py-3 text-[#52524e] font-mono text-[11px] max-w-xs truncate">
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
