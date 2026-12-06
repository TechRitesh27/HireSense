package com.p99softtraining.hiresense.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
public class VerifyTestPaymentRequest {

    @NotNull(message = "Invoice ID is required")
    private UUID invoiceId;

    @NotBlank(message = "Payment method is required")
    private String paymentMethod; // TEST_CARD | TEST_UPI | TEST_NETBANKING

    private boolean simulateSuccess = true;
}
