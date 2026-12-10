package com.p99softtraining.hiresense.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(
        name = "company_roles",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_company_role_name", columnNames = {"company_id", "name"})
        }
)
public class CompanyRole extends BaseEntity {

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(name = "permissions_json", nullable = false, columnDefinition = "TEXT")
    private String permissionsJson;

    @Column(name = "is_default", nullable = false)
    private boolean isDefault = false;
}
