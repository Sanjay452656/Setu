package com.setu.analytics_service.dto.responseDto;

import com.setu.analytics_service.document.AccessEventDocument;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.Instant;

@Getter
@AllArgsConstructor
public class AccessEventResponse {
    private String eventId;
    private Long organizationId;
    private String routeId;
    private String method;
    private String path;
    private int statusCode;
    private String outcome;
    private boolean rateLimited;
    private boolean idempotencyReplayed;
    private long durationMs;
    private String clientIp;
    private String correlationId;
    private Instant occurredAt;

    public static AccessEventResponse from(AccessEventDocument doc) {
        return new AccessEventResponse(
                doc.getEventId(), doc.getOrganizationId(), doc.getRouteId(),
                doc.getMethod(), doc.getPath(), doc.getStatusCode(), doc.getOutcome(),
                doc.isRateLimited(), doc.isIdempotencyReplayed(), doc.getDurationMs(),
                doc.getClientIp(), doc.getCorrelationId(), doc.getOccurredAt());
    }
}