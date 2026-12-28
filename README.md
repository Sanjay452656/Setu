# Setu

Multi-tenant API gateway platform built with **Java 21**, **Spring Boot 4.2.1**, **PostgreSQL**, **MongoDB**, **Redis**, and **Kafka**.

## Architecture

| Service | Port | Responsibility | Backing Stores |
|---|---|---|---|
| `api-management-service` | `8081` | Control plane: JWT auth, organizations, tenant admins, route CRUD, versioning, audit log, config-change events | PostgreSQL (`setu_management`), Kafka |
| `smart-gateway-service` | `8080` | Data plane: dynamic route matching, rate limiting, `POST` idempotency, header rules, upstream forwarding, access-event publishing | Redis, Kafka |
| `analytics-service` | `8082` | Telemetry: idempotent access-event ingestion and tenant/platform usage analytics | MongoDB (`setu_analytics`), Kafka |

### Event Topics
- `gateway-configuration-events` — control-plane updates (`api-management-service` → `smart-gateway-service`).
- `gateway-access-events` — per-request telemetry (`smart-gateway-service` → `analytics-service`).

## Prerequisites
- Java 21
- Docker (for Redis and Kafka)
- Local PostgreSQL (`localhost:5432`, database `setu_management`) and MongoDB (`localhost:27017`) — *or* use the optional `full` Compose profile below.

## Environment Variables

### `api-management-service` (required marked `*`)
| Variable | Default | Notes |
|---|---|---|
| `SETU_DB_URL` | `jdbc:postgresql://localhost:5432/setu_management` | PostgreSQL JDBC URL |
| `SETU_DB_USERNAME` | `postgres` | PostgreSQL username |
| `SETU_DB_PASSWORD` `*` | — | PostgreSQL password |
| `JWT_SECRET` `*` | — | Base64/UTF-8 HS256 secret (32+ bytes); must match `analytics-service` |
| `JWT_EXPIRATION_SECONDS` | `3600` | Token TTL |
| `FLYWAY_LOG_LEVEL` | `INFO` | Flyway logging level |
| `GATEKEEPER_CONFIGURATION_TOPIC` | `gateway-configuration-events` | Kafka config topic |
| `GATEKEEPER_KAFKA_SERVERS` | `localhost:9092` | Kafka bootstrap servers |

### `smart-gateway-service`
| Variable | Default | Notes |
|---|---|---|
| `GATEKEEPER_MANAGEMENT_URL` | `http://localhost:8081` | Control-plane base URL |
| `GATEKEEPER_GATEWAY_USERNAME` | `gateway-service` | Seeded `GATEWAY_SERVICE` account |
| `GATEKEEPER_GATEWAY_PASSWORD` | `gateway123` | Override outside local dev |
| `GATEKEEPER_CONFIGURATION_TOPIC` | `gateway-configuration-events` | Kafka config topic |
| `GATEKEEPER_CONFIGURATION_GROUP` | `smart-gateway-configuration` | Consumer group |
| `GATEKEEPER_ACCESS_TOPIC` | `gateway-access-events` | Kafka access-event topic |
| `GATEKEEPER_KAFKA_SERVERS` | `localhost:9092` | Kafka bootstrap servers |
| `gateway.idempotency.in-progress-ttl-seconds` | `60` | Redis lock TTL for in-flight `POST` |
| `gateway.idempotency.completed-ttl-seconds` | `86400` | Redis replay cache TTL |

### `analytics-service` (required marked `*`)
| Variable | Default | Notes |
|---|---|---|
| `SETU_MONGO_URI` | `mongodb://localhost:27017/setu_analytics` | MongoDB connection URI (`spring.mongodb.uri`) |
| `JWT_SECRET` `*` | — | Must match `api-management-service` |
| `GATEKEEPER_ACCESS_TOPIC` | `gateway-access-events` | Kafka access-event topic |
| `GATEKEEPER_ANALYTICS_GROUP` | `analytics-service-events` | Consumer group |
| `GATEKEEPER_KAFKA_SERVERS` | `localhost:9092` | Kafka bootstrap servers |

## Local Startup Order

1. **Start Redis & Kafka** (keeps your local Postgres & MongoDB untouched):
   ```powershell
   docker compose up -d
   ```
   *(If you don't have Postgres/MongoDB installed locally, run `docker compose --profile full up -d` instead.)*

2. **Set required environment variables** (PowerShell):
   ```powershell
   $env:SETU_DB_PASSWORD = "your-postgres-password"
   $env:JWT_SECRET = "your-32-plus-byte-shared-hs256-secret"
   ```

3. **Run services in order** (separate terminals):
   ```powershell
   cd api-management-service; .\mvnw.cmd spring-boot:run
   ```
   ```powershell
   cd analytics-service; .\mvnw.cmd spring-boot:run
   ```
   ```powershell
   cd smart-gateway-service; .\mvnw.cmd spring-boot:run
   ```
   *(Start `api-management-service` before `smart-gateway-service` so the gateway can fetch active routes on boot.)*

## Health Endpoints
- `GET http://localhost:8081/health` (`api-management-service`)
- `GET http://localhost:8080/health` (`smart-gateway-service`)
- `GET http://localhost:8082/health` (`analytics-service`)

## Seeded Accounts (via Flyway `V3`)
- `platform-admin` (`PLATFORM_ADMIN`)
- `gateway-service` (`GATEWAY_SERVICE`)

## Build & Verify
```powershell
cd api-management-service; .\mvnw.cmd test-compile
cd ..\smart-gateway-service; .\mvnw.cmd test-compile
cd ..\analytics-service; .\mvnw.cmd test-compile
```
