package com.setu.analytics_service.event;

import com.setu.analytics_service.document.AccessEventDocument;
import com.setu.analytics_service.repository.AccessEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DuplicateKeyException;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GatewayAccessEventConsumerTest {

    @Mock
    private AccessEventRepository repository;

    private ObjectMapper objectMapper;
    private GatewayAccessEventConsumer consumer;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        consumer = new GatewayAccessEventConsumer(repository, objectMapper);
    }

    @Test
    void persistsValidEvent() {
        GatewayAccessEvent event = new GatewayAccessEvent(
                "evt-1", 5L, "orders", "GET", "/acme/orders",
                200, "SUCCESS", false, false, 12L, "127.0.0.1", "corr-1", Instant.parse("2026-12-28T10:00:00Z"));

        consumer.consume(objectMapper.writeValueAsString(event));

        ArgumentCaptor<AccessEventDocument> captor = ArgumentCaptor.forClass(AccessEventDocument.class);
        verify(repository).save(captor.capture());
        AccessEventDocument saved = captor.getValue();
        assertEquals("evt-1", saved.getEventId());
        assertEquals(5L, saved.getOrganizationId());
        assertEquals("orders", saved.getRouteId());
        assertEquals(200, saved.getStatusCode());
    }

    @Test
    void ignoresDuplicateKeyExceptionForIdempotency() {
        when(repository.save(any())).thenThrow(new DuplicateKeyException("dup"));
        GatewayAccessEvent event = new GatewayAccessEvent(
                "evt-dup", 5L, "orders", "GET", "/acme/orders",
                200, "SUCCESS", false, false, 5L, "127.0.0.1", "corr-1", Instant.now());

        assertDoesNotThrow(() -> consumer.consume(objectMapper.writeValueAsString(event)));
    }

    @Test
    void skipsMalformedJsonAndMissingEventId() {
        consumer.consume("{not-valid-json");
        consumer.consume("{\"organizationId\":1,\"routeId\":\"orders\"}");
        verifyNoInteractions(repository);
    }
}
