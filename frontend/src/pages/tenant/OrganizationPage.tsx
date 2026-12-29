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
      <div className="border-b border-[#E3E3DC] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#151514]">Organization</h1>
        <p className="mt-1 text-sm text-[#61615B]">
          View your assigned route prefix and update your display name.
        </p>
      </div>

      {org && (
        <form onSubmit={save} className="space-y-4 rounded-lg border border-[#E2E2DA] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#EEEEE8] pb-4">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#707069]">
                Route prefix
              </div>
              <div className="mt-0.5 font-mono text-sm font-medium text-[#151514]">
                /{org.slug}/
              </div>
            </div>
            <Badge tone={orgStatusTone(org.status)}>{org.status}</Badge>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#3F3F3A]">
              Organization name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setSaved(false);
                setName(e.target.value);
              }}
              className="w-full rounded-md border border-[#D4D4CC] px-3 py-2 text-sm outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
            />
          </div>

          {error && (
            <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
              {error}
            </div>
          )}
          {saved && (
            <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs text-[#047857]">
              Organization name updated.
            </div>
          )}

          <button
            type="submit"
            className="rounded-md bg-[#0F766E] px-4 py-2 text-xs font-medium text-white hover:bg-[#115E59]"
          >
            Save changes
          </button>
        </form>
      )}
    </div>
  );
}
