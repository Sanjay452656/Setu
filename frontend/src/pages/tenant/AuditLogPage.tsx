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
      <div className="border-b border-[#E3E3DC] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#151514]">Audit log</h1>
        <p className="mt-1 text-sm text-[#61615B]">
          History of configuration changes made inside your organization.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-xs text-[#BE123C]">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-[#E2E2DA] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E7E1] bg-[#F8F8F5] text-[11px] font-medium uppercase tracking-wider text-[#6A6A62]">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Resource</th>
                <th className="px-4 py-2.5">Details</th>
                <th className="px-4 py-2.5 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEE8]">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#8A8A82]">
                    {loading ? 'Loading audit log…' : 'No audit records yet.'}
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAFAF7]">
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-[#6A6A62] tabular-nums">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#151514]">{r.actor}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone="teal" mono>
                        {r.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#595952]">
                      {r.resourceType}:{r.resourceId}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#4F4F49]">{r.details ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-[#6A6A62] tabular-nums">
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
