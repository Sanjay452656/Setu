package com.setu.analytics_service.controller;

import com.setu.analytics_service.dto.responseDto.AccessEventResponse;
import com.setu.analytics_service.dto.responseDto.AnalyticsSummaryResponse;
import com.setu.analytics_service.dto.responseDto.RouteUsageResponse;
import com.setu.analytics_service.service.AnalyticsQueryService;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/platform/analytics")
public class PlatformAnalyticsController {

    private final AnalyticsQueryService queryService;

    public PlatformAnalyticsController(AnalyticsQueryService queryService) {
        this.queryService = queryService;
    }

    @GetMapping("/summary")
    public ResponseEntity<AnalyticsSummaryResponse> summary(
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return ResponseEntity.ok(queryService.getSummary(organizationId, from, to));
    }

    @GetMapping("/routes")
    public ResponseEntity<List<RouteUsageResponse>> topRoutes(
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(queryService.getTopRoutes(organizationId, from, to, limit));
    }

    @GetMapping("/events")
    public ResponseEntity<Page<AccessEventResponse>> events(
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) String routeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(queryService.getEvents(organizationId, routeId, from, to, page, size));
    }
}
