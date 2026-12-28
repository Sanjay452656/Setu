package com.setu.smart_gateway_service.service;

import com.setu.smart_gateway_service.dto.responseDto.GatewayRoute;
import com.setu.smart_gateway_service.exception.GatewayPolicyException;
import com.setu.smart_gateway_service.model.IdempotencyResult;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class IdempotencyService {

    private static final String STATE_IN_PROGRESS = "IN_PROGRESS";
    private static final String STATE_COMPLETED = "COMPLETED";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final Duration inProgressTtl;
    private final Duration completedTtl;

    public IdempotencyService(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Value("${gateway.idempotency.in-progress-ttl-seconds:60}") long inProgressTtlSeconds,
            @Value("${gateway.idempotency.completed-ttl-seconds:86400}") long completedTtlSeconds) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.inProgressTtl = Duration.ofSeconds(inProgressTtlSeconds);
        this.completedTtl = Duration.ofSeconds(completedTtlSeconds);
    }

    public IdempotencyResult begin(GatewayRoute route, String idempotencyKey, byte[] requestBody) {
        if (idempotencyKey == null || idempotencyKey.trim().isEmpty()) {
            return IdempotencyResult.skipped();
        }

        String normalizedKey = idempotencyKey.trim();
        String requestHash = sha256(requestBody == null ? new byte[0] : requestBody);
        String redisKey = buildRedisKey(route, normalizedKey);

        try {
            IdempotencyRecord inProgress = new IdempotencyRecord(
                    STATE_IN_PROGRESS, requestHash, 0, null, null);

            Boolean acquired = redisTemplate.opsForValue()
                    .setIfAbsent(redisKey, objectMapper.writeValueAsString(inProgress), inProgressTtl);

            if (Boolean.TRUE.equals(acquired)) {
                return IdempotencyResult.acquired(redisKey, requestHash);
            }

            String existingJson = redisTemplate.opsForValue().get(redisKey);
            if (existingJson == null) {
                // Edge case: key expired between setIfAbsent and get
                throw new GatewayPolicyException(HttpStatus.CONFLICT,
                        "Idempotency state changed concurrently; please retry",
                        "IDEMPOTENCY_CONFLICT");
            }

            IdempotencyRecord existing = objectMapper.readValue(existingJson, IdempotencyRecord.class);

            if (!requestHash.equals(existing.getRequestHash())) {
                throw new GatewayPolicyException(HttpStatus.valueOf(422),
                        "Idempotency-Key was already used with a different request payload",
                        "IDEMPOTENCY_PAYLOAD_MISMATCH");
            }

            if (STATE_IN_PROGRESS.equals(existing.getState())) {
                throw new GatewayPolicyException(HttpStatus.CONFLICT,
                        "A request with this Idempotency-Key is already in progress",
                        "IDEMPOTENCY_CONFLICT");
            }

            byte[] cachedBody = existing.getBodyBase64() == null
                    ? new byte[0]
                    : Base64.getDecoder().decode(existing.getBodyBase64());

            return IdempotencyResult.replay(
                    redisKey, existing.getStatus(), existing.getContentType(), cachedBody);
        } catch (GatewayPolicyException exception) {
            throw exception;
        } catch (Exception exception) {
            throw unavailable();
        }
    }

    public void complete(IdempotencyResult result, int status, String contentType, byte[] body) {
        if (!result.isActive() || result.isReplayed()) {
            return;
        }

        try {
            String bodyBase64 = body == null ? null : Base64.getEncoder().encodeToString(body);
            IdempotencyRecord completed = new IdempotencyRecord(
                    STATE_COMPLETED, result.getRequestHash(), status, contentType, bodyBase64);

            redisTemplate.opsForValue()
                    .set(result.getRedisKey(), objectMapper.writeValueAsString(completed), completedTtl);
        } catch (Exception exception) {
            // If storing the final response fails, release so we don't leave it stuck in IN_PROGRESS
            release(result);
        }
    }

    public void release(IdempotencyResult result) {
        if (!result.isActive() || result.isReplayed()) {
            return;
        }
        try {
            redisTemplate.delete(result.getRedisKey());
        } catch (Exception ignored) {
            // Key will expire automatically via inProgressTtl
        }
    }

    private String buildRedisKey(GatewayRoute route, String idempotencyKey) {
        return "gateway:idempotency:" + route.getOrganizationId() + ":"
                + route.getRouteId() + ":" + sha256(idempotencyKey.getBytes(StandardCharsets.UTF_8));
    }

    private String sha256(byte[] input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(input));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 algorithm not available", exception);
        }
    }

    private GatewayPolicyException unavailable() {
        return new GatewayPolicyException(HttpStatus.SERVICE_UNAVAILABLE,
                "Idempotency service is temporarily unavailable", "POLICY_UNAVAILABLE");
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class IdempotencyRecord {
        private String state;
        private String requestHash;
        private int status;
        private String contentType;
        private String bodyBase64;
    }
}