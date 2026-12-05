package com.p99softtraining.hiresense.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.UUID;

@Getter
@Builder
public class SubscriptionPackResponse {
    private UUID id;
    private String name;
    private String description;
    private Integer credits;
    private Double priceInr;
    private boolean active;
}
