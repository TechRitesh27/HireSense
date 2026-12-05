package com.p99softtraining.hiresense.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Getter
@Builder
public class SuperAdminDashboardResponse {

    private int totalCompanies;
    private int totalDrives;
    private int totalCandidates;
    private double totalRevenueInr;
    private int totalCreditsIssued;
    private int totalCreditsUsed;

    private Map<String, Double> revenueByPack;
    private Map<String, Integer> drivesByStatus;
    private List<CompanyUsageItem> companyUsage;
    private List<CompanyBillingDashboardResponse.InvoiceItem> recentInvoices;
    private List<SubscriptionPackResponse> packs;

    @Getter
    @Builder
    public static class CompanyUsageItem {
        private UUID companyId;
        private String companyName;
        private String email;
        private Integer creditBalance;
        private int totalDrives;
        private int totalCandidates;
        private double totalSpentInr;
    }
}
