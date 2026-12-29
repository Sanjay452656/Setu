export type UserRole = 'PLATFORM_ADMIN' | 'TENANT_ADMIN' | 'GATEWAY_SERVICE';
export type OrganizationStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DELETED';

export interface LoginResponse {
  token: string;
  tokenType: string;
  expiresInSeconds: number;
  role: UserRole;
  organizationId: number | null;
}

export interface AuthSession {
  token: string;
  role: UserRole;
  organizationId: number | null;
  username: string;
  expiresAt: number;
}

export interface Organization {
  id: number;
  name: string;
  slug: string;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TenantAdmin {
  id: number;
  organisationId: number;
  username: string;
  enabled: boolean;
}

export interface HeaderRule {
  id?: number;
  direction: 'REQUEST' | 'RESPONSE';
  action: 'ADD' | 'REMOVE';
  headerName: string;
  headerValue?: string | null;
}

export interface RouteItem {
  id: number;
  organizationId: number;
  routeId: string;
  name: string;
  pathPattern: string;
  targetBaseUrl: string;
  targetPathPrefix: string;
  requestsPerMinute: number | null;
  responseTimeoutMs: number;
  idempotencyEnabled: boolean;
  active: boolean;
  configurationVersion: number;
  allowedMethods: string[];
  headerRules: HeaderRule[];
  createdAt: string;
  updatedAt: string;
}

export interface RoutePayload {
  routeId: string;
  name: string;
  pathPattern: string;
  targetBaseUrl: string;
  targetPathPrefix: string;
  requestsPerMinute: number | null;
  responseTimeoutMs: number;
  idempotencyEnabled: boolean;
  active: boolean;
  allowedMethods: string[];
  headerRules: HeaderRule[];
}

export interface RouteVersion {
  id: number;
  routeId: string;
  versionNumber: number;
  changeType: string;
  configurationSnapshot: string;
  createdAt: string;
}

export interface AuditRecord {
  id: number;
  actor: string;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId: string | null;
  durationMs: number;
  result: string;
  details: string | null;
  createdAt: string;
}

export interface AnalyticsSummary {
  totalRequests: number;
  successCount: number;
  errorCount: number;
  rateLimitedCount: number;
  idempotencyReplayedCount: number;
  averageDurationMs: number;
  maxDurationMs: number;
}

export interface RouteUsage {
  routeId: string;
  requestCount: number;
  errorCount: number;
  rateLimitedCount: number;
  averageDurationMs: number;
}

export interface AccessEvent {
  eventId: string;
  organizationId: number | null;
  routeId: string | null;
  method: string;
  path: string;
  statusCode: number;
  outcome: string;
  rateLimited: boolean;
  idempotencyReplayed: boolean;
  durationMs: number;
  clientIp: string;
  correlationId: string;
  occurredAt: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
