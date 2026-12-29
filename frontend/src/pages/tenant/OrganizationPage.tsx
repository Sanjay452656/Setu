import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { Organization } from '../../types';
import { Badge, orgStatusTone } from '../../components/StatusBadge';

export function OrganizationPage() {
  const { session } = useAuth();
  const [org, setOrg] = useState<Organization | null>(null);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getOwnOrganization(session!.token)
      .then((o) => {
        setOrg(o);
        setName(o.name);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load organization'));
  }, [session]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setError(null);
    try {
      const updated = await api.updateOwnOrganization(session!.token, { name: name.trim() });
      setOrg(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Organization Settings</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          View your tenant prefix and update your organization display name.
        </p>
      </div>

      {org && (
        <form onSubmit={save} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs text-slate-500">Tenant Route Prefix</div>
              <div className="mt-0.5 font-mono text-sm font-medium text-slate-900">
                /{org.slug}/
              </div>
            </div>
            <Badge tone={orgStatusTone(org.status)}>{org.status}</Badge>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Organization Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setSaved(false);
                setName(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          {saved && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              Organization name updated.
            </div>
          )}

          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Save changes
          </button>
        </form>
      )}
    </div>
  );
}
