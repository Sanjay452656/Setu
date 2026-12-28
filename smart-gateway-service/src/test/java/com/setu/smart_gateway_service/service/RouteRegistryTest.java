package com.setu.smart_gateway_service.service;

import com.setu.smart_gateway_service.dto.responseDto.GatewayRoute;
import com.setu.smart_gateway_service.model.CompiledRoute;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class RouteRegistryTest {

    @Test
    void matchesMostSpecificPatternAndComputesSourcePrefix() {
        RouteRegistry registry = new RouteRegistry();
        GatewayRoute wildcard = route("orders-all", "/acme/orders/**");
        GatewayRoute specific = route("orders-health", "/acme/orders/health");
        registry.replaceAll(List.of(wildcard, specific));

        Optional<CompiledRoute> healthMatch = registry.find("/acme/orders/health");
        assertTrue(healthMatch.isPresent());
        assertEquals("orders-health", healthMatch.get().getGatewayRoute().getRouteId());
        assertEquals("/acme/orders/health", healthMatch.get().getSourcePathPrefix());

        Optional<CompiledRoute> itemMatch = registry.find("/acme/orders/42");
        assertTrue(itemMatch.isPresent());
        assertEquals("orders-all", itemMatch.get().getGatewayRoute().getRouteId());
        assertEquals("/acme/orders", itemMatch.get().getSourcePathPrefix());
    }

    @Test
    void replaceAllSwapsOutRemovedRoutesAndReturnsEmptyWhenUnmatched() {
        RouteRegistry registry = new RouteRegistry();
        registry.replaceAll(List.of(route("orders", "/acme/orders/**")));
        assertTrue(registry.find("/acme/orders/1").isPresent());

        registry.replaceAll(List.of(route("users", "/acme/users/**")));
        assertTrue(registry.find("/acme/orders/1").isEmpty());
        assertTrue(registry.find("/acme/users/1").isPresent());
    }

    private GatewayRoute route(String routeId, String pathPattern) {
        GatewayRoute route = new GatewayRoute();
        route.setOrganizationId(1L);
        route.setRouteId(routeId);
        route.setPathPattern(pathPattern);
        return route;
    }
}
