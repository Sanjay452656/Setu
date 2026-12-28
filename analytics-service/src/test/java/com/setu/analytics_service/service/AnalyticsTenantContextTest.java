package com.setu.analytics_service.service;

import com.setu.analytics_service.exception.ApiException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AnalyticsTenantContextTest {

    private final AnalyticsTenantContext tenantContext = new AnalyticsTenantContext();

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void extractsOrganizationIdFromLongOrIntegerClaim() {
        setJwt(Map.of("sub", "tenant1", "role", "TENANT_ADMIN", "organizationId", 42L));
        assertEquals(42L, tenantContext.getOrganizationId());

        setJwt(Map.of("sub", "tenant1", "role", "TENANT_ADMIN", "organizationId", 7));
        assertEquals(7L, tenantContext.getOrganizationId());
    }

    @Test
    void rejectsMissingAuthenticationOrClaim() {
        ApiException missingAuth = assertThrows(ApiException.class, tenantContext::getOrganizationId);
        assertEquals(HttpStatus.FORBIDDEN, missingAuth.getStatus());

        setJwt(Map.of("sub", "platform", "role", "PLATFORM_ADMIN"));
        ApiException missingClaim = assertThrows(ApiException.class, tenantContext::getOrganizationId);
        assertEquals(HttpStatus.FORBIDDEN, missingClaim.getStatus());
    }

    private void setJwt(Map<String, Object> claims) {
        Jwt jwt = new Jwt("token", Instant.now(), Instant.now().plusSeconds(3600),
                Map.of("alg", "HS256"), claims);
        SecurityContextHolder.getContext().setAuthentication(
                new JwtAuthenticationToken(jwt, List.of()));
    }
}
