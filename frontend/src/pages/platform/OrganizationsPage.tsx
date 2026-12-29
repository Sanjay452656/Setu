import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, UserCog } from 'lucide-react';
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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3E3DC] pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#151514]">Organizations</h1>
          <p className="mt-1 text-sm text-[#61615B]">
            Onboard tenants, control activation status, and manage admin accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateOrg}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#115E59]"
        >
          <Plus className="h-3.5 w-3.5" />
          New organization
        </button>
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
                <th className="px-4 py-2.5">Organization</th>
                <th className="px-4 py-2.5">Route prefix</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Updated</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEE8]">
              {orgs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-[#8A8A82]">
                    {loading ? 'Loading organizations…' : 'No organizations yet. Create the first one to get started.'}
                  </td>
                </tr>
              ) : (
                orgs.map((org) => (
                  <tr key={org.id} className="hover:bg-[#FAFAF7]">
                    <td className="px-4 py-3 font-medium text-[#151514]">
                      {org.name}
                      <span className="ml-2 font-mono text-xs font-normal text-[#8A8A82]">
                        #{org.id}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#4F4F49]">/{org.slug}/</td>
                    <td className="px-4 py-3">
                      <Badge tone={orgStatusTone(org.status)}>{org.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#6A6A62] tabular-nums">
                      {formatDateTime(org.updatedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {org.status !== 'ACTIVE' ? (
                          <button
                            type="button"
                            onClick={() => void setStatus(org, 'ACTIVE')}
                            className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-medium text-[#047857] hover:bg-[#D1FAE5]"
                          >
                            Activate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void setStatus(org, 'SUSPENDED')}
                            className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-medium text-[#B45309] hover:bg-[#FEF3C7]"
                          >
                            Suspend
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void openAdminModal(org)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D4D4CC] bg-white px-2.5 py-1 text-xs font-medium text-[#2F2F2C] hover:bg-[#F5F5F0]"
                        >
                          <UserCog className="h-3.5 w-3.5" /> Admin
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditOrg(org)}
                          className="rounded-md p-1.5 text-[#6A6A62] hover:bg-[#F1F1EC] hover:text-[#151514]"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeOrg(org)}
                          className="rounded-md p-1.5 text-[#6A6A62] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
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
      </div>

      {/* Create / Edit Organization */}
      <Modal
        open={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        title={editingOrg ? 'Edit organization' : 'New organization'}
        size="md"
      >
        <form onSubmit={saveOrg} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">Name</label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Acme Corp"
              className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">Slug</label>
            <input
              type="text"
              required
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="acme"
              className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 font-mono text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
            />
            <p className="mt-1 text-xs text-[#6A6A62]">
              Routes for this organization start with{' '}
              <code className="text-[#151514]">/{orgSlug || 'slug'}/</code>
            </p>
          </div>
          {formError && (
            <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
              {formError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOrgModalOpen(false)}
              className="rounded-md border border-[#D4D4CC] px-3.5 py-1.5 text-xs font-medium text-[#3F3F3A] hover:bg-[#F5F5F0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0F766E] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#115E59]"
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
        title={`Tenant admin — ${adminOrg?.name ?? ''}`}
        subtitle={
          existingAdmin
            ? 'Update or remove the assigned administrator account.'
            : 'Create the administrator account for this organization.'
        }
        size="md"
      >
        {adminLoading ? (
          <div className="py-8 text-center text-sm text-[#8A8A82]">Loading…</div>
        ) : (
          <form onSubmit={saveAdmin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">Username</label>
              <input
                type="text"
                required
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="acme-admin"
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">
                Password {existingAdmin && <span className="text-[#8A8A82]">(new password)</span>}
              </label>
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-[#3F3F3A]">
              <input
                type="checkbox"
                checked={adminEnabled}
                onChange={(e) => setAdminEnabled(e.target.checked)}
                className="rounded border-[#C8C8BE] accent-[#0F766E]"
              />
              Account enabled
            </label>
            {adminError && (
              <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
                {adminError}
              </div>
            )}
            <div className="flex items-center justify-between pt-2">
              {existingAdmin ? (
                <button
                  type="button"
                  onClick={() => void removeAdmin()}
                  className="text-xs font-medium text-[#BE123C] hover:underline"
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
                  className="rounded-md border border-[#D4D4CC] px-3.5 py-1.5 text-xs font-medium text-[#3F3F3A] hover:bg-[#F5F5F0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#0F766E] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#115E59]"
                >
                  {existingAdmin ? 'Update admin' : 'Create admin'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
