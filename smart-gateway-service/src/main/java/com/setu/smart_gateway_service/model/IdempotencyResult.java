package com.setu.smart_gateway_service.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class IdempotencyResult {

    private final boolean active;
    private final boolean replayed;
    private final String redisKey;
    private final String requestHash;
    private final int status;
    private final String contentType;
    private final byte[] body;

    public static IdempotencyResult skipped(){
        return new IdempotencyResult(false, false, null, null, 0, null, null);
    }

    public static IdempotencyResult acquired(String redisKey, String requestHash) {
        return new IdempotencyResult(true, false, redisKey, requestHash, 0, null, null);
    }

    public static IdempotencyResult replay(String redisKey, int status, String contentType, byte[] body) {
        return new IdempotencyResult(true, true, redisKey, null, status, contentType, body);
    }

}
