package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.dto.request.AssignPackRequest;
import com.p99softtraining.hiresense.dto.request.CreateSubscriptionPackRequest;
import com.p99softtraining.hiresense.dto.request.VerifyTestPaymentRequest;
import com.p99softtraining.hiresense.dto.response.CompanyBillingDashboardResponse;
import com.p99softtraining.hiresense.dto.response.SubscriptionPackResponse;
import com.p99softtraining.hiresense.dto.response.SuperAdminDashboardResponse;
import com.p99softtraining.hiresense.service.BillingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/billing")
@RequiredArgsConstructor
public class BillingController {

    private final BillingService billingService;

    @GetMapping("/packs")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'COMPANY_ADMIN')")
    public ResponseEntity<List<SubscriptionPackResponse>> getPacks(
            @RequestParam(defaultValue = "false") boolean includeInactive
    ) {
        return ResponseEntity.ok(billingService.getPacks(includeInactive));
    }

    @PostMapping("/packs")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<SubscriptionPackResponse> createPack(
            @Valid @RequestBody CreateSubscriptionPackRequest request
    ) {
        return new ResponseEntity<>(billingService.createPack(request), HttpStatus.CREATED);
    }

    @PatchMapping("/packs/{packId}/toggle")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<SubscriptionPackResponse> togglePack(@PathVariable UUID packId) {
        return ResponseEntity.ok(billingService.togglePackStatus(packId));
    }

    @PostMapping("/companies/{companyId}/assign-pack")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<CompanyBillingDashboardResponse.InvoiceItem> assignPackToCompany(
            @PathVariable UUID companyId,
            @Valid @RequestBody AssignPackRequest request
    ) {
        return new ResponseEntity<>(billingService.assignPackToCompany(companyId, request), HttpStatus.CREATED);
    }

    @PostMapping("/subscribe")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CompanyBillingDashboardResponse.InvoiceItem> subscribeCurrentCompany(
            @Valid @RequestBody AssignPackRequest request
    ) {
        return new ResponseEntity<>(billingService.subscribeCurrentCompany(request), HttpStatus.CREATED);
    }

    @PostMapping("/checkout/create-order")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CompanyBillingDashboardResponse.InvoiceItem> createTestCheckoutOrder(
            @Valid @RequestBody AssignPackRequest request
    ) {
        return new ResponseEntity<>(billingService.createTestCheckoutOrder(request), HttpStatus.CREATED);
    }

    @PostMapping("/checkout/verify")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CompanyBillingDashboardResponse.InvoiceItem> verifyTestCheckoutPayment(
            @Valid @RequestBody VerifyTestPaymentRequest request
    ) {
        return ResponseEntity.ok(billingService.verifyTestCheckoutPayment(request));
    }

    @GetMapping("/company/dashboard")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public ResponseEntity<CompanyBillingDashboardResponse> getCompanyDashboard() {
        return ResponseEntity.ok(billingService.getCompanyDashboard());
    }

    @GetMapping("/super-admin/dashboard")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<SuperAdminDashboardResponse> getSuperAdminDashboard() {
        return ResponseEntity.ok(billingService.getSuperAdminDashboard());
    }
}
