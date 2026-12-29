import { useCallback, useEffect, useState } from 'react';
import { History, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDateTime, prettyJson } from '../../lib/utils';
import type { HeaderRule, Organization, RouteItem, RoutePayload, RouteVersion } from '../../types';
import { Modal } from '../../components/Modal';
import { Badge, methodTone } from '../../components/StatusBadge';

const ALL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const emptyForm = (slug: string): RoutePayload => ({
  routeId: '',
  name: '',
  pathPattern: slug ? `/${slug}/` : '/',
  targetBaseUrl: 'http://localhost:8081',
  targetPathPrefix: '/health',
  requestsPerMinute: 60,
  responseTimeoutMs: 5000,
  idempotencyEnabled: false,
  active: true,
  allowedMethods: ['GET'],
  headerRules: [],
});

export function RoutesPage() {
  const { session } = useAuth();
  const token = session!.token;

  const [org, setOrg] = useState<Organization | null>(null);
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RouteItem | null>(null);
  const [form, setForm] = useState<RoutePayload>(emptyForm(''));
  const [formError, setFormError] = useState<string | null>(null);

  const [versionsFor, setVersionsFor] = useState<string | null>(null);
  const [versions, setVersions] = useState<RouteVersion[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [o, r] = await Promise.all([
        api.getOwnOrganization(token),
        api.listRoutes(token),
      ]);
      setOrg(o);
      setRoutes(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load routes');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm(org?.slug ?? ''));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (route: RouteItem) => {
    setEditing(route);
    setForm({
      routeId: route.routeId,
      name: route.name,
      pathPattern: route.pathPattern,
      targetBaseUrl: route.targetBaseUrl,
      targetPathPrefix: route.targetPathPrefix,
      requestsPerMinute: route.requestsPerMinute,
      responseTimeoutMs: route.responseTimeoutMs,
      idempotencyEnabled: route.idempotencyEnabled,
      active: route.active,
      allowedMethods: [...route.allowedMethods],
      headerRules: route.headerRules.map((r) => ({
        direction: r.direction,
        action: r.action,
        headerName: r.headerName,
        headerValue: r.headerValue ?? '',
      })),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const toggleMethod = (method: string) => {
    setForm((prev) => ({
      ...prev,
      allowedMethods: prev.allowedMethods.includes(method)
        ? prev.allowedMethods.filter((m) => m !== method)
        : [...prev.allowedMethods, method],
    }));
  };

  const addHeaderRule = () => {
    setForm((prev) => ({
      ...prev,
      headerRules: [
        ...prev.headerRules,
        { direction: 'RESPONSE', action: 'ADD', headerName: '', headerValue: '' },
      ],
    }));
  };

  const updateRule = (index: number, patch: Partial<HeaderRule>) => {
    setForm((prev) => ({
      ...prev,
      headerRules: prev.headerRules.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    }));
  };

  const removeRule = (index: number) => {
    setForm((prev) => ({
      ...prev,
      headerRules: prev.headerRules.filter((_, i) => i !== index),
    }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (form.allowedMethods.length === 0) {
      setFormError('Select at least one HTTP method.');
      return;
    }

    const payload: RoutePayload = {
      ...form,
      routeId: form.routeId.trim(),
      name: form.name.trim(),
      pathPattern: form.pathPattern.trim(),
      targetBaseUrl: form.targetBaseUrl.trim(),
      targetPathPrefix: form.targetPathPrefix.trim(),
      requestsPerMinute: form.requestsPerMinute || null,
      headerRules: form.headerRules.map((r) => ({
        direction: r.direction,
        action: r.action,
        headerName: r.headerName.trim(),
        headerValue: r.action === 'REMOVE' ? null : (r.headerValue ?? '').trim(),
      })),
    };

    try {
      if (editing) {
        await api.updateRoute(token, editing.id, payload);
      } else {
        await api.createRoute(token, payload);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        const details = Object.entries(err.fieldErrors)
          .map(([k, v]) => `${k}: ${v}`)
          .join('; ');
        setFormError(`${err.message} (${details})`);
      } else {
        setFormError(err instanceof Error ? err.message : 'Failed to save route');
      }
    }
  };

  const toggleActive = async (route: RouteItem) => {
    try {
      await api.changeRouteStatus(token, route.id, !route.active);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change route status');
    }
  };

  const remove = async (route: RouteItem) => {
    if (!window.confirm(`Delete route "${route.routeId}"?`)) return;
    try {
      await api.deleteRoute(token, route.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete route');
    }
  };

  const openVersions = async (routeId: string) => {
    setVersionsFor(routeId);
    setVersions([]);
    try {
      setVersions(await api.getRouteVersions(token, routeId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load versions');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Routes</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Configure dynamic gateway routes, rate limits, idempotency, and header rules.
            {org && (
              <>
                {' '}
                Prefix: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">/{org.slug}/</code>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Route
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {routes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center text-sm text-slate-400">
            {loading ? 'Loading routes…' : 'No routes configured yet. Click "New Route" to publish your first API.'}
          </div>
        ) : (
          routes.map((route) => (
            <div
              key={route.id}
              className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{route.name}</span>
                    <Badge tone="slate" mono>
                      {route.routeId}
                    </Badge>
                    <Badge tone="indigo" mono>
                      v{route.configurationVersion}
                    </Badge>
                    <Badge tone={route.active ? 'emerald' : 'slate'}>
                      {route.active ? 'ACTIVE' : 'INACTIVE'}
                    </Badge>
                    {route.idempotencyEnabled && (
                      <Badge tone="sky">Idempotent POST</Badge>
                    )}
                  </div>
                  <div className="font-mono text-xs text-slate-700">
                    {route.pathPattern}{' '}
                    <span className="text-slate-400">→</span>{' '}
                    <span className="text-slate-500">
                      {route.targetBaseUrl}
                      {route.targetPathPrefix}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {route.allowedMethods.map((m) => (
                      <Badge key={m} tone={methodTone(m)} mono>
                        {m}
                      </Badge>
                    ))}
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500">
                      Limit: {route.requestsPerMinute ?? '∞'}/min
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500">
                      Timeout: {route.responseTimeoutMs} ms
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500">
                      {route.headerRules.length} header rule(s)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleActive(route)}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {route.active ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void openVersions(route.routeId)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    title="Version history"
                  >
                    <History className="h-3.5 w-3.5" /> History
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(route)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(route)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create / Edit Route Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Route — ${editing.routeId}` : 'Create Route'}
        subtitle="Changes publish to Kafka and hot-reload on the gateway automatically."
        size="xl"
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Route ID</label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={form.routeId}
                onChange={(e) => setForm({ ...form, routeId: e.target.value })}
                placeholder="orders"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Display Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Orders API"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Path Pattern (must start with <code>/{org?.slug ?? 'slug'}/</code>)
            </label>
            <input
              type="text"
              required
              value={form.pathPattern}
              onChange={(e) => setForm({ ...form, pathPattern: e.target.value })}
              placeholder={`/${org?.slug ?? 'acme'}/orders/**`}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Target Base URL</label>
              <input
                type="url"
                required
                value={form.targetBaseUrl}
                onChange={(e) => setForm({ ...form, targetBaseUrl: e.target.value })}
                placeholder="https://orders.internal"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Target Path Prefix</label>
              <input
                type="text"
                required
                value={form.targetPathPrefix}
                onChange={(e) => setForm({ ...form, targetPathPrefix: e.target.value })}
                placeholder="/v1/orders"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Requests / Minute (optional)
              </label>
              <input
                type="number"
                min={1}
                value={form.requestsPerMinute ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    requestsPerMinute: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="Unlimited if blank"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Response Timeout (ms)
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.responseTimeoutMs}
                onChange={(e) =>
                  setForm({ ...form, responseTimeoutMs: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-700">Allowed Methods</label>
            <div className="flex flex-wrap gap-2">
              {ALL_METHODS.map((m) => {
                const selected = form.allowedMethods.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleMethod(m)}
                    className={`rounded-md border px-3 py-1 font-mono text-xs font-medium transition ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.idempotencyEnabled}
                onChange={(e) => setForm({ ...form, idempotencyEnabled: e.target.checked })}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Enable POST Idempotency (<code>Idempotency-Key</code>)
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Active immediately
            </label>
          </div>

          {/* Header rules */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Header Rules
              </span>
              <button
                type="button"
                onClick={addHeaderRule}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3 w-3" /> Add Rule
              </button>
            </div>
            {form.headerRules.length === 0 ? (
              <p className="text-xs text-slate-400">No header transformations configured.</p>
            ) : (
              <div className="space-y-2">
                {form.headerRules.map((rule, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <select
                      value={rule.direction}
                      onChange={(e) =>
                        updateRule(idx, { direction: e.target.value as 'REQUEST' | 'RESPONSE' })
                      }
                      className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs sm:col-span-2"
                    >
                      <option value="REQUEST">REQUEST</option>
                      <option value="RESPONSE">RESPONSE</option>
                    </select>
                    <select
                      value={rule.action}
                      onChange={(e) =>
                        updateRule(idx, { action: e.target.value as 'ADD' | 'REMOVE' })
                      }
                      className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs sm:col-span-2"
                    >
                      <option value="ADD">ADD</option>
                      <option value="REMOVE">REMOVE</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Header name"
                      value={rule.headerName}
                      onChange={(e) => updateRule(idx, { headerName: e.target.value })}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-4"
                    />
                    <input
                      type="text"
                      disabled={rule.action === 'REMOVE'}
                      required={rule.action === 'ADD'}
                      placeholder={rule.action === 'REMOVE' ? '(removed)' : 'Value'}
                      value={rule.action === 'REMOVE' ? '' : (rule.headerValue ?? '')}
                      onChange={(e) => updateRule(idx, { headerValue: e.target.value })}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs disabled:bg-slate-100 sm:col-span-3"
                    />
                    <button
                      type="button"
                      onClick={() => removeRule(idx)}
                      className="flex items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {editing ? 'Save Changes' : 'Create Route'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Route Version History Modal */}
      <Modal
        open={versionsFor !== null}
        onClose={() => setVersionsFor(null)}
        title={`Version History — ${versionsFor ?? ''}`}
        subtitle="Immutable snapshots recorded on every create, update, toggle, and delete."
        size="xl"
      >
        {versions.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">No versions found.</div>
        ) : (
          <div className="space-y-4">
            {versions.map((v) => (
              <div key={v.id} className="overflow-hidden rounded-lg border border-slate-200">
                <div className="flex items-center justify-between bg-slate-50 px-4 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Badge tone="indigo" mono>
                      v{v.versionNumber}
                    </Badge>
                    <Badge tone="slate">{v.changeType}</Badge>
                  </div>
                  <span className="text-slate-500">{formatDateTime(v.createdAt)}</span>
                </div>
                <pre className="max-h-56 overflow-auto bg-slate-900 p-3 text-xs text-slate-100">
                  {prettyJson(v.configurationSnapshot)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
