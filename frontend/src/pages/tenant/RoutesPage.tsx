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
  targetBaseUrl: 'https://jsonplaceholder.typicode.com',
  targetPathPrefix: '/users',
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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3E3DC] pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#151514]">Routes</h1>
          <p className="mt-1 text-sm text-[#61615B]">
            Define where incoming paths are forwarded and apply limits, timeouts, and header rules.
            {org && (
              <>
                {' '}
                Prefix:{' '}
                <code className="rounded border border-[#DFDFD8] bg-white px-1.5 py-0.5 text-xs text-[#151514]">
                  /{org.slug}/
                </code>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#115E59]"
        >
          <Plus className="h-3.5 w-3.5" />
          New route
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-xs text-[#BE123C]">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-[#E2E2DA] bg-white divide-y divide-[#EEEEE8]">
        {routes.length === 0 ? (
          <div className="py-14 text-center text-sm text-[#8A8A82]">
            {loading ? 'Loading routes…' : 'No routes yet. Create your first route to publish an endpoint.'}
          </div>
        ) : (
          routes.map((route) => (
            <div key={route.id} className="p-4 transition hover:bg-[#FAFAF7] sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        route.active ? 'bg-[#0D9488]' : 'bg-[#C4C4BC]'
                      }`}
                    />
                    <span className="text-sm font-semibold text-[#151514]">{route.name}</span>
                    <Badge tone="slate" mono>
                      {route.routeId}
                    </Badge>
                    <Badge tone="teal" mono>
                      v{route.configurationVersion}
                    </Badge>
                    {route.idempotencyEnabled && <Badge tone="sky">Idempotent POST</Badge>}
                  </div>
                  <div className="font-mono text-xs text-[#2F2F2C]">
                    {route.pathPattern}{' '}
                    <span className="text-[#9A9A91]">→</span>{' '}
                    <span className="text-[#66665F]">
                      {route.targetBaseUrl}
                      {route.targetPathPrefix}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[#6A6A62]">
                    {route.allowedMethods.map((m) => (
                      <Badge key={m} tone={methodTone(m)} mono>
                        {m}
                      </Badge>
                    ))}
                    <span className="tabular-nums">
                      Limit: {route.requestsPerMinute ?? 'unlimited'}/min
                    </span>
                    <span className="text-[#C8C8BE]">·</span>
                    <span className="tabular-nums">Timeout: {route.responseTimeoutMs} ms</span>
                    <span className="text-[#C8C8BE]">·</span>
                    <span>{route.headerRules.length} header rule(s)</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleActive(route)}
                    className="rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1 text-xs font-medium text-[#2F2F2C] hover:bg-[#F5F5F0]"
                  >
                    {route.active ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void openVersions(route.routeId)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1 text-xs font-medium text-[#2F2F2C] hover:bg-[#F5F5F0]"
                  >
                    <History className="h-3.5 w-3.5" /> History
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(route)}
                    className="rounded-md p-1.5 text-[#6A6A62] hover:bg-[#F1F1EC] hover:text-[#151514]"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(route)}
                    className="rounded-md p-1.5 text-[#6A6A62] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit route — ${editing.routeId}` : 'New route'}
        subtitle="Saved updates sync to the gateway automatically."
        size="xl"
      >
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">Route ID</label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={form.routeId}
                onChange={(e) => setForm({ ...form, routeId: e.target.value })}
                placeholder="orders"
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 font-mono text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15 disabled:bg-[#F3F3EF]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">Display name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Orders API"
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">
              Path pattern (starts with <code>/{org?.slug ?? 'slug'}/</code>)
            </label>
            <input
              type="text"
              required
              value={form.pathPattern}
              onChange={(e) => setForm({ ...form, pathPattern: e.target.value })}
              placeholder={`/${org?.slug ?? 'acme'}/orders/**`}
              className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 font-mono text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">Target base URL</label>
              <input
                type="url"
                required
                value={form.targetBaseUrl}
                onChange={(e) => setForm({ ...form, targetBaseUrl: e.target.value })}
                placeholder="https://api.example.com"
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 font-mono text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">Target path prefix</label>
              <input
                type="text"
                required
                value={form.targetPathPrefix}
                onChange={(e) => setForm({ ...form, targetPathPrefix: e.target.value })}
                placeholder="/v1/orders"
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 font-mono text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">
                Requests per minute (optional)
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
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">
                Response timeout (ms)
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.responseTimeoutMs}
                onChange={(e) =>
                  setForm({ ...form, responseTimeoutMs: Number(e.target.value) })
                }
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[#3F3F3A]">Allowed methods</label>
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
                        ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                        : 'border-[#D4D4CC] bg-white text-[#595952] hover:bg-[#F5F5F0]'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-sm text-[#3F3F3A]">
              <input
                type="checkbox"
                checked={form.idempotencyEnabled}
                onChange={(e) => setForm({ ...form, idempotencyEnabled: e.target.checked })}
                className="rounded border-[#C8C8BE] accent-[#0F766E]"
              />
              Enable POST idempotency (<code>Idempotency-Key</code>)
            </label>
            <label className="flex items-center gap-2 text-sm text-[#3F3F3A]">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="rounded border-[#C8C8BE] accent-[#0F766E]"
              />
              Active immediately
            </label>
          </div>

          <div className="rounded-md border border-[#E2E2DA] bg-[#F8F8F5] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#595952]">
                Header rules
              </span>
              <button
                type="button"
                onClick={addHeaderRule}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1 text-xs font-medium text-[#2F2F2C] hover:bg-[#F1F1EC]"
              >
                <Plus className="h-3 w-3" /> Add rule
              </button>
            </div>
            {form.headerRules.length === 0 ? (
              <p className="text-xs text-[#8A8A82]">No header rules configured.</p>
            ) : (
              <div className="space-y-2">
                {form.headerRules.map((rule, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <select
                      value={rule.direction}
                      onChange={(e) =>
                        updateRule(idx, { direction: e.target.value as 'REQUEST' | 'RESPONSE' })
                      }
                      className="rounded-md border border-[#D4D4CC] bg-white px-2 py-1.5 text-xs sm:col-span-2"
                    >
                      <option value="REQUEST">REQUEST</option>
                      <option value="RESPONSE">RESPONSE</option>
                    </select>
                    <select
                      value={rule.action}
                      onChange={(e) =>
                        updateRule(idx, { action: e.target.value as 'ADD' | 'REMOVE' })
                      }
                      className="rounded-md border border-[#D4D4CC] bg-white px-2 py-1.5 text-xs sm:col-span-2"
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
                      className="rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-4"
                    />
                    <input
                      type="text"
                      disabled={rule.action === 'REMOVE'}
                      required={rule.action === 'ADD'}
                      placeholder={rule.action === 'REMOVE' ? '(removed)' : 'Value'}
                      value={rule.action === 'REMOVE' ? '' : (rule.headerValue ?? '')}
                      onChange={(e) => updateRule(idx, { headerValue: e.target.value })}
                      className="rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1.5 font-mono text-xs disabled:bg-[#F3F3EF] sm:col-span-3"
                    />
                    <button
                      type="button"
                      onClick={() => removeRule(idx)}
                      className="flex items-center justify-center rounded-md border border-[#DFDFD8] bg-white p-1.5 text-[#707069] hover:bg-[#FFF1F2] hover:text-[#BE123C] sm:col-span-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && (
            <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-[#D4D4CC] px-3.5 py-1.5 text-xs font-medium text-[#3F3F3A] hover:bg-[#F5F5F0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0F766E] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#115E59]"
            >
              {editing ? 'Save changes' : 'Create route'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Version History Modal */}
      <Modal
        open={versionsFor !== null}
        onClose={() => setVersionsFor(null)}
        title={`Version history — ${versionsFor ?? ''}`}
        subtitle="Saved snapshot for every change made to this route."
        size="xl"
      >
        {versions.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#8A8A82]">No versions found.</div>
        ) : (
          <div className="space-y-3">
            {versions.map((v) => (
              <div key={v.id} className="overflow-hidden rounded-md border border-[#E2E2DA]">
                <div className="flex items-center justify-between bg-[#F8F8F5] px-4 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Badge tone="teal" mono>
                      v{v.versionNumber}
                    </Badge>
                    <Badge tone="slate">{v.changeType}</Badge>
                  </div>
                  <span className="text-[#6A6A62] tabular-nums">{formatDateTime(v.createdAt)}</span>
                </div>
                <pre className="max-h-56 overflow-auto bg-[#171716] p-3 text-xs text-[#E7E7E1]">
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
