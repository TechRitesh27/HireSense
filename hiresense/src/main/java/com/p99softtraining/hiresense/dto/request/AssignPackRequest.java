package com.p99softtraining.hiresense.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
public class AssignPackRequest {

    @NotNull(message = "Subscription pack ID is required")
    private UUID packId;
}
