package com.setu.analytics_service.dto.responseDto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class AnalyticsSummaryResponse {
    private long totalRequests;
    private long successCount;
    private long errorCount;
    private long rateLimitedCount;
    private long idempotencyReplayedCount;
    private double averageDurationMs;
    private long maxDurationMs;
}