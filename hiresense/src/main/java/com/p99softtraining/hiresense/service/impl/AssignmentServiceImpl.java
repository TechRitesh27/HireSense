package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.dto.request.AssignCandidateRequest;
import com.p99softtraining.hiresense.dto.response.AssignedCandidateResponse;
import com.p99softtraining.hiresense.dto.response.AssignmentResponse;
import com.p99softtraining.hiresense.entity.InterviewerAssignment;
import com.p99softtraining.hiresense.entity.InterviewRound;
import com.p99softtraining.hiresense.entity.InterviewSession;
import com.p99softtraining.hiresense.mapper.AssignmentMapper;
import com.p99softtraining.hiresense.repository.InterviewerAssignmentRepository;
import com.p99softtraining.hiresense.repository.InterviewRoundRepository;
import com.p99softtraining.hiresense.repository.InterviewSessionRepository;
import com.p99softtraining.hiresense.service.AssignmentService;
import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.Company;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.enums.Role;
import com.p99softtraining.hiresense.enums.SessionStatus;
import com.p99softtraining.hiresense.exception.ResourceAlreadyExistsException;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.repository.HiringDriveRepository;
import com.p99softtraining.hiresense.repository.UserRepository;
import com.p99softtraining.hiresense.service.EmailQueueService;
import com.p99softtraining.hiresense.service.SecurityService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AssignmentServiceImpl implements AssignmentService {

    private final InterviewerAssignmentRepository assignmentRepository;
    private final HiringDriveRepository hiringDriveRepository;
    private final CandidateRepository candidateRepository;
    private final UserRepository userRepository;
    private final InterviewRoundRepository roundRepository;
    private final InterviewSessionRepository sessionRepository;
    private final SecurityService securityService;
    private final EmailQueueService emailQueueService;
    private final AssignmentMapper assignmentMapper;

    @Override
    @Transactional
    public List<AssignmentResponse> assignInterviewers(
            UUID hiringDriveId,
            UUID candidateId,
            AssignCandidateRequest request
    ) {
        Company company = securityService.getCurrentUserCompany();
        HiringDrive hiringDrive = resolveCompanyHiringDrive(hiringDriveId, company.getId());
        validateHiringDriveIsActive(hiringDrive);

        Candidate candidate = resolveHiringDriveCandidate(candidateId, hiringDriveId);
        if (candidate.getStatus() == CandidateStatus.REJECTED) {
            throw new IllegalStateException("Cannot assign an interviewer to a rejected candidate.");
        }

        // Validate the round belongs to this hiring drive
        InterviewRound round = roundRepository.findById(request.getInterviewRoundId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Interview round not found: " + request.getInterviewRoundId()));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Interview round does not belong to this hiring drive");
        }
        if (!round.isRequiresInterviewer()) {
            throw new IllegalArgumentException(
                    "Round '" + round.getName() + "' (" + round.getRoundType() + ") does not require an interviewer.");
        }

        List<InterviewerAssignment> created = new ArrayList<>();

        for (UUID interviewerId : request.getInterviewerIds()) {
            User interviewer = userRepository.findById(interviewerId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Interviewer not found with id: " + interviewerId));

            validateInterviewerRole(interviewer, interviewerId);
            validateInterviewerBelongsToCompany(interviewer, company.getId(), interviewerId);

            if (assignmentRepository.existsByHiringDriveIdAndInterviewRoundIdAndInterviewerIdAndCandidateId(
                    hiringDriveId, round.getId(), interviewerId, candidateId)) {
                throw new ResourceAlreadyExistsException(
                        "Interviewer " + interviewerId + " is already assigned to this candidate for this round");
            }

            InterviewerAssignment assignment = new InterviewerAssignment();
            assignment.setHiringDrive(hiringDrive);
            assignment.setInterviewRound(round);
            assignment.setInterviewer(interviewer);
            assignment.setCandidate(candidate);

            created.add(assignmentRepository.save(assignment));

            // Create a PENDING InterviewSession for this interviewer+candidate+round
            // (skip if one already exists due to idempotency)
            boolean sessionExists = sessionRepository
                    .findByInterviewerIdAndCandidateIdAndInterviewRoundId(
                            interviewerId, candidateId, round.getId())
                    .isPresent();
            if (!sessionExists) {
                InterviewSession session = new InterviewSession();
                session.setInterviewer(interviewer);
                session.setCandidate(candidate);
                session.setInterviewRound(round);
                session.setStatus(SessionStatus.PENDING);
                sessionRepository.save(session);
            }

            notifyInterviewerAssigned(interviewer, hiringDrive, round, List.of(candidate.getFullName()));
        }

        // Promote candidate status & advance currentRound if needed
        boolean updated = false;
        if (candidate.getStatus() == CandidateStatus.IMPORTED) {
            candidate.setStatus(CandidateStatus.ASSIGNED);
            updated = true;
        }
        if (candidate.getCurrentRound() == null || round.getRoundOrder() > candidate.getCurrentRound().getRoundOrder()) {
            candidate.setCurrentRound(round);
            updated = true;
        }
        if (updated) {
            candidateRepository.save(candidate);
        }

        return created.stream()
                .map(assignmentMapper::toAssignmentResponse)
                .toList();
    }

    @Override
    @Transactional
    public Map<String, Integer> bulkAssignRoundInterviewers(
            UUID hiringDriveId,
            UUID roundId,
            List<UUID> interviewerIds,
            List<UUID> candidateIds,
            String mode
    ) {
        if (interviewerIds == null || interviewerIds.isEmpty()) {
            throw new IllegalArgumentException("At least one interviewer must be selected.");
        }

        Company company = securityService.getCurrentUserCompany();
        HiringDrive hiringDrive = resolveCompanyHiringDrive(hiringDriveId, company.getId());
        validateHiringDriveIsActive(hiringDrive);

        InterviewRound round = roundRepository.findById(roundId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview round not found: " + roundId));
        if (!round.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Interview round does not belong to this hiring drive");
        }
        if (!round.isRequiresInterviewer()) {
            throw new IllegalArgumentException(
                    "Round '" + round.getName() + "' (" + round.getRoundType() + ") does not require an interviewer.");
        }

        List<User> interviewers = new ArrayList<>();
        for (UUID interviewerId : interviewerIds) {
            User interviewer = userRepository.findById(interviewerId)
                    .orElseThrow(() -> new ResourceNotFoundException("Interviewer not found with id: " + interviewerId));
            validateInterviewerRole(interviewer, interviewerId);
            validateInterviewerBelongsToCompany(interviewer, company.getId(), interviewerId);
            interviewers.add(interviewer);
        }

        List<Candidate> allDriveCandidates = candidateRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDriveId);
        Set<UUID> filterIds = (candidateIds != null && !candidateIds.isEmpty()) ? new HashSet<>(candidateIds) : null;
        List<Candidate> targetCandidates = allDriveCandidates.stream()
                .filter(c -> c.getStatus() != CandidateStatus.REJECTED && c.getStatus() != CandidateStatus.SELECTED)
                .filter(c -> filterIds == null || filterIds.contains(c.getId()))
                .toList();

        List<InterviewerAssignment> existingRoundAssignments = assignmentRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDriveId).stream()
                .filter(a -> a.getInterviewRound() != null && a.getInterviewRound().getId().equals(roundId))
                .toList();
        Set<UUID> candidatesAlreadyAssignedInRound = new HashSet<>();
        for (InterviewerAssignment a : existingRoundAssignments) {
            if (a.getCandidate() != null) {
                candidatesAlreadyAssignedInRound.add(a.getCandidate().getId());
            }
        }

        boolean panelMode = "ALL_TO_EACH".equalsIgnoreCase(mode);
        int assignedCandidates = 0;
        int assignmentsCreated = 0;
        int skipped = 0;
        int rrIndex = 0;

        Map<UUID, List<String>> notifiedCandidatesByInterviewer = new java.util.LinkedHashMap<>();
        for (Candidate candidate : targetCandidates) {
            if (!panelMode && candidatesAlreadyAssignedInRound.contains(candidate.getId())) {
                skipped++;
                continue;
            }

            List<User> assignedForCandidate = panelMode
                    ? interviewers
                    : List.of(interviewers.get(rrIndex++ % interviewers.size()));

            boolean anyCreatedForCandidate = false;
            for (User interviewer : assignedForCandidate) {
                if (assignmentRepository.existsByHiringDriveIdAndInterviewRoundIdAndInterviewerIdAndCandidateId(
                        hiringDriveId, roundId, interviewer.getId(), candidate.getId())) {
                    continue;
                }

                InterviewerAssignment assignment = new InterviewerAssignment();
                assignment.setHiringDrive(hiringDrive);
                assignment.setInterviewRound(round);
                assignment.setInterviewer(interviewer);
                assignment.setCandidate(candidate);
                assignmentRepository.save(assignment);
                assignmentsCreated++;
                anyCreatedForCandidate = true;
                notifiedCandidatesByInterviewer
                        .computeIfAbsent(interviewer.getId(), k -> new ArrayList<>())
                        .add(candidate.getFullName());

                boolean sessionExists = sessionRepository
                        .findByInterviewerIdAndCandidateIdAndInterviewRoundId(
                                interviewer.getId(), candidate.getId(), roundId)
                        .isPresent();
                if (!sessionExists) {
                    InterviewSession session = new InterviewSession();
                    session.setInterviewer(interviewer);
                    session.setCandidate(candidate);
                    session.setInterviewRound(round);
                    session.setStatus(SessionStatus.PENDING);
                    sessionRepository.save(session);
                }
            }

            if (anyCreatedForCandidate) {
                assignedCandidates++;
                boolean updated = false;
                if (candidate.getStatus() == CandidateStatus.IMPORTED) {
                    candidate.setStatus(CandidateStatus.ASSIGNED);
                    updated = true;
                }
                if (candidate.getCurrentRound() == null || round.getRoundOrder() > candidate.getCurrentRound().getRoundOrder()) {
                    candidate.setCurrentRound(round);
                    updated = true;
                }
                if (updated) {
                    candidateRepository.save(candidate);
                }
            } else {
                skipped++;
            }
        }

        for (User interviewer : interviewers) {
            List<String> assignedNames = notifiedCandidatesByInterviewer.get(interviewer.getId());
            if (assignedNames != null && !assignedNames.isEmpty()) {
                notifyInterviewerAssigned(interviewer, hiringDrive, round, assignedNames);
            }
        }

        return Map.of(
                "assignedCandidates", assignedCandidates,
                "assignmentsCreated", assignmentsCreated,
                "skippedAlreadyAssigned", skipped
        );
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssignmentResponse> getAssignmentsForHiringDrive(UUID hiringDriveId) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyHiringDrive(hiringDriveId, company.getId());

        return assignmentRepository.findByHiringDriveIdOrderByCreatedAtDesc(hiringDriveId)
                .stream()
                .map(assignmentMapper::toAssignmentResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssignedCandidateResponse> getMyAssignedCandidates() {
        User currentUser = securityService.getCurrentUser();
        Company company = securityService.getCurrentUserCompany();

        return assignmentRepository
                .findByInterviewerIdAndHiringDrive_Company_IdOrderByCreatedAtDesc(
                        currentUser.getId(),
                        company.getId()
                )
                .stream()
                .map(assignmentMapper::toAssignedCandidateResponse)
                .toList();
    }

    @Override
    @Transactional
    public void removeAssignment(UUID hiringDriveId, UUID candidateId, UUID assignmentId) {
        Company company = securityService.getCurrentUserCompany();
        resolveCompanyHiringDrive(hiringDriveId, company.getId());

        InterviewerAssignment assignment = assignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));

        // Verify this assignment belongs to the given hiring drive and candidate
        if (!assignment.getHiringDrive().getId().equals(hiringDriveId) ||
                !assignment.getCandidate().getId().equals(candidateId)) {
            throw new ResourceNotFoundException("Assignment not found");
        }

        // Clean up any PENDING sessions for this interviewer+candidate in this drive
        List<InterviewSession> sessions = sessionRepository
                .findAllByInterviewerIdAndCandidateIdAndInterviewRound_HiringDriveId(
                        assignment.getInterviewer().getId(), candidateId, hiringDriveId);
        sessions.stream()
                .filter(s -> s.getStatus() == SessionStatus.PENDING)
                .forEach(sessionRepository::delete);

        assignmentRepository.delete(assignment);
    }

    // ── Private helpers ──────────────────────────────────────────────────────

    private void notifyInterviewerAssigned(User interviewer, HiringDrive drive, InterviewRound round, List<String> candidateNames) {
        if (interviewer.getEmail() == null || interviewer.getEmail().isBlank()) return;
        String scheduleLine = round.getScheduledAt() != null
                ? "\nSchedule: " + round.getScheduledAt().toString().replace("T", " ")
                : "";
        String modeLine = round.getDeliveryMode() != null
                ? "\nMode: " + round.getDeliveryMode().name()
                : "";
        String linkOrVenue = "";
        if (round.getMeetingLink() != null && !round.getMeetingLink().isBlank()) {
            linkOrVenue = "\nMeeting Link: " + round.getMeetingLink();
        } else if (round.getVenueAddress() != null && !round.getVenueAddress().isBlank()) {
            linkOrVenue = "\nVenue: " + round.getVenueAddress();
        }
        String candSummary = candidateNames.size() == 1
                ? "Candidate: " + candidateNames.get(0)
                : "Assigned Candidates (" + candidateNames.size() + "): " + String.join(", ", candidateNames);

        emailQueueService.enqueueHiringEmail(
                null,
                interviewer.getEmail(),
                interviewer.getFullName(),
                "Interview Assigned: " + round.getName() + " — " + drive.getTitle(),
                "Hi " + interviewer.getFullName() + ",\n\n" +
                        "You have been assigned to conduct interviews for \"" + drive.getTitle() + "\" (" + round.getName() + ").\n\n" +
                        candSummary + scheduleLine + modeLine + linkOrVenue +
                        "\n\nPlease log in to your Interviewer Workbench to review the Job Description, candidate profile, and start the session.\n\n" +
                        "Best regards,\n" + drive.getCompany().getName() + " Hiring Team"
        );
    }

    private HiringDrive resolveCompanyHiringDrive(UUID hiringDriveId, UUID companyId) {
        HiringDrive hiringDrive = hiringDriveRepository.findById(hiringDriveId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring drive not found"));

        if (!hiringDrive.getCompany().getId().equals(companyId)) {
            // Intentionally return 404 to avoid information leakage
            throw new ResourceNotFoundException("Hiring drive not found");
        }

        return hiringDrive;
    }

    private void validateHiringDriveIsActive(HiringDrive hiringDrive) {
        if (hiringDrive.getStatus() != HiringDriveStatus.ACTIVE) {
            throw new IllegalStateException(
                    "Assignments can only be created for ACTIVE hiring drives. " +
                            "Current status: " + hiringDrive.getStatus());
        }
    }

    private Candidate resolveHiringDriveCandidate(UUID candidateId, UUID hiringDriveId) {
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));

        if (!candidate.getHiringDrive().getId().equals(hiringDriveId)) {
            throw new ResourceNotFoundException("Candidate does not belong to the specified hiring drive");
        }

        return candidate;
    }

    private void validateInterviewerRole(User user, UUID interviewerId) {
        if (user.getRole() != Role.INTERVIEWER) {
            throw new IllegalArgumentException(
                    "User " + interviewerId + " does not have the INTERVIEWER role");
        }
    }

    private void validateInterviewerBelongsToCompany(User interviewer, UUID companyId, UUID interviewerId) {
        if (interviewer.getCompany() == null ||
                !interviewer.getCompany().getId().equals(companyId)) {
            throw new IllegalArgumentException(
                    "Interviewer " + interviewerId + " does not belong to the same company as the hiring drive");
        }
    }
}
