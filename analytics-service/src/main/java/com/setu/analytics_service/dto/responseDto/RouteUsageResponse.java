package com.setu.analytics_service.dto.responseDto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class RouteUsageResponse {
    private String routeId;
    private long requestCount;
    private long errorCount;
    private long rateLimitedCount;
    private double averageDurationMs;
}