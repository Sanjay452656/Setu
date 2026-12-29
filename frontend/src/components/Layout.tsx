import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  FileClock,
  FlaskConical,
  LogOut,
  Network,
  Route,
  Settings,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { cn } from '../lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const platformNav: NavItem[] = [
  { to: '/platform/organizations', label: 'Organizations', icon: Building2 },
  { to: '/platform/analytics', label: 'Analytics', icon: Activity },
];

const tenantNav: NavItem[] = [
  { to: '/tenant/routes', label: 'Routes', icon: Route },
  { to: '/tenant/tester', label: 'Gateway Tester', icon: FlaskConical },
  { to: '/tenant/analytics', label: 'Analytics', icon: Activity },
  { to: '/tenant/audit', label: 'Audit Log', icon: FileClock },
  { to: '/tenant/organization', label: 'Organization', icon: Settings },
];

export function Layout() {
  const { session, logout } = useAuth();
  const navigate = useNavigate();

  const items = session?.role === 'PLATFORM_ADMIN' ? platformNav : tenantNav;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 flex w-64 flex-col bg-slate-900 text-slate-300">
        <div className="flex h-16 items-center gap-3 border-b border-slate-800 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-white shadow-sm">
            <Network className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">Setu</div>
            <div className="text-[11px] text-slate-400">
              {session?.role === 'PLATFORM_ADMIN' ? 'Platform Console' : 'Tenant Console'}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                  isActive
                    ? 'bg-indigo-500/15 text-indigo-300'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100',
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 rounded-lg bg-slate-800/70 px-3 py-2.5">
            <div className="truncate text-sm font-medium text-white">{session?.username}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {session?.role}
              {session?.organizationId != null && (
                <span className="font-mono text-slate-500">#{session.organizationId}</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="ml-64 flex-1 px-8 py-7">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
