package com.p99softtraining.hiresense.repository;

import com.p99softtraining.hiresense.entity.Candidate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CandidateRepository extends JpaRepository<Candidate, UUID> {

    java.util.Optional<Candidate> findFirstByEmailIgnoreCaseOrderByCreatedAtDesc(String email);

    @Query("""
            select count(distinct c.id) as applications, count(e.totalScore) as evaluated,
                avg(e.totalScore) as averageScore, max(e.totalScore) as bestScore
            from Candidate c left join EvaluationResult e on e.candidate = c
            where lower(c.email) = lower(:email)
            """)
    jakarta.persistence.Tuple trackRecord(String email);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select c, p.jdMatchScore from Candidate c join CandidateProfile p on p.candidate = c
            where c.hiringDrive.id = :driveId and c.status = IMPORTED and c.currentRound is null
              and p.status = PARSED and p.jdMatchScore between 0 and 100
              and not exists (select e.id from EvaluationResult e where e.candidate = c)
              and not exists (select s.id from AssessmentSubmission s where s.candidate = c)
              and not exists (select ai.id from AiInterviewSession ai where ai.candidate = c)
            order by p.jdMatchScore desc, c.id
            """)
    List<Object[]> lockForScreening(UUID driveId);

    boolean existsByHiringDriveIdAndEmail(UUID hiringDriveId, String email);

    boolean existsByHiringDriveIdAndEmailIgnoreCase(UUID hiringDriveId, String email);

    List<Candidate> findByHiringDriveIdOrderByCreatedAtDesc(UUID hiringDriveId);

    List<Candidate> findByEmailIgnoreCaseOrderByCreatedAtDesc(String email);

    @Query("SELECT c.id FROM Candidate c WHERE c.resumeUrl IS NOT NULL AND TRIM(c.resumeUrl) <> '' " +
           "AND (NOT EXISTS (SELECT p.id FROM CandidateProfile p WHERE p.candidate.id = c.id) " +
           "OR EXISTS (SELECT p.id FROM CandidateProfile p WHERE p.candidate.id = c.id AND p.status = com.p99softtraining.hiresense.enums.ProfileStatus.FAILED AND p.parsedAt IS NULL))")
    List<UUID> findCandidateIdsPendingAutoParse();

    @org.springframework.data.jpa.repository.Query("""
            select c from Candidate c where c.hiringDrive.id = :driveId
            and not exists (select e.id from EvaluationResult e
                where e.interviewRound.id = :roundId and e.candidate = c)
            and not exists (select s.id from AssessmentSubmission s
                where s.roundAssessment.interviewRound.id = :roundId and s.candidate = c)
            and not exists (select a.id from AiInterviewSession a
                where a.interviewRound.id = :roundId and a.candidate = c
                and a.status = com.p99softtraining.hiresense.enums.SessionStatus.COMPLETED)
            """)
    List<Candidate> findAwaitingParticipation(UUID driveId, UUID roundId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select e from Candidate e where e.hiringDrive.id = :driveId and e.id in :ids order by e.id")
    List<Candidate> lockForDecisions(UUID driveId, List<UUID> ids);
}
