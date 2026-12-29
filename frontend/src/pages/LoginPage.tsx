import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ANALYTICS_URL, api, GATEWAY_URL, MANAGEMENT_URL } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SetuLogo } from '../components/SetuLogo';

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
        setError('This console is for platform and organization administrators.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F7F7F5] lg:grid-cols-12">
      {/* Left editorial explanation panel */}
      <section className="flex flex-col justify-between border-b border-[#E2E2DA] bg-[#EFEFEB] px-7 py-10 sm:px-12 lg:col-span-7 lg:border-b-0 lg:border-r lg:px-16 lg:py-12">
        <div className="flex items-center gap-2.5">
          <SetuLogo size={30} />
          <span className="text-lg font-semibold tracking-tight text-[#151514]">setu</span>
        </div>

        <div className="my-12 max-w-lg lg:my-0">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#0F766E]">
            API Gateway Console
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-[1.18] tracking-tight text-[#151514] sm:text-4xl">
            One front door for every organization’s APIs.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-[#4E4E48]">
            Setu sits between your callers and your backend services. Instead of rewriting
            traffic limits, duplicate-request protection, and request headers inside every
            application, teams manage those rules here in one place.
          </p>
          <p className="mt-3.5 text-[15px] leading-relaxed text-[#4E4E48]">
            It was built so multiple organizations can share the same gateway safely—each
            gets its own route prefix, its own settings, and its own usage history.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[#DADAD1] pt-6 sm:grid-cols-2">
            <div>
              <h2 className="text-sm font-semibold text-[#151514]">Platform admins</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5E5E57]">
                Create and activate organizations, assign their admin accounts, and review
                traffic across the whole platform.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#151514]">Organization admins</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5E5E57]">
                Publish routes, set rate limits and timeouts, test live requests, and track
                errors, version history, and audit logs.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#6B6B64]">
          “Setu” means bridge — connecting incoming client traffic to the right service.
        </p>
      </section>

      {/* Right sign-in panel */}
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-5 lg:px-14">
        <div className="mx-auto w-full max-w-sm">
          <h2 className="text-xl font-semibold tracking-tight text-[#151514]">Sign in</h2>
          <p className="mt-1 text-sm text-[#61615B]">
            Enter the username and password assigned to your account.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-xs font-medium text-[#3F3F3A]"
              >
                Username
              </label>
              <input
                id="username"
                type="text"
                required
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. demo-admin"
                className="w-full rounded-md border border-[#D4D4CC] bg-white px-3 py-2 text-sm text-[#151514] outline-none transition placeholder:text-[#9A9A91] focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-[#3F3F3A]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-md border border-[#D4D4CC] bg-white px-3 py-2 text-sm text-[#151514] outline-none transition placeholder:text-[#9A9A91] focus:border-[#0F766E] focus:ring-2 focus:ring-[#0D9488]/15"
              />
            </div>

            {error && (
              <div className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0F766E] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#115E59] disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Continue to console'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-8 border-t border-[#E4E4DC] pt-4">
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#7A7A72]">
              Service status
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#595952]">
              <HealthDot label="Management" ok={health.mgmt} />
              <HealthDot label="Gateway" ok={health.gw} />
              <HealthDot label="Analytics" ok={health.an} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function HealthDot({ label, ok }: { label: string; ok: boolean | null }) {
  const color = ok === null ? 'bg-[#C4C4BC]' : ok ? 'bg-[#0D9488]' : 'bg-[#BE123C]';
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}
