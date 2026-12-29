package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.Permission;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import com.p99softtraining.hiresense.repository.*;
import com.p99softtraining.hiresense.service.RoundDecisionService.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class RoundDecisionServiceTest {
    final SecurityService security = mock(SecurityService.class);
    final PermissionService permissions = mock(PermissionService.class);
    final HiringDriveRepository drives = mock(HiringDriveRepository.class);
    final InterviewRoundRepository rounds = mock(InterviewRoundRepository.class);
    final CandidateRepository people = mock(CandidateRepository.class);
    final EvaluationResultRepository results = mock(EvaluationResultRepository.class);
    final EmailQueueService emails = mock(EmailQueueService.class);
    final RoundDecisionService service = new RoundDecisionService(security, permissions, drives, rounds, people, results, emails);
    final HiringDrive drive = new HiringDrive();
    final InterviewRound first = new InterviewRound(), last = new InterviewRound();
    final Candidate a = new Candidate(), b = new Candidate();
    final EvaluationResult high = new EvaluationResult(), low = new EvaluationResult();
    final UUID id = UUID.randomUUID(), round = UUID.randomUUID();

    @BeforeEach void setup() {
        var company = new Company();
        company.setId(UUID.randomUUID());
        drive.setCompany(company);
        drive.setId(id);
        first.setId(round);
        first.setRoundOrder(1);
        last.setId(UUID.randomUUID());
        last.setRoundOrder(2);
        when(security.getCurrentUserCompany()).thenReturn(company);
        when(drives.findById(id)).thenReturn(Optional.of(drive));
        when(rounds.findByHiringDriveIdOrderByRoundOrderAscCreatedAtAsc(id)).thenReturn(List.of(first, last));
        for (var c : List.of(a, b)) {
            c.setId(UUID.randomUUID());
            c.setStatus(CandidateStatus.INTERVIEW_COMPLETED);
            c.setHiringDrive(drive);
            c.setEmail(c.getId() + "@example.test");
        }
        high.setCandidate(a);
        high.setTotalScore(85.0);
        low.setCandidate(b);
        low.setTotalScore(35.0);
        when(people.lockForDecisions(eq(id), anyList())).thenReturn(List.of(a,b));
        when(results.lockForDecisions(eq(id), any(), anyList())).thenReturn(List.of(high,low));
    }

    Batch batch() {
        return new Batch(last.getId(), List.of(new Choice(a.getId(),85.0,Action.ADVANCE),
                new Choice(b.getId(),35.0,Action.REJECT)), true);
    }

    @Test void missingScoreRemainsPending() {
        when(people.findByHiringDriveIdOrderByCreatedAtDesc(id)).thenReturn(List.of(a,b));
        when(results.findByHiringDriveIdAndInterviewRoundIdOrderByTotalScoreDesc(id,round)).thenReturn(List.of(high));
        assertThat(service.review(id, round)).extracting(Row::state).containsExactly("READY","PENDING");
        when(results.lockForDecisions(eq(id), any(), anyList())).thenReturn(List.of(high));
        assertThatThrownBy(() -> service.apply(id, round, batch())).isInstanceOf(IllegalStateException.class);
        assertThat(a.getCurrentRound()).isNull();
        verifyNoInteractions(emails);
    }

    @Test void savesReviewedChoicesAndCannotReplay() {
        when(emails.enqueueHiringEmail(any(),any(),any(),any(),any())).thenReturn(new EmailMessage());
        assertThat(service.apply(id, round, batch())).containsEntry("updated",2).containsEntry("queued",1);
        assertThat(a.getCurrentRound()).isSameAs(last);
        assertThat(high.isShortlisted()).isTrue();
        assertThat(b.getStatus()).isEqualTo(CandidateStatus.REJECTED);
        assertThat(b.getEliminatedRoundId()).isEqualTo(round);
        assertThatThrownBy(() -> service.apply(id, round, batch())).isInstanceOf(IllegalStateException.class);
        verify(emails,times(1)).enqueueCandidateDecisionEmail(b,CandidateStatus.REJECTED,null);
    }

    @Test void finalSelectionAndSilentUpdate() {
        a.setCurrentRound(last);
        b.setCurrentRound(last);
        service.apply(id, last.getId(), new Batch(null,List.of(new Choice(a.getId(),85.0,Action.SELECT),
                new Choice(b.getId(),35.0,Action.REJECT)),false));
        assertThat(a.getStatus()).isEqualTo(CandidateStatus.SELECTED);
        verifyNoInteractions(emails);
    }

    @Test void rejectsChangedScoresStatusesAndDestination() {
        low.setTotalScore(45.0);
        assertThatThrownBy(() -> service.apply(id, round, batch())).isInstanceOf(IllegalStateException.class);
        low.setTotalScore(35.0);
        b.setStatus(CandidateStatus.SELECTED);
        assertThatThrownBy(() -> service.apply(id, round, batch())).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service.apply(id, round, new Batch(null,batch().choices(),false)))
                .isInstanceOf(IllegalStateException.class);
        assertThat(a.getCurrentRound()).isNull();
        verifyNoInteractions(emails);
    }

    @Test void invitesOnlyCurrentCandidatesAndCountsQueuedMail() {
        var service = new com.p99softtraining.hiresense.service.impl.InterviewRoundServiceImpl(
                rounds, drives, people, results, emails, security, mock(AiInterviewSessionRepository.class));
        first.setHiringDrive(drive);
        first.setName("Screening");
        first.setRoundType(com.p99softtraining.hiresense.enums.RoundType.ASSESSMENT);
        b.setCurrentRound(last);
        when(rounds.findById(round)).thenReturn(Optional.of(first));
        when(people.findAwaitingParticipation(id,round)).thenReturn(List.of(a,b));
        assertThat(service.inviteCandidatesToRound(id,round)).isZero();
        when(emails.enqueueHiringEmail(eq(drive.getCompany().getId()),eq(a.getEmail()),any(),any(),any()))
                .thenReturn(new EmailMessage());
        assertThat(service.inviteCandidatesToRound(id,round)).isOne();
        verify(emails,never()).enqueueHiringEmail(any(),eq(b.getEmail()),any(),any(),any());
        a.setStatus(CandidateStatus.SELECTED);
        assertThat(service.inviteCandidatesToRound(id,round)).isZero();
    }

    @Test void checksTenantAndPermission() {
        assertThatThrownBy(() -> service.review(UUID.randomUUID(),round)).isInstanceOf(ResourceNotFoundException.class);
        doThrow(new AccessDeniedException("denied")).when(permissions).requirePermission(any(),eq(Permission.RANKINGS_DECIDE));
        assertThatThrownBy(() -> service.apply(id,round,batch())).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(emails);
    }
}
