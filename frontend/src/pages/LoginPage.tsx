import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Network } from 'lucide-react';
import { ANALYTICS_URL, api, GATEWAY_URL, MANAGEMENT_URL } from '../lib/api';
import { useAuth } from '../lib/auth';

export function LoginPage() {
  const { login, session } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<{ mgmt: boolean | null; gw: boolean | null; an: boolean | null }>({
    mgmt: null,
    gw: null,
    an: null,
  });

  useEffect(() => {
    if (session) {
      navigate(session.role === 'PLATFORM_ADMIN' ? '/platform/organizations' : '/tenant/routes', {
        replace: true,
      });
    }
  }, [session, navigate]);

  useEffect(() => {
    Promise.all([
      api.checkHealth(MANAGEMENT_URL),
      api.checkHealth(GATEWAY_URL),
      api.checkHealth(ANALYTICS_URL),
    ]).then(([mgmt, gw, an]) => setHealth({ mgmt, gw, an }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const next = await login(username, password);
      if (next.role === 'PLATFORM_ADMIN') {
        navigate('/platform/organizations');
      } else if (next.role === 'TENANT_ADMIN') {
        navigate('/tenant/routes');
      } else {
        setError('This console supports PLATFORM_ADMIN and TENANT_ADMIN accounts.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl ring-1 ring-slate-200/10">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Network className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">Setu Console</h1>
            <p className="text-xs text-slate-500">Multi-tenant API gateway control plane</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Username</label>
            <input
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="platform-admin or tenant admin"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-4 text-[11px] text-slate-500">
          <HealthDot label="Management" ok={health.mgmt} />
          <HealthDot label="Gateway" ok={health.gw} />
          <HealthDot label="Analytics" ok={health.an} />
        </div>
      </div>
    </div>
  );
}

function HealthDot({ label, ok }: { label: string; ok: boolean | null }) {
  const color = ok === null ? 'bg-slate-300' : ok ? 'bg-emerald-500' : 'bg-rose-500';
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}
