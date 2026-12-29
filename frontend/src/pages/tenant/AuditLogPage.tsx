import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDateTime } from '../../lib/utils';
import type { AuditRecord } from '../../types';
import { Badge } from '../../components/StatusBadge';

export function AuditLogPage() {
  const { session } = useAuth();
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAuditRecords(session!.token)
      .then(setRecords)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load audit log'))
      .finally(() => setLoading(false));
  }, [session]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Audit Log</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Control-plane changes performed for your organization.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    {loading ? 'Loading audit log…' : 'No audit records yet.'}
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.actor}</td>
                    <td className="px-4 py-3">
                      <Badge tone="indigo" mono>
                        {r.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {r.resourceType}:{r.resourceId}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.details ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-500">
                      {r.durationMs} ms
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
