package com.setu.analytics_service.document;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "access_events")
@CompoundIndexes({
        @CompoundIndex(name = "idx_org_occurred", def = "{'organizationId': 1, 'occurredAt': -1}"),
        @CompoundIndex(name = "idx_org_route_occurred", def = "{'organizationId': 1, 'routeId': 1, 'occurredAt': -1}")
})
public class AccessEventDocument {

    @Id
    private String id;

    @Indexed(unique = true)
    private String eventId;

    private Long organizationId;
    private String routeId;
    private String method;
    private String path;
    private int statusCode;
    private String outcome;
    private boolean rateLimited;
    private boolean idempotencyReplayed;
    private long durationMs;
    private String clientIp;
    private String correlationId;

    @Indexed
    private Instant occurredAt;
}