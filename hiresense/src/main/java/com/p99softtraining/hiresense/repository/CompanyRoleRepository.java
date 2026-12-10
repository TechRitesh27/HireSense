package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.CompanyRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CompanyRoleRepository extends JpaRepository<CompanyRole, UUID> {

    List<CompanyRole> findByCompanyIdOrderByNameAsc(UUID companyId);

    boolean existsByCompanyIdAndNameIgnoreCase(UUID companyId, String name);
}
