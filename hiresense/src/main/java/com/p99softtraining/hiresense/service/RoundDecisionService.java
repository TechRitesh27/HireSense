package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.EvaluationResult;
import com.p99softtraining.hiresense.entity.InterviewRound;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.Permission;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.EvaluationResultRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.InterviewRoundRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RoundDecisionService {
    private final SecurityService security;
    private final PermissionService permissions;
    private final HiringDriveRepository drives;
    private final InterviewRoundRepository rounds;
    private final CandidateRepository candidates;
    private final EvaluationResultRepository results;
    private final EmailQueueService emails;

    @Value("${app.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    public enum Action { ADVANCE, SELECT, REJECT }
    public record Choice(@NotNull UUID candidateId, @NotNull Double score, @NotNull Action action) {}
    public record Batch(UUID nextRoundId, @NotEmpty List<@NotNull @Valid Choice> choices, boolean sendEmail) {}
    public record Row(UUID candidateId, String fullName, String email, Double score, String state) {}
    private record Stage(InterviewRound round, boolean first, InterviewRound next) {}

    private Stage stage(UUID driveId, UUID roundId) {
        var company = security.getCurrentUserCompany();
        drives.findById(driveId).filter(d -> d.getCompany().getId().equals(company.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));
        var ordered = rounds.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(driveId);
        for (int i = 0; i < ordered.size(); i++) {
            if (ordered.get(i).getId().equals(roundId)) {
                return new Stage(ordered.get(i), i == 0, i + 1 < ordered.size() ? ordered.get(i + 1) : null);
            }
        }
        throw new ResourceNotFoundException("Round not found in this drive");
    }

    private boolean current(Candidate c, Stage stage) {
        return c.getCurrentRound() == null ? stage.first()
                : c.getCurrentRound().getId().equals(stage.round().getId());
    }

    private String state(Candidate c, Stage stage, EvaluationResult score) {
        if (c.getStatus() == CandidateStatus.REJECTED || c.getStatus() == CandidateStatus.SELECTED) {
            return c.getStatus().name();
        }
        if (!current(c, stage)) return "MOVED";
        return score == null || score.getTotalScore() == null ? "PENDING" : "READY";
    }

    @Transactional(readOnly = true)
    public List<Row> review(UUID driveId, UUID roundId) {
        Stage stage = stage(driveId, roundId);
        var scores = results.findByHiringDriveIdAndInterviewRoundIdOrderByTotalScoreDesc(driveId, roundId)
                .stream().collect(Collectors.toMap(r -> r.getCandidate().getId(), Function.identity()));
        return candidates.findByHiringDriveIdOrderByCreatedAtDesc(driveId).stream()
                .filter(c -> scores.containsKey(c.getId()) || current(c, stage))
                .map(c -> {
                    var result = scores.get(c.getId());
                    return new Row(c.getId(), c.getFullName(), c.getEmail(),
                            result == null ? null : result.getTotalScore(), state(c, stage, result));
                })
                .sorted(Comparator.comparing(Row::score, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    @Transactional
    public Map<String, Integer> apply(UUID driveId, UUID roundId, Batch batch) {
        permissions.requirePermission(security.getCurrentUser(), Permission.RANKINGS_DECIDE);
        Stage stage = stage(driveId, roundId);
        UUID destination = stage.next() == null ? null : stage.next().getId();
        if (!java.util.Objects.equals(batch.nextRoundId(), destination)) throw stale();
        var ids = batch.choices().stream().map(Choice::candidateId).distinct().toList();
        if (ids.size() != batch.choices().size()) throw new IllegalArgumentException("Duplicate decision");
        var people = candidates.lockForDecisions(driveId, ids);
        var scores = results.lockForDecisions(driveId, roundId, ids).stream()
                .collect(Collectors.toMap(r -> r.getCandidate().getId(), Function.identity()));
        if (people.size() != ids.size()) throw stale();
        var choices = batch.choices().stream().collect(Collectors.toMap(Choice::candidateId, Function.identity()));
        // Validate the entire preview before changing any status or queuing any email.
        for (var person : people) {
            var result = scores.get(person.getId());
            var choice = choices.get(person.getId());
            if (!"READY".equals(state(person, stage, result)) || !choice.score().equals(result.getTotalScore())) throw stale();
            if ((choice.action() == Action.ADVANCE && destination == null)
                    || (choice.action() == Action.SELECT && destination != null)) throw stale();
        }

        int queued = 0;
        for (var person : people) {
            var action = choices.get(person.getId()).action();
            var result = scores.get(person.getId());
            result.setShortlisted(action != Action.REJECT);
            if (action == Action.ADVANCE) {
                person.setCurrentRound(stage.next());
            } else {
                person.setStatus(action == Action.SELECT ? CandidateStatus.SELECTED : CandidateStatus.REJECTED);
                person.setEliminatedRoundId(action == Action.REJECT ? roundId : null);
                person.setEliminatedRoundName(action == Action.REJECT ? stage.round().getName() : null);
            }
            if (batch.sendEmail() && person.getEmail() != null && !person.getEmail().isBlank()) {
                if (action == Action.ADVANCE) {
                    var drive = person.getHiringDrive();
                    if (emails.enqueueHiringEmail(drive.getCompany().getId(), person.getEmail(), person.getFullName(),
                            "Next round for " + drive.getTitle(),
                            "Hi " + person.getFullName() + ",\n\nYou've advanced to " + stage.next().getName()
                                    + ". Visit " + frontendUrl + "/candidate/dashboard for details.\n\n"
                                    + drive.getCompany().getName() + " Hiring Team") != null) queued++;
                } else if (emails.enqueueCandidateDecisionEmail(person, person.getStatus(), null) != null) {
                    queued++;
                }
            }
        }
        return Map.of("updated", people.size(), "queued", queued);
    }

    private IllegalStateException stale() {
        return new IllegalStateException("Results or rounds changed. Refresh the list and review your choices again.");
    }
}
