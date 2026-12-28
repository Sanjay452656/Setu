package com.setu.api_management_service.event;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.util.concurrent.CompletableFuture;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GatewayConfigurationKafkaPublisherTest {

    @Mock
    private KafkaTemplate<String, String> kafkaTemplate;

    @Test
    void publishesRouteAndOrganizationKeysAndHandlesFailuresGracefully() {
        GatewayConfigurationKafkaPublisher publisher = new GatewayConfigurationKafkaPublisher(
                kafkaTemplate, new ObjectMapper(), "gateway-configuration-events");

        when(kafkaTemplate.send(anyString(), anyString(), anyString()))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("broker down")));

        GatewayConfigurationChangeEvent routeEvent = new GatewayConfigurationChangeEvent(
                "evt-1", "GATEWAY_CONFIGURATION_CHANGED", "CREATED",
                9L, "orders", 1L, LocalDateTime.now());
        GatewayConfigurationChangeEvent orgEvent = new GatewayConfigurationChangeEvent(
                "evt-2", "GATEWAY_CONFIGURATION_CHANGED", "ORGANIZATION_ACTIVE",
                9L, null, null, LocalDateTime.now());

        publisher.publish(routeEvent);
        publisher.publish(orgEvent);

        verify(kafkaTemplate).send(eq("gateway-configuration-events"), eq("9:orders"), contains("\"changeType\":\"CREATED\""));
        verify(kafkaTemplate).send(eq("gateway-configuration-events"), eq("9:organization"), contains("\"changeType\":\"ORGANIZATION_ACTIVE\""));
    }
}
