package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.AssignPackRequest;
import com.p99softtraining.hiresense.dto.request.CreateSubscriptionPackRequest;
import com.p99softtraining.hiresense.dto.request.VerifyTestPaymentRequest;
import com.p99softtraining.hiresense.dto.response.CompanyBillingDashboardResponse;
import com.p99softtraining.hiresense.dto.response.SubscriptionPackResponse;
import com.p99softtraining.hiresense.dto.response.SuperAdminDashboardResponse;

import java.util.List;
import java.util.UUID;

public interface BillingService {

    List<SubscriptionPackResponse> getPacks(boolean includeInactive);

    SubscriptionPackResponse createPack(CreateSubscriptionPackRequest request);

    SubscriptionPackResponse togglePackStatus(UUID packId);

    CompanyBillingDashboardResponse.InvoiceItem assignPackToCompany(UUID companyId, AssignPackRequest request);

    CompanyBillingDashboardResponse.InvoiceItem subscribeCurrentCompany(AssignPackRequest request);

    CompanyBillingDashboardResponse.InvoiceItem createTestCheckoutOrder(AssignPackRequest request);

    CompanyBillingDashboardResponse.InvoiceItem verifyTestCheckoutPayment(VerifyTestPaymentRequest request);

    CompanyBillingDashboardResponse getCompanyDashboard();

    SuperAdminDashboardResponse getSuperAdminDashboard();
}
