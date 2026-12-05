package com.p99softtraining.hiresense.entity;

import com.p99softtraining.hiresense.enums.CreditTransactionType;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "credit_transactions")
public class CreditTransaction extends BaseEntity {

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CreditTransactionType type;

    @Column(name = "credits_delta", nullable = false)
    private Integer creditsDelta;

    @Column(name = "balance_after", nullable = false)
    private Integer balanceAfter;

    @Column(nullable = false, length = 500)
    private String description;

    @Column(name = "hiring_drive_id")
    private UUID hiringDriveId;
}
