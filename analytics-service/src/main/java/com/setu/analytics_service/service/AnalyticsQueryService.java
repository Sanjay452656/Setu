package com.setu.analytics_service.service;

import com.setu.analytics_service.document.AccessEventDocument;
import com.setu.analytics_service.dto.responseDto.AccessEventResponse;
import com.setu.analytics_service.dto.responseDto.AnalyticsSummaryResponse;
import com.setu.analytics_service.dto.responseDto.RouteUsageResponse;
import com.setu.analytics_service.exception.ApiException;
import org.bson.Document;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;
import org.springframework.data.mongodb.core.aggregation.ConditionalOperators;
import org.springframework.data.mongodb.core.aggregation.GroupOperation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class AnalyticsQueryService {

    private static final String COLLECTION = "access_events";

    private final MongoTemplate mongoTemplate;

    public AnalyticsQueryService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    public AnalyticsSummaryResponse getSummary(Long organizationId, Instant from, Instant to) {
        validateRange(from, to);
        Criteria criteria = baseCriteria(organizationId, null, from, to);

        GroupOperation group = Aggregation.group()
                .count().as("totalRequests")
                .sum(ConditionalOperators.when(Criteria.where("statusCode").lt(400))
                        .then(1).otherwise(0)).as("successCount")
                .sum(ConditionalOperators.when(Criteria.where("statusCode").gte(400))
                        .then(1).otherwise(0)).as("errorCount")
                .sum(ConditionalOperators.when(Criteria.where("rateLimited").is(true))
                        .then(1).otherwise(0)).as("rateLimitedCount")
                .sum(ConditionalOperators.when(Criteria.where("idempotencyReplayed").is(true))
                        .then(1).otherwise(0)).as("idempotencyReplayedCount")
                .avg("durationMs").as("averageDurationMs")
                .max("durationMs").as("maxDurationMs");

        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(criteria),
                group
        );

        Document doc = mongoTemplate.aggregate(aggregation, COLLECTION, Document.class)
                .getUniqueMappedResult();

        if (doc == null) {
            return new AnalyticsSummaryResponse(0, 0, 0, 0, 0, 0.0, 0L);
        }

        return new AnalyticsSummaryResponse(
                toLong(doc.get("totalRequests")),
                toLong(doc.get("successCount")),
                toLong(doc.get("errorCount")),
                toLong(doc.get("rateLimitedCount")),
                toLong(doc.get("idempotencyReplayedCount")),
                roundTwoDecimals(toDouble(doc.get("averageDurationMs"))),
                toLong(doc.get("maxDurationMs"))
        );
    }

    public List<RouteUsageResponse> getTopRoutes(Long organizationId, Instant from, Instant to, int limit) {
        validateRange(from, to);
        int boundedLimit = Math.max(1, Math.min(limit, 50));

        Criteria criteria = baseCriteria(organizationId, null, from, to)
                .and("routeId").ne(null);

        Aggregation aggregation = Aggregation.newAggregation(
                Aggregation.match(criteria),
                Aggregation.group("routeId")
                        .count().as("requestCount")
                        .sum(ConditionalOperators.when(Criteria.where("statusCode").gte(400))
                                .then(1).otherwise(0)).as("errorCount")
                        .sum(ConditionalOperators.when(Criteria.where("rateLimited").is(true))
                                .then(1).otherwise(0)).as("rateLimitedCount")
                        .avg("durationMs").as("averageDurationMs"),
                Aggregation.sort(Sort.Direction.DESC, "requestCount"),
                Aggregation.limit(boundedLimit)
        );

        AggregationResults<Document> results =
                mongoTemplate.aggregate(aggregation, COLLECTION, Document.class);

        List<RouteUsageResponse> response = new ArrayList<>();
        for (Document doc : results.getMappedResults()) {
            response.add(new RouteUsageResponse(
                    doc.getString("_id"),
                    toLong(doc.get("requestCount")),
                    toLong(doc.get("errorCount")),
                    toLong(doc.get("rateLimitedCount")),
                    roundTwoDecimals(toDouble(doc.get("averageDurationMs")))
            ));
        }
        return response;
    }

    public Page<AccessEventResponse> getEvents(Long organizationId,
                                               String routeId,
                                               Instant from,
                                               Instant to,
                                               int page,
                                               int size) {
        validateRange(from, to);
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));

        Criteria criteria = baseCriteria(organizationId, routeId, from, to);
        Query countQuery = new Query(criteria);
        long total = mongoTemplate.count(countQuery, AccessEventDocument.class);

        PageRequest pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "occurredAt"));
        Query pageQuery = new Query(criteria).with(pageable);
        List<AccessEventDocument> documents = mongoTemplate.find(pageQuery, AccessEventDocument.class);

        List<AccessEventResponse> content = documents.stream()
                .map(AccessEventResponse::from)
                .toList();

        return new PageImpl<>(content, pageable, total);
    }

    private Criteria baseCriteria(Long organizationId, String routeId, Instant from, Instant to) {
        List<Criteria> conditions = new ArrayList<>();
        if (organizationId != null) {
            conditions.add(Criteria.where("organizationId").is(organizationId));
        }
        if (routeId != null && !routeId.isBlank()) {
            conditions.add(Criteria.where("routeId").is(routeId.trim()));
        }
        if (from != null && to != null) {
            conditions.add(Criteria.where("occurredAt").gte(from).lte(to));
        } else if (from != null) {
            conditions.add(Criteria.where("occurredAt").gte(from));
        } else if (to != null) {
            conditions.add(Criteria.where("occurredAt").lte(to));
        }

        if (conditions.isEmpty()) {
            return new Criteria();
        }
        return new Criteria().andOperator(conditions.toArray(new Criteria[0]));
    }

    private void validateRange(Instant from, Instant to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "'from' must not be after 'to'");
        }
    }

    private long toLong(Object value) {
        return value instanceof Number number ? number.longValue() : 0L;
    }

    private double toDouble(Object value) {
        return value instanceof Number number ? number.doubleValue() : 0.0;
    }

    private double roundTwoDecimals(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}