package com.setu.smart_gateway_service.event;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
public class GatewayAccessEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(GatewayAccessEventPublisher.class);

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final String topic;

    public GatewayAccessEventPublisher(KafkaTemplate<String, String> kafkaTemplate,
                                       ObjectMapper objectMapper,
                                       @Value("${gateway.kafka.access-topic}") String topic) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.topic = topic;
    }

    public void publish(GatewayAccessEvent event) {
        String key = (event.getOrganizationId() == null || event.getRouteId() == null)
                ? "unmatched"
                : event.getOrganizationId() + ":" + event.getRouteId();

        try {
            String payload = objectMapper.writeValueAsString(event);
            kafkaTemplate.send(topic, key, payload)
                    .whenComplete((result, exception) -> {
                        if (exception != null) {
                            log.warn("Failed to publish access event {} to topic {}: {}",
                                    event.getEventId(), topic, exception.getMessage());
                        }
                    });
        } catch (Exception exception) {
            log.warn("Could not serialize access event {}: {}",
                    event.getEventId(), exception.getMessage());
        }
    }
}