import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDateTime, toIsoOrUndefined } from '../lib/utils';
import type {
  AccessEvent,
  AnalyticsSummary,
  Organization,
  PageResponse,
  RouteUsage,
} from '../types';
import { Badge, httpStatusTone, methodTone } from './StatusBadge';

export function AnalyticsView({ scope }: { scope: 'platform' | 'tenant' }) {
  const { session } = useAuth();
  const token = session!.token;

  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState<string>('');
  const [routeId, setRouteId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [routes, setRoutes] = useState<RouteUsage[]>([]);
  const [events, setEvents] = useState<PageResponse<AccessEvent> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (scope !== 'platform') return;
    api
      .listOrganizations(token)
      .then(setOrgs)
      .catch(() => setOrgs([]));
  }, [scope, token]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const orgNum =
      scope === 'platform' && organizationId ? Number(organizationId) : undefined;
    const range = {
      organizationId: orgNum,
      from: toIsoOrUndefined(from),
      to: toIsoOrUndefined(to),
    };

    try {
      const [s, r, e] = await Promise.all([
        api.getAnalyticsSummary(token, scope, range),
        api.getAnalyticsRoutes(token, scope, { ...range, limit: 8 }),
        api.getAnalyticsEvents(token, scope, {
          ...range,
          routeId: routeId.trim() || undefined,
          page,
          size: 15,
        }),
      ]);
      setSummary(s);
      setRoutes(r);
      setEvents(e);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [scope, token, organizationId, routeId, from, to, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const successRate =
    summary && summary.totalRequests > 0
      ? ((summary.successCount / summary.totalRequests) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3E3DC] pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#151514]">
            {scope === 'platform' ? 'Platform analytics' : 'Usage analytics'}
          </h1>
          <p className="mt-1 text-sm text-[#61615B]">
            Request volume, error counts, rate limits, and response timing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D4CC] bg-white px-3 py-1.5 text-xs font-medium text-[#2F2F2C] transition hover:border-[#B8B8AE] hover:text-[#151514]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E2DA] bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {scope === 'platform' && (
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#707069]">
              Organization
            </label>
            <select
              value={organizationId}
              onChange={(e) => {
                setPage(0);
                setOrganizationId(e.target.value);
              }}
              className="w-full rounded-md border border-[#D4D4CC] bg-[#FAFAF8] px-2.5 py-1.5 text-xs text-[#151514] outline-none focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0D9488]/15"
            >
              <option value="">All organizations</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.slug})
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#707069]">
            Route ID
          </label>
          <input
            type="text"
            placeholder="e.g. demo-users"
            value={routeId}
            onChange={(e) => {
              setPage(0);
              setRouteId(e.target.value);
            }}
            className="w-full rounded-md border border-[#D4D4CC] bg-[#FAFAF8] px-2.5 py-1.5 font-mono text-xs text-[#151514] outline-none focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0D9488]/15"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#707069]">
            From
          </label>
          <input
            type="datetime-local"
            value={from}
            onChange={(e) => {
              setPage(0);
              setFrom(e.target.value);
            }}
            className="w-full rounded-md border border-[#D4D4CC] bg-[#FAFAF8] px-2.5 py-1.5 text-xs text-[#151514] outline-none focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0D9488]/15"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#707069]">
            To
          </label>
          <input
            type="datetime-local"
            value={to}
            onChange={(e) => {
              setPage(0);
              setTo(e.target.value);
            }}
            className="w-full rounded-md border border-[#D4D4CC] bg-[#FAFAF8] px-2.5 py-1.5 text-xs text-[#151514] outline-none focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0D9488]/15"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-xs text-[#BE123C]">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E5E5DD] overflow-hidden rounded-lg border border-[#E2E2DA] bg-white sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0">
        <KpiCard label="Requests" value={summary?.totalRequests ?? 0} />
        <KpiCard label="Success rate" value={`${successRate}%`} accent="teal" />
        <KpiCard label="Errors" value={summary?.errorCount ?? 0} accent="rose" />
        <KpiCard label="Rate limited" value={summary?.rateLimitedCount ?? 0} accent="amber" />
        <KpiCard label="Avg latency" value={`${summary?.averageDurationMs ?? 0} ms`} />
        <KpiCard label="Max latency" value={`${summary?.maxDurationMs ?? 0} ms`} />
      </div>

      {/* Chart */}
      <div className="rounded-lg border border-[#E2E2DA] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#151514]">Traffic by route</h2>
          <span className="font-mono text-xs text-[#66665F] tabular-nums">
            replayed: {summary?.idempotencyReplayedCount ?? 0}
          </span>
        </div>
        {routes.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-sm text-[#8A8A82]">
            No route traffic recorded in this window.
          </div>
        ) : (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routes} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 3" stroke="#E7E7E0" vertical={false} />
                <XAxis dataKey="routeId" tick={{ fontSize: 11, fill: '#595952' }} axisLine={{ stroke: '#DFDFD8' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#595952' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    border: '1px solid #DFDFD8',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="requestCount" name="Requests" fill="#0F766E" radius={[3, 3, 0, 0]} />
                <Bar dataKey="errorCount" name="Errors" fill="#BE123C" radius={[3, 3, 0, 0]} />
                <Bar dataKey="rateLimitedCount" name="Rate limited" fill="#B45309" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Events table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E2DA] bg-white">
        <div className="flex items-center justify-between border-b border-[#E7E7E1] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#151514]">Recent requests</h2>
          <span className="font-mono text-xs text-[#66665F] tabular-nums">
            {events?.totalElements ?? 0} total
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E7E1] bg-[#F8F8F5] text-[11px] font-medium uppercase tracking-wider text-[#6A6A62]">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">Path</th>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Outcome</th>
                <th className="px-4 py-2.5 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEE8]">
              {(events?.content ?? []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#8A8A82]">
                    {loading ? 'Loading events…' : 'No access events found.'}
                  </td>
                </tr>
              ) : (
                events!.content.map((evt) => (
                  <tr key={evt.eventId} className="hover:bg-[#FAFAF7]">
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-[#6A6A62] tabular-nums">
                      {formatDateTime(evt.occurredAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={methodTone(evt.method)} mono>
                        {evt.method}
                      </Badge>
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 font-mono text-xs text-[#151514]">
                      {evt.path}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#5E5E57]">
                      {evt.routeId ?? '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={httpStatusTone(evt.statusCode)} mono>
                        {evt.statusCode}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#4F4F49]">
                      {evt.outcome}
                      {evt.idempotencyReplayed && (
                        <span className="ml-1.5 rounded border border-[#99F6E4] bg-[#F0FDFA] px-1 py-0.5 text-[10px] font-medium text-[#0F766E]">
                          replayed
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-[#4F4F49] tabular-nums">
                      {evt.durationMs} ms
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {events && events.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E7E7E1] px-4 py-2.5 text-xs text-[#61615B]">
            <span className="tabular-nums">
              Page {events.number + 1} of {events.totalPages}
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1 hover:bg-[#F5F5F0] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= events.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1 hover:bg-[#F5F5F0] disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: 'teal' | 'rose' | 'amber';
}) {
  const color =
    accent === 'teal'
      ? 'text-[#0F766E]'
      : accent === 'rose'
        ? 'text-[#BE123C]'
        : accent === 'amber'
          ? 'text-[#B45309]'
          : 'text-[#151514]';
  return (
    <div className="px-4 py-3.5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-[#707069]">
        {label}
      </div>
      <div className={`mt-1 text-xl font-semibold tracking-tight tabular-nums ${color}`}>
        {value}
      </div>
    </div>
  );
}
