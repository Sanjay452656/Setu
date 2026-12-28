package com.setu.smart_gateway_service.service;

import com.setu.smart_gateway_service.dto.responseDto.GatewayErrorResponse;
import com.setu.smart_gateway_service.dto.responseDto.GatewayRoute;
import com.setu.smart_gateway_service.dto.responseDto.HeaderRule;
import com.setu.smart_gateway_service.model.CompiledRoute;
import com.setu.smart_gateway_service.model.IdempotencyResult;
import com.setu.smart_gateway_service.model.RateLimitResult;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;
import com.setu.smart_gateway_service.event.GatewayAccessEvent;
import com.setu.smart_gateway_service.event.GatewayAccessEventPublisher;
import com.setu.smart_gateway_service.exception.GatewayPolicyException;
import java.time.Instant;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class GatewayService {

    private static final Logger log = LoggerFactory.getLogger(GatewayService.class);

    // Hop-by-hop + JDK HttpClient restricted headers that must not be forwarded
    private static final Set<String> EXCLUDED_REQUEST_HEADERS = Set.of(
            "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
            "te", "trailer", "transfer-encoding", "upgrade",
            "host", "content-length", "expect", "http2-settings");

    private static final Set<String> EXCLUDED_RESPONSE_HEADERS = Set.of(
            "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
            "te", "trailer", "transfer-encoding", "upgrade", "content-length");

    private final RouteRegistry routeRegistry;
    private final ObjectMapper objectMapper;
    private final RateLimitService rateLimitService;
    private final IdempotencyService idempotencyService;
    private final HttpClient httpClient;
    private final GatewayAccessEventPublisher accessEventPublisher;

    public GatewayService(RouteRegistry routeRegistry,
            ObjectMapper objectMapper,
            RateLimitService rateLimitService,
            IdempotencyService idempotencyService,
            GatewayAccessEventPublisher accessEventPublisher) {
        this.routeRegistry = routeRegistry;
        this.objectMapper = objectMapper;
        this.rateLimitService = rateLimitService;
        this.idempotencyService = idempotencyService;
        this.accessEventPublisher = accessEventPublisher;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
    }

    public ResponseEntity<byte[]> handle(HttpServletRequest request) {
        long startedAt = System.nanoTime();

        String outcome = "TARGET_ERROR";
        int statusCode = HttpStatus.INTERNAL_SERVER_ERROR.value();
        boolean rateLimited = false;
        boolean idempotencyReplayed = false;
        HttpHeaders policyHeaders = new HttpHeaders();

        String correlationId = correlationId(request);
        String clientIp = extractClientIp(request);

        CompiledRoute compiledRoute = null;
        GatewayRoute route = null;

        try {
            Optional<CompiledRoute> matchedRoute = routeRegistry.find(request.getRequestURI());

            if (matchedRoute.isEmpty()) {
                outcome = "ROUTE_NOT_FOUND";
                statusCode = HttpStatus.NOT_FOUND.value();
                return error(HttpStatus.NOT_FOUND, "No active route matches this request",
                        correlationId, null);
            }

            compiledRoute = matchedRoute.get();
            route = compiledRoute.getGatewayRoute();

            if (!route.getAllowedMethods().contains(request.getMethod())) {
                outcome = "METHOD_NOT_ALLOWED";
                statusCode = HttpStatus.METHOD_NOT_ALLOWED.value();

                HttpHeaders headers = new HttpHeaders();
                headers.set(HttpHeaders.ALLOW, String.join(", ", route.getAllowedMethods()));

                return error(HttpStatus.METHOD_NOT_ALLOWED,
                        "HTTP method is not allowed for this route", correlationId, headers);
            }

            // Rate limiting check
            RateLimitResult rateLimit = rateLimitService.check(route, clientIp);
            policyHeaders = rateLimitHeaders(rateLimit);

            if (!rateLimit.isAllowed()) {
                rateLimited = true;
                outcome = "RATE_LIMITED";
                statusCode = HttpStatus.TOO_MANY_REQUESTS.value();
                policyHeaders.set(HttpHeaders.RETRY_AFTER,
                        String.valueOf(rateLimit.getRetryAfterSeconds()));

                return error(HttpStatus.TOO_MANY_REQUESTS, "Rate limit exceeded",
                        correlationId, policyHeaders);
            }

            byte[] requestBody = readRequestBody(request);

            // Idempotency check (POST routes with idempotencyEnabled)
            IdempotencyResult idempotency = IdempotencyResult.skipped();
            if (route.isIdempotencyEnabled() && "POST".equals(request.getMethod())) {
                String idempotencyKey = request.getHeader("Idempotency-Key");
                idempotency = idempotencyService.begin(route, idempotencyKey, requestBody);

                if (idempotency.isReplayed()) {
                    idempotencyReplayed = true;
                    outcome = "IDEMPOTENCY_REPLAYED";
                    statusCode = idempotency.getStatus();

                    policyHeaders.set("X-Correlation-ID", correlationId);
                    policyHeaders.set("X-Idempotency-Replayed", "true");
                    if (idempotency.getContentType() != null && !idempotency.getContentType().isBlank()) {
                        policyHeaders.set(HttpHeaders.CONTENT_TYPE, idempotency.getContentType());
                    }

                    return ResponseEntity.status(idempotency.getStatus())
                            .headers(policyHeaders)
                            .body(idempotency.getBody());
                }
            }

            // Forward request to upstream target
            boolean completed = false;
            try {
                URI targetUri = buildTargetUri(compiledRoute, request);
                HttpRequest upstreamRequest = buildUpstreamRequest(
                        request, route, targetUri, requestBody, correlationId, clientIp);

                HttpResponse<byte[]> upstreamResponse = httpClient.send(
                        upstreamRequest, HttpResponse.BodyHandlers.ofByteArray());

                statusCode = upstreamResponse.statusCode();
                outcome = statusCode < 400 ? "SUCCESS" : "TARGET_HTTP_ERROR";

                HttpHeaders responseHeaders = buildResponseHeaders(
                        upstreamResponse, route, policyHeaders, correlationId);

                byte[] responseBody = upstreamResponse.body() == null
                        ? new byte[0] : upstreamResponse.body();

                if (statusCode < 500) {
                    String contentType = responseHeaders.getFirst(HttpHeaders.CONTENT_TYPE);
                    idempotencyService.complete(idempotency, statusCode, contentType, responseBody);
                    completed = true;
                }

                return ResponseEntity.status(statusCode)
                        .headers(responseHeaders)
                        .body(responseBody);

            } catch (HttpTimeoutException exception) {
                outcome = "TARGET_TIMEOUT";
                statusCode = HttpStatus.GATEWAY_TIMEOUT.value();
                return error(HttpStatus.GATEWAY_TIMEOUT, "Upstream service timed out",
                        correlationId, policyHeaders);
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                outcome = "TARGET_INTERRUPTED";
                statusCode = HttpStatus.BAD_GATEWAY.value();
                return error(HttpStatus.BAD_GATEWAY, "Gateway request was interrupted",
                        correlationId, policyHeaders);
            } catch (IOException exception) {
                outcome = "TARGET_UNAVAILABLE";
                statusCode = HttpStatus.BAD_GATEWAY.value();
                log.warn("Upstream call failed for route={} correlationId={}: {}",
                        route.getRouteId(), correlationId, exception.getMessage());
                return error(HttpStatus.BAD_GATEWAY, "Upstream service is unavailable",
                        correlationId, policyHeaders);
            } finally {
                if (!completed) {
                    idempotencyService.release(idempotency);
                }
            }
        } catch (GatewayPolicyException exception) {
            outcome = exception.getOutcome();
            statusCode = exception.getStatus().value();
            return error(exception.getStatus(), exception.getMessage(),
                    correlationId, policyHeaders);
        } finally {
            long durationMs = (System.nanoTime() - startedAt) / 1_000_000;

            accessEventPublisher.publish(new GatewayAccessEvent(
                    UUID.randomUUID().toString(),
                    route == null ? null : route.getOrganizationId(),
                    route == null ? null : route.getRouteId(),
                    request.getMethod(),
                    request.getRequestURI(),
                    statusCode,
                    outcome,
                    rateLimited,
                    idempotencyReplayed,
                    durationMs,
                    clientIp,
                    correlationId,
                    Instant.now()
            ));

            log.debug("gateway request route={} method={} path={} status={} outcome={} rateLimited={} replayed={} durationMs={} correlationId={}",
                    route == null ? "none" : route.getRouteId(),
                    request.getMethod(),
                    request.getRequestURI(),
                    statusCode,
                    outcome,
                    rateLimited,
                    idempotencyReplayed,
                    durationMs,
                    correlationId);
        }
    }

    private URI buildTargetUri(CompiledRoute compiledRoute, HttpServletRequest request) {
        GatewayRoute route = compiledRoute.getGatewayRoute();
        String baseUrl = trimTrailingSlash(route.getTargetBaseUrl());
        String targetPrefix = trimTrailingSlash(route.getTargetPathPrefix());
        String sourcePrefix = trimTrailingSlash(compiledRoute.getSourcePathPrefix());

        String requestPath = request.getRequestURI();
        String remainder = requestPath.startsWith(sourcePrefix)
                ? requestPath.substring(sourcePrefix.length())
                : requestPath;

        if (!remainder.isEmpty() && !remainder.startsWith("/")) {
            remainder = "/" + remainder;
        }

        String fullUrl = baseUrl + targetPrefix + remainder;
        if (fullUrl.isEmpty() || fullUrl.equals(baseUrl)) {
            fullUrl = baseUrl + "/";
        }

        String query = request.getQueryString();
        if (query != null && !query.isEmpty()) {
            fullUrl = fullUrl + "?" + query;
        }

        return URI.create(fullUrl);
    }

    private HttpRequest buildUpstreamRequest(HttpServletRequest request,
            GatewayRoute route,
            URI targetUri,
            byte[] body,
            String correlationId,
            String clientIp) {
        Map<String, List<String>> headers = new LinkedHashMap<>();

        Enumeration<String> headerNames = request.getHeaderNames();
        while (headerNames != null && headerNames.hasMoreElements()) {
            String name = headerNames.nextElement();
            if (EXCLUDED_REQUEST_HEADERS.contains(name.toLowerCase(Locale.ENGLISH))) {
                continue;
            }
            headers.put(name, Collections.list(request.getHeaders(name)));
        }

        applyRequestHeaderRules(route, headers);

        // Always set tracing/forwarding metadata
        headers.put("X-Correlation-ID", List.of(correlationId));
        headers.put("X-Forwarded-For", List.of(clientIp));
        headers.put("X-Forwarded-Proto", List.of(request.getScheme()));
        String host = request.getHeader("Host");
        if (host != null && !host.isBlank()) {
            headers.put("X-Forwarded-Host", List.of(host));
        }

        HttpRequest.BodyPublisher publisher = (body == null || body.length == 0)
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofByteArray(body);

        long timeoutMs = route.getResponseTimeoutMs() == null || route.getResponseTimeoutMs() <= 0
                ? 5000L
                : route.getResponseTimeoutMs();

        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(targetUri)
                .timeout(Duration.ofMillis(timeoutMs))
                .method(request.getMethod(), publisher);

        for (Map.Entry<String, List<String>> entry : headers.entrySet()) {
            String name = entry.getKey();
            if (EXCLUDED_REQUEST_HEADERS.contains(name.toLowerCase(Locale.ENGLISH))) {
                continue;
            }
            for (String value : entry.getValue()) {
                builder.header(name, value);
            }
        }

        return builder.build();
    }

    private void applyRequestHeaderRules(GatewayRoute route, Map<String, List<String>> headers) {
        if (route.getHeaderRules() == null) {
            return;
        }
        for (HeaderRule rule : route.getHeaderRules()) {
            if (!"REQUEST".equalsIgnoreCase(rule.getDirection())) {
                continue;
            }
            String targetName = rule.getHeaderName();
            if ("REMOVE".equalsIgnoreCase(rule.getAction())) {
                headers.keySet().removeIf(existing -> existing.equalsIgnoreCase(targetName));
            } else if ("ADD".equalsIgnoreCase(rule.getAction()) && rule.getHeaderValue() != null) {
                headers.keySet().removeIf(existing -> existing.equalsIgnoreCase(targetName));
                headers.put(targetName, List.of(rule.getHeaderValue()));
            }
        }
    }

    private HttpHeaders buildResponseHeaders(HttpResponse<byte[]> upstreamResponse,
            GatewayRoute route,
            HttpHeaders policyHeaders,
            String correlationId) {
        HttpHeaders responseHeaders = new HttpHeaders();

        upstreamResponse.headers().map().forEach((name, values) -> {
            String lower = name.toLowerCase(Locale.ENGLISH);
            // Skip HTTP/2 pseudo-headers (like :status) and hop-by-hop headers
            if (name.startsWith(":") || EXCLUDED_RESPONSE_HEADERS.contains(lower)) {
                return;
            }
            responseHeaders.put(name, values);
        });

        applyResponseHeaderRules(route, responseHeaders);

        policyHeaders.forEach(responseHeaders::put);
        responseHeaders.set("X-Correlation-ID", correlationId);
        return responseHeaders;
    }

    private void applyResponseHeaderRules(GatewayRoute route, HttpHeaders headers) {
        if (route.getHeaderRules() == null) {
            return;
        }
        for (HeaderRule rule : route.getHeaderRules()) {
            if (!"RESPONSE".equalsIgnoreCase(rule.getDirection())) {
                continue;
            }
            if ("REMOVE".equalsIgnoreCase(rule.getAction())) {
                headers.remove(rule.getHeaderName());
            } else if ("ADD".equalsIgnoreCase(rule.getAction()) && rule.getHeaderValue() != null) {
                headers.set(rule.getHeaderName(), rule.getHeaderValue());
            }
        }
    }

    private byte[] readRequestBody(HttpServletRequest request) {
        try {
            return request.getInputStream().readAllBytes();
        } catch (IOException exception) {
            throw new IllegalStateException("Failed to read incoming request body", exception);
        }
    }

    private String correlationId(HttpServletRequest request) {
        String correlationId = request.getHeader("X-Correlation-ID");
        if (correlationId == null || correlationId.trim().isEmpty()) {
            return UUID.randomUUID().toString();
        }
        return correlationId.trim();
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return forwardedFor.split(",")[0].trim();
        }
        String remoteAddr = request.getRemoteAddr();
        return (remoteAddr == null || remoteAddr.isBlank()) ? "unknown" : remoteAddr;
    }

    private String trimTrailingSlash(String value) {
        if (value == null) {
            return "";
        }
        String result = value;
        while (result.endsWith("/")) {
            result = result.substring(0, result.length() - 1);
        }
        return result;
    }

    private HttpHeaders rateLimitHeaders(RateLimitResult result) {
        HttpHeaders headers = new HttpHeaders();
        if (result.getLimit() > 0) {
            headers.set("X-RateLimit-Limit", String.valueOf(result.getLimit()));
            headers.set("X-RateLimit-Remaining", String.valueOf(result.getRemaining()));
        }
        return headers;
    }

    private ResponseEntity<byte[]> error(HttpStatus status,
            String message,
            String correlationId,
            HttpHeaders additionalHeaders) {
        GatewayErrorResponse response = new GatewayErrorResponse(
                status.value(), message, correlationId, LocalDateTime.now());

        HttpHeaders headers = additionalHeaders == null ? new HttpHeaders() : additionalHeaders;
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Correlation-ID", correlationId);

        return ResponseEntity.status(status)
                .headers(headers)
                .body(objectMapper.writeValueAsString(response).getBytes(StandardCharsets.UTF_8));
    }
}