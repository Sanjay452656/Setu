import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ANALYTICS_URL, api, GATEWAY_URL, MANAGEMENT_URL } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SetuLogo, SetuWordmark } from '../components/SetuLogo';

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
      {/* Left panel — concise & clear */}
      <section className="flex flex-col justify-between border-b border-[#E2E2DA] bg-[#EFEFEB] px-7 py-10 sm:px-12 lg:col-span-6 lg:border-b-0 lg:border-r lg:px-16 lg:py-12">
        <div className="flex items-center gap-3">
          <SetuLogo size={32} />
          <SetuWordmark size="md" />
        </div>

        <div className="my-12 max-w-md lg:my-0">
          <h1 className="text-3xl font-semibold leading-[1.2] tracking-tight text-[#151514] sm:text-[34px]">
            Manage API routes and traffic for every organization.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#52524C]">
            Setu sits in front of your backend services so teams can publish routes, control
            traffic limits, and track usage from one place.
          </p>
          <p className="mt-5 text-xs text-[#6B6B64]">
            For platform and organization administrators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#595952]">
          <HealthDot label="Management" ok={health.mgmt} />
          <HealthDot label="Gateway" ok={health.gw} />
          <HealthDot label="Analytics" ok={health.an} />
        </div>
      </section>

      {/* Right sign-in panel */}
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <h2 className="text-xl font-semibold tracking-tight text-[#151514]">Sign in</h2>
          <p className="mt-1 text-sm text-[#61615B]">
            Use your assigned administrator credentials.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                placeholder="Username"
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
                placeholder="Password"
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
              {submitting ? 'Signing in…' : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 rounded-md border border-[#E2E2DA] bg-[#EFEFEB]/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#3F3F3A]">Try demo tenant account</span>
              <button
                type="button"
                onClick={() => {
                  setUsername('demo-admin');
                  setPassword('DemoUser@123');
                  setError(null);
                }}
                className="text-xs font-medium text-[#0F766E] hover:underline"
              >
                Fill credentials
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-xs text-[#2F2F2C]">
              <div>
                <span className="block font-sans text-[11px] text-[#707069]">Username</span>
                demo-admin
              </div>
              <div>
                <span className="block font-sans text-[11px] text-[#707069]">Password</span>
                DemoUser@123
              </div>
            </div>
            <p className="mt-2.5 text-[11px] leading-snug text-[#6A6A62]">
              Free-tier services sleep when idle — first request may take ~45s to wake up.
            </p>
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
