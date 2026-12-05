package com.p99softtraining.hiresense.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "subscription_packs")
public class SubscriptionPack extends BaseEntity {

    @Column(nullable = false, unique = true, length = 100)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(nullable = false)
    private Integer credits;

    @Column(name = "price_inr", nullable = false)
    private Double priceInr;

    @Column(nullable = false)
    private boolean active = true;
}
