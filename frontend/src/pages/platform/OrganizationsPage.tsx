import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDateTime } from '../../lib/utils';
import type { Organization, OrganizationStatus, TenantAdmin } from '../../types';
import { Modal } from '../../components/Modal';
import { Badge, orgStatusTone } from '../../components/StatusBadge';

export function OrganizationsPage() {
  const { session } = useAuth();
  const token = session!.token;

  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [adminOrg, setAdminOrg] = useState<Organization | null>(null);
  const [existingAdmin, setExistingAdmin] = useState<TenantAdmin | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminEnabled, setAdminEnabled] = useState(true);
  const [adminError, setAdminError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOrgs(await api.listOrganizations(token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organizations');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreateOrg = () => {
    setEditingOrg(null);
    setOrgName('');
    setOrgSlug('');
    setFormError(null);
    setOrgModalOpen(true);
  };

  const openEditOrg = (org: Organization) => {
    setEditingOrg(org);
    setOrgName(org.name);
    setOrgSlug(org.slug);
    setFormError(null);
    setOrgModalOpen(true);
  };

  const saveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editingOrg) {
        await api.updateOrganization(token, editingOrg.id, {
          name: orgName.trim(),
          slug: orgSlug.trim().toLowerCase(),
        });
      } else {
        await api.createOrganization(token, {
          name: orgName.trim(),
          slug: orgSlug.trim().toLowerCase(),
        });
      }
      setOrgModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const setStatus = async (org: Organization, status: OrganizationStatus) => {
    try {
      await api.changeOrganizationStatus(token, org.id, status);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const removeOrg = async (org: Organization) => {
    if (!window.confirm(`Soft-delete organization "${org.name}"?`)) return;
    try {
      await api.deleteOrganization(token, org.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const openAdminModal = async (org: Organization) => {
    setAdminOrg(org);
    setAdminError(null);
    setAdminPassword('');
    setAdminLoading(true);
    try {
      const admin = await api.getTenantAdmin(token, org.id);
      setExistingAdmin(admin);
      setAdminUsername(admin.username);
      setAdminEnabled(admin.enabled);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setExistingAdmin(null);
        setAdminUsername('');
        setAdminEnabled(true);
      } else {
        setAdminError(err instanceof Error ? err.message : 'Failed to load tenant admin');
      }
    } finally {
      setAdminLoading(false);
    }
  };

  const saveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminOrg) return;
    setAdminError(null);
    try {
      const payload = {
        username: adminUsername.trim(),
        password: adminPassword,
        enabled: adminEnabled,
      };
      if (existingAdmin) {
        await api.updateTenantAdmin(token, adminOrg.id, payload);
      } else {
        await api.createTenantAdmin(token, adminOrg.id, payload);
      }
      setAdminOrg(null);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Failed to save tenant admin');
    }
  };

  const removeAdmin = async () => {
    if (!adminOrg || !existingAdmin) return;
    if (!window.confirm(`Delete tenant admin "${existingAdmin.username}"?`)) return;
    try {
      await api.deleteTenantAdmin(token, adminOrg.id);
      setAdminOrg(null);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Failed to delete tenant admin');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Organizations</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Onboard tenants, manage activation status, and provision tenant administrators.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateOrg}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Organization
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Organization</th>
              <th className="px-5 py-3">Slug</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Updated</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orgs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-400">
                  {loading ? 'Loading organizations…' : 'No organizations yet. Create your first tenant.'}
                </td>
              </tr>
            ) : (
              orgs.map((org) => (
                <tr key={org.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    {org.name}
                    <span className="ml-2 font-mono text-xs text-slate-400">#{org.id}</span>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-600">/{org.slug}/</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={orgStatusTone(org.status)}>{org.status}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">
                    {formatDateTime(org.updatedAt)}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      {org.status !== 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => void setStatus(org, 'ACTIVE')}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" /> Activate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void setStatus(org, 'SUSPENDED')}
                          className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 hover:bg-amber-100"
                        >
                          Suspend
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void openAdminModal(org)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        title="Manage Tenant Admin"
                      >
                        <UserCog className="h-3.5 w-3.5" /> Admin
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditOrg(org)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeOrg(org)}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Organization */}
      <Modal
        open={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        title={editingOrg ? 'Edit Organization' : 'Create Organization'}
        size="md"
      >
        <form onSubmit={saveOrg} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Name</label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Acme Corp"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Slug</label>
            <input
              type="text"
              required
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="acme"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <p className="mt-1 text-xs text-slate-500">
              All routes for this tenant must begin with <code className="text-slate-700">/{orgSlug || 'slug'}/</code>
            </p>
          </div>
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOrgModalOpen(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {editingOrg ? 'Save changes' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Tenant Admin Modal */}
      <Modal
        open={adminOrg !== null}
        onClose={() => setAdminOrg(null)}
        title={`Tenant Admin — ${adminOrg?.name ?? ''}`}
        subtitle={existingAdmin ? 'Update or delete the assigned tenant administrator.' : 'Create the tenant administrator account.'}
        size="md"
      >
        {adminLoading ? (
          <div className="py-8 text-center text-sm text-slate-400">Loading…</div>
        ) : (
          <form onSubmit={saveAdmin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Username</label>
              <input
                type="text"
                required
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="acme-admin"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Password {existingAdmin && <span className="text-slate-400">(set new password)</span>}
              </label>
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={adminEnabled}
                onChange={(e) => setAdminEnabled(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Account enabled
            </label>
            {adminError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {adminError}
              </div>
            )}
            <div className="flex items-center justify-between pt-2">
              {existingAdmin ? (
                <button
                  type="button"
                  onClick={() => void removeAdmin()}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Delete admin
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdminOrg(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  {existingAdmin ? 'Update Admin' : 'Create Admin'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
