import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  FileClock,
  FlaskConical,
  LogOut,
  Menu,
  Route,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { cn } from '../lib/utils';
import { SetuLogo } from './SetuLogo';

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
  { to: '/tenant/tester', label: 'Tester', icon: FlaskConical },
  { to: '/tenant/analytics', label: 'Analytics', icon: Activity },
  { to: '/tenant/audit', label: 'Audit log', icon: FileClock },
  { to: '/tenant/organization', label: 'Organization', icon: Settings },
];

export function Layout() {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = session?.role === 'PLATFORM_ADMIN' ? platformNav : tenantNav;
  const roleLabel = session?.role === 'PLATFORM_ADMIN' ? 'Platform admin' : 'Tenant admin';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#EFEFEB] text-[#2F2F2C]">
      <div className="flex h-14 items-center justify-between border-b border-[#E0E0D9] px-4">
        <div className="flex items-center gap-2.5">
          <SetuLogo size={26} />
          <div className="leading-none">
            <div className="text-[15px] font-semibold tracking-tight text-[#151514]">setu</div>
            <div className="mt-0.5 text-[11px] text-[#66665F]">
              {session?.role === 'PLATFORM_ADMIN' ? 'Platform' : 'Tenant console'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-[#66665F] hover:bg-[#E4E4DD] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 px-2.5 py-3">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition',
                isActive
                  ? 'bg-white text-[#151514] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-[#DFDFD8]'
                  : 'text-[#595952] hover:bg-[#E7E7E0] hover:text-[#151514]',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#0D9488]" />
                )}
                <Icon className={cn('h-4 w-4', isActive ? 'text-[#0F766E]' : 'text-[#73736B]')} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[#E0E0D9] p-3">
        <div className="mb-2.5 px-1">
          <div className="truncate text-[13px] font-medium text-[#151514]">
            {session?.username}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#66665F]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
            <span>{roleLabel}</span>
            {session?.organizationId != null && (
              <span className="font-mono text-[#7C7C74]">#{session.organizationId}</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D4D4CC] bg-white px-3 py-1.5 text-xs font-medium text-[#3F3F3A] transition hover:border-[#BDBC9F] hover:text-[#151514]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-[232px] border-r border-[#E0E0D9] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E0E0D9] bg-[#EFEFEB] px-4 lg:hidden">
        <div className="flex items-center gap-2">
          <SetuLogo size={24} />
          <span className="text-[15px] font-semibold tracking-tight text-[#151514]">setu</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-md border border-[#D4D4CC] bg-white p-1.5 text-[#3F3F3A]"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-[248px] border-r border-[#E0E0D9] shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-[#141413]/40"
            onClick={() => setMobileOpen(false)}
            aria-label="Dismiss navigation"
          />
        </div>
      )}

      <main className="px-5 py-6 sm:px-8 lg:ml-[232px] lg:py-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
