package com.setu.smart_gateway_service.service;

import com.setu.smart_gateway_service.dto.responseDto.GatewayRoute;
import com.setu.smart_gateway_service.exception.GatewayPolicyException;
import com.setu.smart_gateway_service.model.IdempotencyResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class IdempotencyServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    private ObjectMapper objectMapper;
    private IdempotencyService service;
    private GatewayRoute route;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        service = new IdempotencyService(redisTemplate, objectMapper, 60, 86400);
        route = new GatewayRoute();
        route.setOrganizationId(7L);
        route.setRouteId("payments");
    }

    @Test
    void skipsWhenKeyMissingOrBlank() {
        assertFalse(service.begin(route, null, new byte[0]).isActive());
        assertFalse(service.begin(route, "   ", new byte[0]).isActive());
        verifyNoInteractions(redisTemplate);
    }

    @Test
    void acquiresLockOnFirstRequest() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(true);

        IdempotencyResult result = service.begin(route, "key-1", "{\"amount\":100}".getBytes(StandardCharsets.UTF_8));

        assertTrue(result.isActive());
        assertFalse(result.isReplayed());
        assertTrue(result.getRedisKey().startsWith("gateway:idempotency:7:payments:"));
    }

    @Test
    void replaysCompletedResponseForDuplicatePayload() throws Exception {
        byte[] body = "{\"amount\":100}".getBytes(StandardCharsets.UTF_8);
        String hash = sha256(body);
        String storedBody = Base64.getEncoder().encodeToString("{\"id\":\"pay_1\"}".getBytes(StandardCharsets.UTF_8));
        String storedJson = objectMapper.writeValueAsString(
                new IdempotencyService.IdempotencyRecord("COMPLETED", hash, 201, "application/json", storedBody));

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);
        when(valueOperations.get(anyString())).thenReturn(storedJson);

        IdempotencyResult result = service.begin(route, "key-1", body);

        assertTrue(result.isReplayed());
        assertEquals(201, result.getStatus());
        assertEquals("application/json", result.getContentType());
        assertEquals("{\"id\":\"pay_1\"}", new String(result.getBody(), StandardCharsets.UTF_8));
    }

    @Test
    void throwsConflictWhenRequestAlreadyInProgress() throws Exception {
        byte[] body = "{\"amount\":100}".getBytes(StandardCharsets.UTF_8);
        String storedJson = objectMapper.writeValueAsString(
                new IdempotencyService.IdempotencyRecord("IN_PROGRESS", sha256(body), 0, null, null));

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);
        when(valueOperations.get(anyString())).thenReturn(storedJson);

        GatewayPolicyException ex = assertThrows(GatewayPolicyException.class,
                () -> service.begin(route, "key-1", body));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("IDEMPOTENCY_CONFLICT", ex.getOutcome());
    }

    @Test
    void throwsUnprocessableWhenSameKeyReusedWithDifferentPayload() throws Exception {
        String storedJson = objectMapper.writeValueAsString(
                new IdempotencyService.IdempotencyRecord("COMPLETED", sha256("{\"amount\":100}".getBytes(StandardCharsets.UTF_8)), 200, "application/json", null));

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);
        when(valueOperations.get(anyString())).thenReturn(storedJson);

        GatewayPolicyException ex = assertThrows(GatewayPolicyException.class,
                () -> service.begin(route, "key-1", "{\"amount\":999}".getBytes(StandardCharsets.UTF_8)));

        assertEquals(422, ex.getStatus().value());
        assertEquals("IDEMPOTENCY_PAYLOAD_MISMATCH", ex.getOutcome());
    }

    @Test
    void failsClosedWhenRedisThrows() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class)))
                .thenThrow(new RuntimeException("redis down"));

        GatewayPolicyException ex = assertThrows(GatewayPolicyException.class,
                () -> service.begin(route, "key-1", new byte[0]));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
        assertEquals("POLICY_UNAVAILABLE", ex.getOutcome());
    }

    @Test
    void completeStoresAndReleaseDeletesActiveKey() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        IdempotencyResult acquired = IdempotencyResult.acquired("redis:key", "hash");

        service.complete(acquired, 200, "application/json", "ok".getBytes(StandardCharsets.UTF_8));
        verify(valueOperations).set(eq("redis:key"), contains("\"state\":\"COMPLETED\""), eq(Duration.ofSeconds(86400)));

        service.release(acquired);
        verify(redisTemplate).delete("redis:key");
    }

    private String sha256(byte[] input) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input));
    }
}
