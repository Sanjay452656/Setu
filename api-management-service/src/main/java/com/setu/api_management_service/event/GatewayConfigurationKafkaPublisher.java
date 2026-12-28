package com.setu.api_management_service.event;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.ObjectMapper;

@Component
public class GatewayConfigurationKafkaPublisher {

    private static final Logger log = LoggerFactory.getLogger(GatewayConfigurationKafkaPublisher.class);

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final String topic;

    public GatewayConfigurationKafkaPublisher(KafkaTemplate<String, String> kafkaTemplate,
                                              ObjectMapper objectMapper,
                                              @Value("${gateway.kafka.configuration-topic}") String topic) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.topic = topic;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void publish(GatewayConfigurationChangeEvent event) {
        String key = event.getOrganizationId() + ":" +
                (event.getRouteId() == null ? "organization" : event.getRouteId());

        try {
            String payload = objectMapper.writeValueAsString(event);
            kafkaTemplate.send(topic, key, payload)
                    .whenComplete((result, exception) -> {
                        if (exception != null) {
                            log.error("Failed to publish gateway config event {} (type={}, key={}) to topic {}",
                                    event.getEventId(), event.getChangeType(), key, topic, exception);
                        } else {
                            log.info("Published gateway config event {} (type={}, key={}) partition={} offset={}",
                                    event.getEventId(),
                                    event.getChangeType(),
                                    key,
                                    result.getRecordMetadata().partition(),
                                    result.getRecordMetadata().offset());
                        }
                    });
        } catch (Exception exception) {
            log.error("Could not serialize gateway config event {} (type={}, key={})",
                    event.getEventId(), event.getChangeType(), key, exception);
        }
    }
}