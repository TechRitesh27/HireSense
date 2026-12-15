package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.InterviewRound;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface InterviewRoundRepository extends JpaRepository<InterviewRound, UUID> {

    @Query("SELECT CASE WHEN COUNT(r) > 0 THEN true ELSE false END FROM InterviewRound r WHERE r.hiringDrive.id = :driveId AND r.name = :name AND r.deleted = false")
    boolean existsByHiringDriveIdAndName(@Param("driveId") UUID hiringDriveId, @Param("name") String name);

    @Query("SELECT r FROM InterviewRound r WHERE r.hiringDrive.id = :driveId AND r.deleted = false ORDER BY r.createdAt ASC")
    List<InterviewRound> findByHiringDriveIdOrderByCreatedAtAsc(@Param("driveId") UUID hiringDriveId);

    @Query("SELECT r FROM InterviewRound r WHERE r.hiringDrive.id = :driveId AND r.deleted = false ORDER BY r.roundOrder ASC, r.createdAt ASC")
    List<InterviewRound> findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(@Param("driveId") UUID hiringDriveId);
}
