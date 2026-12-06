package com.p99softtraining.hiresense.dto.response;

import com.p99softtraining.hiresense.enums.CreditTransactionType;
import com.p99softtraining.hiresense.enums.InvoiceStatus;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Getter
@Builder
public class CompanyBillingDashboardResponse {

    private UUID companyId;
    private String companyName;
    private Integer creditBalance;
    private int totalCreditsPurchased;
    private int totalCreditsUsed;
    private double totalSpentInr;

    private int totalDrives;
    private int activeDrives;
    private int totalCandidates;
    private int completedSessions;

    private Map<String, Integer> drivesByStatus;
    private Map<String, Integer> candidatesByStatus;
    private List<InvoiceItem> invoices;
    private List<TransactionItem> transactions;

    @Getter
    @Builder
    public static class InvoiceItem {
        private UUID id;
        private String invoiceNumber;
        private String companyName;
        private String packName;
        private Integer creditsAdded;
        private Double amountInr;
        private InvoiceStatus status;
        private LocalDateTime issuedAt;
        private String paymentGateway;
        private String paymentOrderId;
        private String paymentId;
        private String paymentMethod;
    }

    @Getter
    @Builder
    public static class TransactionItem {
        private UUID id;
        private CreditTransactionType type;
        private Integer creditsDelta;
        private Integer balanceAfter;
        private String description;
        private UUID hiringDriveId;
        private LocalDateTime createdAt;
    }
}
