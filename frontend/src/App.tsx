import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import type { UserRole } from './types';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { OrganizationsPage } from './pages/platform/OrganizationsPage';
import { PlatformAnalyticsPage } from './pages/platform/PlatformAnalyticsPage';
import { RoutesPage } from './pages/tenant/RoutesPage';
import { GatewayTesterPage } from './pages/tenant/GatewayTesterPage';
import { TenantAnalyticsPage } from './pages/tenant/TenantAnalyticsPage';
import { AuditLogPage } from './pages/tenant/AuditLogPage';
import { OrganizationPage } from './pages/tenant/OrganizationPage';

function RequireRole({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (session.role !== role) {
    return (
      <Navigate
        to={session.role === 'PLATFORM_ADMIN' ? '/platform/organizations' : '/tenant/routes'}
        replace
      />
    );
  }
  return <>{children}</>;
}

function HomeRedirect() {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={session.role === 'PLATFORM_ADMIN' ? '/platform/organizations' : '/tenant/routes'}
      replace
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<HomeRedirect />} />

          <Route
            element={
              <RequireRole role="PLATFORM_ADMIN">
                <Layout />
              </RequireRole>
            }
          >
            <Route path="/platform/organizations" element={<OrganizationsPage />} />
            <Route path="/platform/analytics" element={<PlatformAnalyticsPage />} />
          </Route>

          <Route
            element={
              <RequireRole role="TENANT_ADMIN">
                <Layout />
              </RequireRole>
            }
          >
            <Route path="/tenant/routes" element={<RoutesPage />} />
            <Route path="/tenant/tester" element={<GatewayTesterPage />} />
            <Route path="/tenant/analytics" element={<TenantAnalyticsPage />} />
            <Route path="/tenant/audit" element={<AuditLogPage />} />
            <Route path="/tenant/organization" element={<OrganizationPage />} />
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
