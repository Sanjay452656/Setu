import type {
  AccessEvent,
  AnalyticsSummary,
  AuditRecord,
  LoginResponse,
  Organization,
  OrganizationStatus,
  PageResponse,
  RouteItem,
  RoutePayload,
  RouteUsage,
  RouteVersion,
  TenantAdmin,
} from '../types';

export const MANAGEMENT_URL =
  import.meta.env.VITE_MANAGEMENT_API_URL ?? 'http://localhost:8081';
export const ANALYTICS_URL =
  import.meta.env.VITE_ANALYTICS_API_URL ?? 'http://localhost:8082';
export const GATEWAY_URL =
  import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:8080';

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string> | null;

  constructor(status: number, message: string, fieldErrors?: Record<string, string> | null) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
};

async function request<T>(baseUrl: string, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const message =
      (json?.message as string | undefined) || `Request failed (${res.status})`;
    const fieldErrors = (json?.errors as Record<string, string> | undefined) ?? null;
    throw new ApiError(res.status, message, fieldErrors);
  }

  return json as T;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  });
  const q = sp.toString();
  return q ? `?${q}` : '';
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResponse>(MANAGEMENT_URL, '/api/auth/login', {
      method: 'POST',
      body: { username, password },
    }),

  // Health checks
  checkHealth: async (baseUrl: string): Promise<boolean> => {
    try {
      const res = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(3000) });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Platform organizations
  listOrganizations: (token: string) =>
    request<Organization[]>(MANAGEMENT_URL, '/api/platform/organizations', { token }),
  createOrganization: (token: string, body: { name: string; slug: string }) =>
    request<Organization>(MANAGEMENT_URL, '/api/platform/organizations', {
      method: 'POST',
      body,
      token,
    }),
  updateOrganization: (token: string, id: number, body: { name: string; slug: string }) =>
    request<Organization>(MANAGEMENT_URL, `/api/platform/organizations/${id}`, {
      method: 'PUT',
      body,
      token,
    }),

  changeOrganizationStatus: (token: string, id: number, status: OrganizationStatus) =>
    request<Organization>(MANAGEMENT_URL, `/api/platform/organizations/${id}/status`, {
      method: 'PATCH',
      body: { status },
      token,
    }),

  deleteOrganization: (token: string, id: number) =>
    request<void>(MANAGEMENT_URL, `/api/platform/organizations/${id}`, {
      method: 'DELETE',
      token,
    }),

  // Platform tenant admins
  getTenantAdmin: (token: string, orgId: number) =>
    request<TenantAdmin>(MANAGEMENT_URL, `/api/platform/organizations/${orgId}/tenant-admin`, {
      token,
    }),

  createTenantAdmin: (
    token: string,
    orgId: number,
    body: { username: string; password: string; enabled: boolean },
  ) =>
    request<TenantAdmin>(MANAGEMENT_URL, `/api/platform/organizations/${orgId}/tenant-admin`, {
      method: 'POST',
      body,
      token,
    }),

  updateTenantAdmin: (
    token: string,
    orgId: number,
    body: { username: string; password: string; enabled: boolean },
  ) =>
    request<TenantAdmin>(MANAGEMENT_URL, `/api/platform/organizations/${orgId}/tenant-admin`, {
      method: 'PUT',
      body,
      token,
    }),
  deleteTenantAdmin: (token: string, orgId: number) =>
    request<void>(MANAGEMENT_URL, `/api/platform/organizations/${orgId}/tenant-admin`, {
      method: 'DELETE',
      token,
    }),

  // Tenant organization
  getOwnOrganization: (token: string) =>
    request<Organization>(MANAGEMENT_URL, '/api/tenant/organization', { token }),
  updateOwnOrganization: (token: string, body: { name: string }) =>
    request<Organization>(MANAGEMENT_URL, '/api/tenant/organization', {
      method: 'PUT',
      body,
      token,
    }),

  // Tenant routes
  listRoutes: (token: string) =>
    request<RouteItem[]>(MANAGEMENT_URL, '/api/tenant/routes', { token }),
  createRoute: (token: string, body: RoutePayload) =>
    request<RouteItem>(MANAGEMENT_URL, '/api/tenant/routes', {
      method: 'POST',
      body,
      token,
    }),
  updateRoute: (token: string, id: number, body: RoutePayload) =>
    request<RouteItem>(MANAGEMENT_URL, `/api/tenant/routes/${id}`, {
      method: 'PUT',
      body,
      token,
    }),
  changeRouteStatus: (token: string, id: number, active: boolean) =>
    request<RouteItem>(MANAGEMENT_URL, `/api/tenant/routes/${id}/status`, {
      method: 'PATCH',
      body: { active },
      token,
    }),
  deleteRoute: (token: string, id: number) =>
    request<void>(MANAGEMENT_URL, `/api/tenant/routes/${id}`, {
      method: 'DELETE',
      token,
    }),
  getRouteVersions: (token: string, routeId: string) =>
    request<RouteVersion[]>(
      MANAGEMENT_URL,
      `/api/tenant/route-versions/${encodeURIComponent(routeId)}`,
      { token },
    ),
  getAuditRecords: (token: string) =>
    request<AuditRecord[]>(MANAGEMENT_URL, '/api/tenant/audit-records', { token }),

  // Analytics (shared shape for platform & tenant)
  getAnalyticsSummary: (
    token: string,
    scope: 'platform' | 'tenant',
    params: { organizationId?: number; from?: string; to?: string },
  ) =>
    request<AnalyticsSummary>(
      ANALYTICS_URL,
      `/api/${scope}/analytics/summary${buildQuery(params)}`,
      { token },
    ),
  getAnalyticsRoutes: (
    token: string,
    scope: 'platform' | 'tenant',
    params: { organizationId?: number; from?: string; to?: string; limit?: number },
  ) =>
    request<RouteUsage[]>(
      ANALYTICS_URL,
      `/api/${scope}/analytics/routes${buildQuery(params)}`,
      { token },
    ),
  getAnalyticsEvents: (
    token: string,
    scope: 'platform' | 'tenant',
    params: {
      organizationId?: number;
      routeId?: string;
      from?: string;
      to?: string;
      page?: number;
      size?: number;
    },
  ) =>
    request<PageResponse<AccessEvent>>(
      ANALYTICS_URL,
      `/api/${scope}/analytics/events${buildQuery(params)}`,
      { token },
    ),
};
