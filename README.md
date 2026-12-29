# Setu

**Live Console:** https://setu-iota-amber.vercel.app

**Setu** (*"bridge"* in Sanskrit) is a multi-tenant API gateway platform built with **Java 21**, **Spring Boot 4.2.1**, **React 19**, **PostgreSQL**, **MongoDB**, **Redis**, and **Apache Kafka**.

Multiple organizations share one gateway safely — each gets its own route prefix (`/<slug>/**`), dynamic rate limiting, duplicate-`POST` protection, request/response header rules, versioned configuration history, control-plane auditing, and usage analytics.

---

## Architecture

```mermaid
flowchart LR
    UI["Setu Console (Vercel)<br/>React · Vite · TypeScript"]
    Client["API Clients"]

    subgraph Render["Backend Services (Render · Docker)"]
        Mgmt["api-management-service<br/>:8081 (Control Plane)"]
        GW["smart-gateway-service<br/>:8080 (Data Plane)"]
        Analytics["analytics-service<br/>:8082 (Telemetry)"]
    end

    PG[("Neon PostgreSQL<br/>Orgs · Routes · Versions · Audit")]
    Redis[("Upstash Redis (TLS)<br/>Rate Limits · Idempotency")]
    Kafka[["Aiven Apache Kafka (SASL_SSL)<br/>Config & Access Events"]]
    Mongo[("MongoDB Atlas M0<br/>Access Events & Aggregations")]
    Upstream["Upstream Backend APIs"]

    UI -->|JWT REST| Mgmt
    UI -->|JWT REST| Analytics
    UI -->|Live Tester| GW
    Client --> GW

    Mgmt --> PG
    Mgmt -->|AFTER_COMMIT config event| Kafka
    Kafka -->|hot-reload routes| GW
    GW -->|fetch active routes| Mgmt

    GW --> Redis
    GW --> Upstream
    GW -->|async access event| Kafka
    Kafka -->|idempotent ingest| Analytics
    Analytics --> Mongo
```

| Service | Port | Responsibility | Backing Stores |
|---|---|---|---|
| `api-management-service` | `8081` | JWT auth, organizations, tenant admins, route CRUD, versioning, audit log, config-change events | PostgreSQL, Kafka |
| `smart-gateway-service` | `8080` | Dynamic route matching, Redis Lua rate limiting, `POST` idempotency, header rules, upstream forwarding, access-event publishing | Redis, Kafka |
| `analytics-service` | `8082` | Idempotent event ingestion and tenant/platform aggregation APIs | MongoDB, Kafka |
| `frontend` | `5173` | Admin console for Platform & Tenant admins + built-in Gateway Tester | — |

### Event Topics
- `gateway-configuration-events` — control-plane changes (`api-management-service` → `smart-gateway-service`).
- `gateway-access-events` — per-request telemetry (`smart-gateway-service` → `analytics-service`).

---

## Key Engineering Decisions

- **Control plane vs. data plane separation:** Admin traffic and live proxied API traffic are isolated into separate services; the gateway holds active compiled routes inside an `AtomicReference<List<CompiledRoute>>` for lock-free reads and atomic swaps on Kafka updates.
- **Transactional event safety:** `api-management-service` publishes config-change events via `@TransactionalEventListener(AFTER_COMMIT)` so the gateway never loads rolled-back changes.
- **Atomic Redis rate limiting:** Fixed-window per-tenant/route/IP limits execute inside a single Lua script (`INCR` + `EXPIRE` + `TTL`), failing closed (`503`) if Redis is unavailable.
- **`POST` idempotency with payload fingerprinting:** Uses Redis `SET NX EX` (`IN_PROGRESS` → `COMPLETED`) scoped per tenant and route, storing a SHA-256 hash of the request body (`409` on concurrent duplicate, `422` on payload mismatch, replay with `X-Idempotency-Replayed: true`, lock release on timeout/`5xx`).
- **Reverse-proxy correctness:** Strips hop-by-hop and JDK `HttpClient` restricted headers, sets `Redirect.NEVER`, applies per-route `responseTimeoutMs`, maps timeouts to `504` and connection failures to `502`, and preserves `X-Correlation-ID`.
- **Fail-open telemetry & idempotent consumption:** Gateway publishes access events asynchronously in a `finally` block (never slowing or breaking live requests). `analytics-service` enforces a unique MongoDB index on `eventId`, safely ignoring `DuplicateKeyException` on Kafka redeliveries, and queries metrics with MongoDB aggregation pipelines.
- **Multi-tenant security:** Stateless HS256 JWTs shared across Management and Analytics; tenant endpoints derive `organizationId` exclusively from the signed token claim (preventing IDOR).

---

## Cloud Deployment Stack (\$0/month)

- **Frontend:** Vercel (`frontend/vercel.json` handles SPA rewrites)
- **Backend:** 3 Docker Web Services on Render (multi-stage JDK/JRE 21 Alpine, `-XX:+UseSerialGC`)
- **PostgreSQL:** Neon (serverless Postgres, Flyway migrations run on boot)
- **MongoDB:** MongoDB Atlas M0
- **Redis:** Upstash Redis (`rediss://` TLS)
- **Kafka:** Aiven for Apache Kafka (`SASL_SSL` with `ca.pem` via Render Secret Files, replication factor `2`)

*(An optional AWS EC2 + Caddy + Compose deployment config is also included in `compose.prod.yaml` and `Caddyfile`.)*

---

## Local Development

### Prerequisites
- Java 21, Node.js 22+, Docker (for Redis & Kafka)
- Local PostgreSQL (`localhost:5432/setu_management`) and MongoDB (`localhost:27017`) — *or* start them with `docker compose --profile full up -d`.

### 1. Start Backing Infrastructure
```powershell
docker compose up -d
```

### 2. Set Environment Variables (PowerShell)
```powershell
$env:SETU_DB_PASSWORD = "your-postgres-password"
$env:JWT_SECRET = "your-32-plus-byte-shared-hs256-secret"
$env:GATEKEEPER_GATEWAY_PASSWORD = "your-gateway-service-password"
```

### 3. Run Services (Separate Terminals)
```powershell
cd api-management-service; .\mvnw.cmd spring-boot:run
```
```powershell
cd analytics-service; .\mvnw.cmd spring-boot:run
```
```powershell
cd smart-gateway-service; .\mvnw.cmd spring-boot:run
```
```powershell
cd frontend; npm install; npm run dev
```

*(Start `api-management-service` before `smart-gateway-service` so the gateway fetches active routes on startup.)*

### Environment Variables Reference

| Service | Required Variables | Optional / Defaults |
|---|---|---|
| `api-management-service` | `SETU_DB_PASSWORD`, `JWT_SECRET` | `SETU_DB_URL`, `SETU_DB_USERNAME`, `JWT_EXPIRATION_SECONDS`, `APP_CORS_ALLOWED_ORIGINS`, `GATEKEEPER_KAFKA_SERVERS` |
| `analytics-service` | `JWT_SECRET` | `SETU_MONGO_URI`, `GATEKEEPER_ACCESS_TOPIC`, `GATEKEEPER_ANALYTICS_GROUP`, `APP_CORS_ALLOWED_ORIGINS`, `GATEKEEPER_KAFKA_SERVERS` |
| `smart-gateway-service` | `GATEKEEPER_GATEWAY_PASSWORD` | `GATEKEEPER_MANAGEMENT_URL`, `GATEKEEPER_GATEWAY_USERNAME`, `SPRING_DATA_REDIS_URL`, `APP_CORS_ALLOWED_ORIGINS`, `GATEKEEPER_KAFKA_SERVERS` |
| `frontend` | — | `VITE_MANAGEMENT_API_URL`, `VITE_ANALYTICS_API_URL`, `VITE_GATEWAY_URL` |

---

## Local Benchmarks

Measured locally on Windows (Java 21, Docker Redis 8 + Kafka 4.4, local PostgreSQL 18, Node.js `fetch` load harness with a 50-request warmup against an in-process mock upstream on `127.0.0.1:9000`):

| Benchmark | Result | What It Proves |
|---|---|---|
| **Throughput (`n=500`, `c=20`)** | `145.2 req/s` through Setu vs `484.7 req/s` direct (`500/500` HTTP `200`) | Full proxy pipeline (routing, Redis Lua rate limit, header rules, async Kafka emit) under load |
| **Proxy Latency (`n=500`, `c=20`)** | `p50: 114.0 ms` (vs `36.9 ms` direct, `+77.2 ms` overhead) · `p95: 283.9 ms` | Local Windows → Docker WSL2 loopback adds Redis hop overhead; much lower on same-VPC Linux |
| **Rate-Limit Concurrency** | `10` × `200`, `40` × `429` (50 simultaneous GETs, `limit=10/min`, `137.6 ms` total) | Atomic Redis Lua script (`INCR` + `EXPIRE` + `TTL`) — **0 race-condition leaks** |
| **`POST` Idempotency Concurrency** | `1` × `201`, `19` × `409` (20 simultaneous identical `POST`s, `1` unique upstream write) | Atomic Redis `SET NX EX` lock prevents double execution |
| **Idempotency Replay Speedup** | `136.6 ms` → **`21.2 ms`** avg (`n=5`, **`84.5%` faster**, `5/5` `X-Idempotency-Replayed: true`) | Cached Redis replay bypasses a `100 ms` upstream call; payload mismatch returns `422` |
| **Kafka Hot-Reload Latency** | **`70–76 ms`** end-to-end (`72 ms` avg across 3 routes; `2–17 ms` Kafka broker delivery) | Zero-restart `AFTER_COMMIT` config sync → HTTP refetch → `AtomicReference` swap |

---

## Testing

Unit tests run without external Postgres/Mongo/Redis/Kafka (using Mockito and an embedded JDK `HttpServer`):

```powershell
cd smart-gateway-service; .\mvnw.cmd test "-Dtest=RouteRegistryTest,IdempotencyServiceTest,GatewayServiceTest"
cd ..\analytics-service; .\mvnw.cmd test "-Dtest=GatewayAccessEventConsumerTest,AnalyticsTenantContextTest,AnalyticsQueryServiceTest"
cd ..\api-management-service; .\mvnw.cmd test "-Dtest=OrganizationServiceTest,GatewayConfigurationKafkaPublisherTest"
cd ..\frontend; npm run build
```

---

## API Overview

- **Auth:** `POST /api/auth/login` (`:8081`)
- **Platform (`PLATFORM_ADMIN`):** `/api/platform/organizations/**` (`:8081`), `/api/platform/analytics/{summary,routes,events}` (`:8082`)
- **Tenant (`TENANT_ADMIN`):** `/api/tenant/{routes,route-versions,audit-records,organization}/**` (`:8081`), `/api/tenant/analytics/{summary,routes,events}` (`:8082`)
- **Gateway (Internal `GATEWAY_SERVICE`):** `GET /api/gateway/routes` (`:8081`)
- **Proxy Data Plane:** `/**` (`:8080`)
- **Health:** `GET /health` on `:8080`, `:8081`, and `:8082`
