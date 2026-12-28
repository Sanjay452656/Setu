package com.setu.smart_gateway_service.event;

import com.setu.smart_gateway_service.service.GatewayConfigurationLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
public class ConfigurationEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(ConfigurationEventConsumer.class);

    private final GatewayConfigurationLoader configurationLoader;

    public ConfigurationEventConsumer(GatewayConfigurationLoader configurationLoader) {
        this.configurationLoader = configurationLoader;
    }

    @KafkaListener(topics = "${gateway.kafka.configuration-topic}",
            groupId = "${gateway.kafka.configuration-group}")
    public void configurationChanged(String event) {
        log.info("Gateway configuration notification received: {}", event);
        try {
            configurationLoader.refresh();
            log.info("Gateway configuration refreshed successfully");
        } catch (Exception exception) {
            log.error("Failed to refresh gateway configuration for event: {}", event, exception);
        }
    }
}