package com.p99softtraining.hiresense.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CreateSubscriptionPackRequest {

    @NotBlank(message = "Pack name is required")
    private String name;

    private String description;

    @NotNull
    @Min(value = 1, message = "Credits must be at least 1")
    private Integer credits;

    @NotNull
    @Min(value = 0, message = "Price cannot be negative")
    private Double priceInr;
}
