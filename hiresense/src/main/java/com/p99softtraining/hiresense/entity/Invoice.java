package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.InvoiceStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@Entity
@Table(name = "invoices")
public class Invoice extends BaseEntity {

    @Column(name = "invoice_number", nullable = false, unique = true, length = 50)
    private String invoiceNumber;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "subscription_pack_id")
    private SubscriptionPack subscriptionPack;

    @Column(name = "pack_name", nullable = false, length = 100)
    private String packName;

    @Column(name = "credits_added", nullable = false)
    private Integer creditsAdded;

    @Column(name = "amount_inr", nullable = false)
    private Double amountInr;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private InvoiceStatus status = InvoiceStatus.PAID;

    @Column(name = "issued_at", nullable = false)
    private LocalDateTime issuedAt = LocalDateTime.now();

    @Column(name = "payment_gateway", length = 50)
    private String paymentGateway = "TEST_GATEWAY";

    @Column(name = "payment_order_id", length = 120)
    private String paymentOrderId;

    @Column(name = "payment_id", length = 120)
    private String paymentId;

    @Column(name = "payment_method", length = 50)
    private String paymentMethod;
}
