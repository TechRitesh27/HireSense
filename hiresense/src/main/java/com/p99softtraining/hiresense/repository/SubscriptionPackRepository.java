package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.SubscriptionPack;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface SubscriptionPackRepository extends JpaRepository<SubscriptionPack, UUID> {

    List<SubscriptionPack> findByActiveTrueOrderByPriceInrAsc();

    List<SubscriptionPack> findAllByOrderByPriceInrAsc();

    boolean existsByName(String name);
}
