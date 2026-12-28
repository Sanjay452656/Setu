package com.setu.analytics_service.event;

import com.setu.analytics_service.document.AccessEventDocument;
import com.setu.analytics_service.repository.AccessEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;

@Component
public class GatewayAccessEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(GatewayAccessEventConsumer.class);

    private final AccessEventRepository repository;
    private final ObjectMapper objectMapper;

    public GatewayAccessEventConsumer(AccessEventRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "${gateway.kafka.access-topic}",
            groupId = "${gateway.kafka.access-group}")
    public void consume(String payload) {
        GatewayAccessEvent event;
        try {
            event = objectMapper.readValue(payload, GatewayAccessEvent.class);
        } catch (Exception exception) {
            log.error("Skipping malformed access event payload: {}", payload, exception);
            return;
        }

        if (event.getEventId() == null || event.getEventId().isBlank()) {
            log.warn("Skipping access event with missing eventId");
            return;
        }

        AccessEventDocument document = new AccessEventDocument(
                null,
                event.getEventId(),
                event.getOrganizationId(),
                event.getRouteId(),
                event.getMethod(),
                event.getPath(),
                event.getStatusCode(),
                event.getOutcome(),
                event.isRateLimited(),
                event.isIdempotencyReplayed(),
                event.getDurationMs(),
                event.getClientIp(),
                event.getCorrelationId(),
                event.getOccurredAt() == null ? Instant.now() : event.getOccurredAt()
        );

        try {
            repository.save(document);
        } catch (DuplicateKeyException exception) {
            // Safe to ignore: Kafka at-least-once redelivery of an already-stored event
            log.debug("Ignoring duplicate access event {}", event.getEventId());
        }
    }
}