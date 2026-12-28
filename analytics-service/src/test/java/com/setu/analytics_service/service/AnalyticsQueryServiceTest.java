package com.setu.analytics_service.service;

import com.setu.analytics_service.dto.responseDto.AnalyticsSummaryResponse;
import com.setu.analytics_service.dto.responseDto.RouteUsageResponse;
import com.setu.analytics_service.exception.ApiException;
import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AnalyticsQueryServiceTest {

    @Mock
    private MongoTemplate mongoTemplate;

    private AnalyticsQueryService queryService;

    @BeforeEach
    void setUp() {
        queryService = new AnalyticsQueryService(mongoTemplate);
    }

    @Test
    void returnsZeroedSummaryWhenNoEventsMatch() {
        AggregationResults<Document> empty = new AggregationResults<>(List.of(), new Document());
        when(mongoTemplate.aggregate(any(Aggregation.class), eq("access_events"), eq(Document.class)))
                .thenReturn(empty);

        AnalyticsSummaryResponse summary = queryService.getSummary(1L, null, null);

        assertEquals(0L, summary.getTotalRequests());
        assertEquals(0L, summary.getSuccessCount());
        assertEquals(0.0, summary.getAverageDurationMs());
    }

    @Test
    void mapsAggregatedSummaryFields() {
        Document mapped = new Document()
                .append("totalRequests", 10L)
                .append("successCount", 8L)
                .append("errorCount", 2L)
                .append("rateLimitedCount", 1L)
                .append("idempotencyReplayedCount", 3L)
                .append("averageDurationMs", 24.567)
                .append("maxDurationMs", 95L);

        when(mongoTemplate.aggregate(any(Aggregation.class), eq("access_events"), eq(Document.class)))
                .thenReturn(new AggregationResults<>(List.of(mapped), new Document()));

        AnalyticsSummaryResponse summary = queryService.getSummary(1L, null, null);

        assertEquals(10L, summary.getTotalRequests());
        assertEquals(8L, summary.getSuccessCount());
        assertEquals(2L, summary.getErrorCount());
        assertEquals(1L, summary.getRateLimitedCount());
        assertEquals(3L, summary.getIdempotencyReplayedCount());
        assertEquals(24.57, summary.getAverageDurationMs());
        assertEquals(95L, summary.getMaxDurationMs());
    }

    @Test
    void mapsTopRoutesFromAggregationResults() {
        Document row = new Document()
                .append("_id", "orders")
                .append("requestCount", 40L)
                .append("errorCount", 2L)
                .append("rateLimitedCount", 1L)
                .append("averageDurationMs", 15.125);

        when(mongoTemplate.aggregate(any(Aggregation.class), eq("access_events"), eq(Document.class)))
                .thenReturn(new AggregationResults<>(List.of(row), new Document()));

        List<RouteUsageResponse> routes = queryService.getTopRoutes(1L, null, null, 100);

        assertEquals(1, routes.size());
        assertEquals("orders", routes.get(0).getRouteId());
        assertEquals(40L, routes.get(0).getRequestCount());
        assertEquals(15.13, routes.get(0).getAverageDurationMs());
    }

    @Test
    void rejectsReversedTimeRange() {
        Instant from = Instant.parse("2026-12-29T00:00:00Z");
        Instant to = Instant.parse("2026-12-28T00:00:00Z");

        ApiException ex = assertThrows(ApiException.class,
                () -> queryService.getSummary(1L, from, to));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }
}
