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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {scope === 'platform' ? 'Platform Analytics' : 'Usage Analytics'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Real-time gateway access metrics ingested from Kafka into MongoDB.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        {scope === 'platform' && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Organization
            </label>
            <select
              value={organizationId}
              onChange={(e) => {
                setPage(0);
                setOrganizationId(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Route ID filter
          </label>
          <input
            type="text"
            placeholder="e.g. orders"
            value={routeId}
            onChange={(e) => {
              setPage(0);
              setRouteId(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">From</label>
          <input
            type="datetime-local"
            value={from}
            onChange={(e) => {
              setPage(0);
              setFrom(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">To</label>
          <input
            type="datetime-local"
            value={to}
            onChange={(e) => {
              setPage(0);
              setTo(e.target.value);
            }}
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <KpiCard label="Total Requests" value={summary?.totalRequests ?? 0} />
        <KpiCard label="Success Rate" value={`${successRate}%`} accent="emerald" />
        <KpiCard label="Errors" value={summary?.errorCount ?? 0} accent="rose" />
        <KpiCard label="Rate Limited" value={summary?.rateLimitedCount ?? 0} accent="amber" />
        <KpiCard
          label="Avg Latency"
          value={`${summary?.averageDurationMs ?? 0} ms`}
        />
        <KpiCard label="Max Latency" value={`${summary?.maxDurationMs ?? 0} ms`} />
      </div>

      {/* Top Routes Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Top Routes by Volume</h2>
          <span className="text-xs text-slate-500">
            Replayed via idempotency: {summary?.idempotencyReplayedCount ?? 0}
          </span>
        </div>
        {routes.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-sm text-slate-400">
            No route traffic recorded in this range.
          </div>
        ) : (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routes} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="routeId" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="requestCount" name="Requests" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="errorCount" name="Errors" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="rateLimitedCount" name="Rate Limited" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Events table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Access Events</h2>
          <span className="text-xs text-slate-500">
            {events?.totalElements ?? 0} total events
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Path</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(events?.content ?? []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    {loading ? 'Loading events…' : 'No access events found.'}
                  </td>
                </tr>
              ) : (
                events!.content.map((evt) => (
                  <tr key={evt.eventId} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(evt.occurredAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={methodTone(evt.method)} mono>
                        {evt.method}
                      </Badge>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-slate-800">
                      {evt.path}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {evt.routeId ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={httpStatusTone(evt.statusCode)} mono>
                        {evt.statusCode}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {evt.outcome}
                      {evt.idempotencyReplayed && (
                        <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                          replayed
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-600">
                      {evt.durationMs} ms
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {events && events.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>
              Page {events.number + 1} of {events.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= events.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 disabled:opacity-40"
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
  accent?: 'emerald' | 'rose' | 'amber';
}) {
  const color =
    accent === 'emerald'
      ? 'text-emerald-600'
      : accent === 'rose'
        ? 'text-rose-600'
        : accent === 'amber'
          ? 'text-amber-600'
          : 'text-slate-900';
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1.5 text-2xl font-semibold tracking-tight ${color}`}>{value}</div>
    </div>
  );
}
