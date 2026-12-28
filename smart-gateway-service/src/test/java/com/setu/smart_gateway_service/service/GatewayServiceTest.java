package com.setu.smart_gateway_service.service;

import com.setu.smart_gateway_service.dto.responseDto.GatewayRoute;
import com.setu.smart_gateway_service.dto.responseDto.HeaderRule;
import com.setu.smart_gateway_service.event.GatewayAccessEvent;
import com.setu.smart_gateway_service.event.GatewayAccessEventPublisher;
import com.setu.smart_gateway_service.model.IdempotencyResult;
import com.setu.smart_gateway_service.model.RateLimitResult;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GatewayServiceTest {

    @Mock
    private RateLimitService rateLimitService;

    @Mock
    private IdempotencyService idempotencyService;

    @Mock
    private GatewayAccessEventPublisher accessEventPublisher;

    private RouteRegistry routeRegistry;
    private GatewayService gatewayService;
    private HttpServer upstream;
    private int upstreamPort;
    private final AtomicReference<String> receivedPath = new AtomicReference<>();
    private final AtomicReference<String> receivedInjectedHeader = new AtomicReference<>();
    private final AtomicReference<String> receivedRemovedHeader = new AtomicReference<>();

    @BeforeEach
    void setUp() throws IOException {
        routeRegistry = new RouteRegistry();
        gatewayService = new GatewayService(
                routeRegistry, new ObjectMapper(), rateLimitService, idempotencyService, accessEventPublisher);

        upstream = HttpServer.create(new InetSocketAddress(0), 0);
        upstreamPort = upstream.getAddress().getPort();
        upstream.createContext("/v1/orders", exchange -> {
            receivedPath.set(exchange.getRequestURI().toString());
            receivedInjectedHeader.set(exchange.getRequestHeaders().getFirst("X-Tenant-Tag"));
            receivedRemovedHeader.set(exchange.getRequestHeaders().getFirst("X-Secret-Client"));
            byte[] resp = "{\"ok\":true}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.getResponseHeaders().add("X-Upstream-Internal", "hide-me");
            exchange.sendResponseHeaders(200, resp.length);
            exchange.getResponseBody().write(resp);
            exchange.close();
        });
        upstream.start();
    }

    @AfterEach
    void tearDown() {
        upstream.stop(0);
    }

    @Test
    void returns404AndPublishesEventForUnmatchedRoute() {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/unknown/path");

        ResponseEntity<byte[]> resp = gatewayService.handle(req);

        assertEquals(HttpStatus.NOT_FOUND, resp.getStatusCode());
        assertNotNull(resp.getHeaders().getFirst("X-Correlation-ID"));

        GatewayAccessEvent event = capturedEvent();
        assertEquals("ROUTE_NOT_FOUND", event.getOutcome());
        assertEquals(404, event.getStatusCode());
        assertNull(event.getOrganizationId());
    }

    @Test
    void returns405WithAllowHeaderForDisallowedMethod() {
        routeRegistry.replaceAll(List.of(buildRoute(1000, false)));
        MockHttpServletRequest req = new MockHttpServletRequest("DELETE", "/acme/orders/1");

        ResponseEntity<byte[]> resp = gatewayService.handle(req);

        assertEquals(HttpStatus.METHOD_NOT_ALLOWED, resp.getStatusCode());
        assertNotNull(resp.getHeaders().getFirst("Allow"));
        assertEquals("METHOD_NOT_ALLOWED", capturedEvent().getOutcome());
    }

    @Test
    void returns429WhenRateLimitExceeded() {
        routeRegistry.replaceAll(List.of(buildRoute(1000, false)));
        when(rateLimitService.check(any(), anyString())).thenReturn(new RateLimitResult(false, 5, 0, 30));

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/acme/orders/1");
        ResponseEntity<byte[]> resp = gatewayService.handle(req);

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, resp.getStatusCode());
        assertEquals("30", resp.getHeaders().getFirst("Retry-After"));
        assertEquals("0", resp.getHeaders().getFirst("X-RateLimit-Remaining"));
        assertTrue(capturedEvent().isRateLimited());
    }

    @Test
    void proxiesRequestRewritesPathAndAppliesHeaderRules() {
        GatewayRoute route = buildRoute(2000, false);
        route.setHeaderRules(List.of(
                rule("REQUEST", "ADD", "X-Tenant-Tag", "acme"),
                rule("REQUEST", "REMOVE", "X-Secret-Client", null),
                rule("RESPONSE", "REMOVE", "X-Upstream-Internal", null),
                rule("RESPONSE", "ADD", "X-Gateway", "Setu")
        ));
        routeRegistry.replaceAll(List.of(route));
        when(rateLimitService.check(any(), anyString())).thenReturn(new RateLimitResult(true, 10, 9, 60));

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/acme/orders/42");
        req.setQueryString("expand=true");
        req.addHeader("X-Secret-Client", "do-not-forward");

        ResponseEntity<byte[]> resp = gatewayService.handle(req);

        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertEquals("/v1/orders/42?expand=true", receivedPath.get());
        assertEquals("acme", receivedInjectedHeader.get());
        assertNull(receivedRemovedHeader.get());
        assertNull(resp.getHeaders().getFirst("X-Upstream-Internal"));
        assertEquals("Setu", resp.getHeaders().getFirst("X-Gateway"));
        assertEquals("SUCCESS", capturedEvent().getOutcome());
    }

    @Test
    void replaysIdempotentPostWithoutCallingUpstream() {
        routeRegistry.replaceAll(List.of(buildRoute(2000, true)));
        when(rateLimitService.check(any(), anyString())).thenReturn(RateLimitResult.skipped());
        when(idempotencyService.begin(any(), eq("abc-123"), any()))
                .thenReturn(IdempotencyResult.replay("k", 201, "application/json", "{\"id\":\"o1\"}".getBytes(StandardCharsets.UTF_8)));

        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/acme/orders");
        req.addHeader("Idempotency-Key", "abc-123");
        req.setContent("{}".getBytes(StandardCharsets.UTF_8));

        ResponseEntity<byte[]> resp = gatewayService.handle(req);

        assertEquals(201, resp.getStatusCode().value());
        assertEquals("true", resp.getHeaders().getFirst("X-Idempotency-Replayed"));
        assertNull(receivedPath.get());
        assertTrue(capturedEvent().isIdempotencyReplayed());
        assertEquals("IDEMPOTENCY_REPLAYED", capturedEvent().getOutcome());
    }

    @Test
    void returns504AndReleasesIdempotencyOnUpstreamTimeout() {
        upstream.createContext("/v1/slow", exchange -> {
            try {
                Thread.sleep(500);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
            exchange.sendResponseHeaders(200, -1);
            exchange.close();
        });

        GatewayRoute route = buildRoute(100, true);
        route.setPathPattern("/acme/slow/**");
        route.setTargetPathPrefix("/v1/slow");
        routeRegistry.replaceAll(List.of(route));

        IdempotencyResult acquired = IdempotencyResult.acquired("redis:k", "hash");
        when(rateLimitService.check(any(), anyString())).thenReturn(RateLimitResult.skipped());
        when(idempotencyService.begin(any(), eq("slow-1"), any())).thenReturn(acquired);

        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/acme/slow");
        req.addHeader("Idempotency-Key", "slow-1");
        ResponseEntity<byte[]> resp = gatewayService.handle(req);

        assertEquals(HttpStatus.GATEWAY_TIMEOUT, resp.getStatusCode());
        verify(idempotencyService).release(acquired);
        assertEquals("TARGET_TIMEOUT", capturedEvent().getOutcome());
    }

    private GatewayAccessEvent capturedEvent() {
        ArgumentCaptor<GatewayAccessEvent> captor = ArgumentCaptor.forClass(GatewayAccessEvent.class);
        verify(accessEventPublisher).publish(captor.capture());
        return captor.getValue();
    }

    private GatewayRoute buildRoute(int timeoutMs, boolean idempotency) {
        GatewayRoute route = new GatewayRoute();
        route.setOrganizationId(1L);
        route.setRouteId("orders");
        route.setPathPattern("/acme/orders/**");
        route.setTargetBaseUrl("http://localhost:" + upstreamPort);
        route.setTargetPathPrefix("/v1/orders");
        route.setResponseTimeoutMs(timeoutMs);
        route.setIdempotencyEnabled(idempotency);
        route.setAllowedMethods(Set.of("GET", "POST"));
        return route;
    }

    private HeaderRule rule(String direction, String action, String name, String value) {
        HeaderRule rule = new HeaderRule();
        rule.setDirection(direction);
        rule.setAction(action);
        rule.setHeaderName(name);
        rule.setHeaderValue(value);
        return rule;
    }
}
