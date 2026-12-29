package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.dto.CareerDetails;
import com.p99softtraining.hiresense.dto.request.CandidateProfileUpdateRequest;
import com.p99softtraining.hiresense.dto.request.CreateCandidateRequest;
import com.p99softtraining.hiresense.enums.*;
import com.p99softtraining.hiresense.repository.CandidateRepository;
import com.p99softtraining.hiresense.service.DirectoryService.Search;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.when;

@SpringBootTest(properties="spring.ai.google.genai.api-key=test-key-not-real")
@Transactional
class DirectoryServiceTest {
    @Autowired EntityManager db;
    @Autowired VerificationService verification;
    @MockitoBean ActivityLogService activityLog;
    @Autowired DirectoryService directory;
    @Autowired CandidateRepository candidates;
    @MockitoBean SecurityService security;
    @MockitoBean ChatClient chat;

    @Autowired com.p99softtraining.hiresense.controller.CandidatePortalController portal;
    @Autowired jakarta.validation.Validator validator;

    @org.springframework.security.test.context.support.WithMockUser(roles="CANDIDATE")
    @Test void careerDetailsAreSharedOnlyWithTheChosenApplication() {
        String tag = UUID.randomUUID().toString();
        Company company = new Company();
        company.setName("Studio " + tag);
        company.setAddress("Pune");
        company.setEmail(tag + "@example.test");
        db.persist(company);
        var user = new User();
        user.setEmail("u" + tag + "@example.test");
        user.setRole(Role.CANDIDATE);
        user.setFullName("Demo User");
        user.setEmailVerified(true);
        db.persist(user);
        when(security.getCurrentUser()).thenReturn(user);
        var update = new CandidateProfileUpdateRequest();
        var details = new CareerDetails("  Developer  ","I build tools.",java.util.List.of("Java"," java ","React"),
                "Pune","Hybrid","Immediately","Built a dashboard","https://example.test","https://www.linkedin.com/in/demo");
        update.setCareer(details);
        assertThat(validator.validate(update)).isEmpty();
        var saved = portal.updateMyProfile(update).getBody();
        assertThat(saved).containsEntry("emailVerified",true);
        assertThat(details.skills()).containsExactly("Java","React");
        assertThat(details.targetRole()).isEqualTo("Developer");
        for (boolean share : new boolean[]{false,true}) {
            var drive = new HiringDrive();
            drive.setTitle("Developer");
            drive.setCompany(company);
            drive.setStatus(HiringDriveStatus.ACTIVE);
            drive.setPublicSlug(tag + share);
            drive.setStartDate(LocalDate.now().minusDays(1));
            drive.setEndDate(LocalDate.now().plusDays(3));
            db.persist(drive);
            var application = new CreateCandidateRequest();
            application.setFullName("Demo User");
            application.setPhone("1234567890");
            application.setResumeUrl("https://example.test/demo.pdf");
            if (share) application.setCareer(details);
            var id = portal.applyAuthenticated(drive.getPublicSlug(),application).getBody().getId();
            db.flush();
            db.clear();
            assertThat(candidates.findById(id).orElseThrow().getCareer()).isEqualTo(share ? details : null);
            assertThat(portal.getMyProfile().getBody()).containsEntry("career",details);
        }
        update.setCareer(new CareerDetails("New role","",null,"","","","","",""));
        portal.updateMyProfile(update);
        db.flush();
        db.clear();
        assertThat(candidates.findByEmailIgnoreCaseOrderByCreatedAtDesc(user.getEmail()))
                .extracting(Candidate::getCareer).containsExactlyInAnyOrder(null,details);
    }

    @Test void rejectsUnsafeCareerLinksAndInvalidAvailability() {
        var update = new CandidateProfileUpdateRequest();
        update.setCareer(new CareerDetails("","",null,"","Hybrid","Soon","","javascript:alert(1)","https://linkedin.com.example.test/in/a"));
        assertThat(validator.validate(update)).hasSize(2);
    }

    @Test void pagesAreScopedAndIncludeOnlyVisibleSchedules() throws Exception {
        String tag = UUID.randomUUID().toString();
        var company = new Company();
        company.setName("Studio " + tag);
        company.setAddress("Pune");
        company.setEmail(tag + "@example.test");
        db.persist(company);
        when(security.getCurrentUserCompany()).thenReturn(company);
        var user = new User();
        user.setEmail("A" + tag + "@example.test");
        when(security.getCurrentUser()).thenReturn(user);
        var drive = new HiringDrive();
        drive.setTitle("Designer");
        drive.setCompany(company);
        drive.setStatus(HiringDriveStatus.ACTIVE);
        drive.setPublishedToBoard(true);
        drive.setPublicSlug(tag);
        drive.setStartDate(LocalDate.now().minusDays(2));
        drive.setEndDate(LocalDate.now().plusDays(5));
        db.persist(drive);
        var stages = new java.util.ArrayList<InterviewRound>();
        for (int i = 1; i <= 2; i++) {
            var round = new InterviewRound();
            round.setHiringDrive(drive);
            round.setRoundOrder(i);
            round.setName("Stage " + i);
            round.setRoundType(RoundType.ASSESSMENT);
            round.setScheduledAt(LocalDateTime.now().plusDays(1));
            db.persist(round);
            stages.add(round);
            var test = new RoundAssessment();
            test.setInterviewRound(round);
            test.setTitle("Practice");
            test.setQuestionsJson("{}");
            db.persist(test);
        }
        for (String name : new String[]{"a","b","c"}) {
            var c = new Candidate();
            c.setHiringDrive(drive);
            c.setEmail(name + tag + "@example.test");
            c.setPhone("9876543210");
            c.setFullName("Applicant " + name);
            c.setStatus(CandidateStatus.IMPORTED);
            c.setResumeUrl("");
            db.persist(c);
            if ("a".equals(name)) {
                var score = new EvaluationResult();
                score.setCandidate(c);
                score.setHiringDrive(drive);
                score.setInterviewRound(stages.getFirst());
                score.setTotalScore(85.0);
                db.persist(score);
            }
            var profile = new CandidateProfile();
            profile.setCandidate(c);
            profile.setStatus(ProfileStatus.PARSED);
            profile.setJdMatchScore((int)name.charAt(0) - 10);
            db.persist(profile);
        }
        db.flush();
        db.clear();
        var search = new Search(0,1,tag.toUpperCase());
        assertThat(directory.jobs(search,false).total()).isEqualTo(1);
        assertThat(directory.jobs(search,true).items().getFirst()).containsEntry("alreadyApplied",true);
        var apps = directory.applications(search,"active");
        assertThat(apps.total()).isOne();
        assertThat(apps.items().getFirst().get("rounds").toString())
                .contains("Stage 1","UPCOMING").doesNotContain("Stage 2","questionsJson");
        assertThat(directory.applications(search,"finished").total()).isZero();
        assertThat(candidates.trackRecord(user.getEmail()).get("applications")).isEqualTo(1L);
        assertThat(directory.drives(new Search(0,10,"designer"),null,null).total()).isOne();
        var page = directory.candidates(new Search(1,1,"applicant"),drive.getId(),CandidateStatus.IMPORTED,88,true);
        assertThat(page.total()).isEqualTo(2);
        assertThat(page.items()).hasSize(1);
        assertThat(page.items().getFirst()).containsEntry("fullName","Applicant b");
        assertThat(directory.candidates(new Search(0,10,"%"),drive.getId(),null,null,true).items()).isEmpty();
        var first = directory.review(new Search(0,1,""),drive.getId(),stages.getFirst().getId(),"ALL");
        assertThat(first.summary()).containsEntry("all",3L).containsEntry("ready",1L).containsEntry("pending",2L);
        assertThat(first.items()).hasSize(1);
        assertThat(first.items().getFirst()).containsEntry("score",85.0).containsEntry("state","READY");
        assertThat(directory.review(search,drive.getId(),stages.getFirst().getId(),"READY").total()).isOne();
        assertThat(directory.review(new Search(0,1,"Applicant b"),drive.getId(),stages.getFirst().getId(),"PENDING").total()).isOne();
        assertThat(directory.review(search,drive.getId(),stages.getFirst().getId(),"DONE").total()).isZero();
        assertThat(directory.review(search,drive.getId(),stages.getLast().getId(),"ALL").total()).isZero();
        var unassigned = candidates.lockForScreening(drive.getId());
        assertThat(unassigned).extracting(row -> (Integer)row[1]).containsExactly(89,88);
        user.setRole(Role.COMPANY_ADMIN);
        var scope = verification.preview(drive.getId(),true);
        assertThat(scope.eligible()).isEqualTo(3);
        var types = java.util.Set.of(BgvCheckType.EDUCATION,BgvCheckType.IDENTITY_KYC);
        assertThat(verification.start(drive.getId(),new VerificationService.Batch(true,3,types))).isEqualTo(3);
        assertThat(verification.start(drive.getId(),new VerificationService.Batch(true,0,types))).isZero();
        assertThat(verification.preview(drive.getId(),true).existing()).isEqualTo(3);
        var checks = db.createQuery("from BgvCheck k where k.bgvCase.candidate.email = :email", BgvCheck.class)
                .setParameter("email","a"+tag+"@example.test").getResultList();
        assertThat(checks).hasSize(2);
        var check = checks.getFirst();
        var pdf = new org.springframework.mock.web.MockMultipartFile("file","proof.pdf","application/pdf","%PDF-example".getBytes());
        verification.upload(check.getId(),pdf,"");
        assertThat(verification.download(drive.getId(),check.getId()).bytes()).isEqualTo(pdf.getBytes());
        assertThat(check.getStatus()).isEqualTo(BgvCheckStatus.SUBMITTED);
        var other = new Company();
        other.setId(UUID.randomUUID());
        when(security.getCurrentUserCompany()).thenReturn(other);
        assertThat(directory.candidates(search,drive.getId(),null,null,false).items()).isEmpty();
        assertThatThrownBy(() -> verification.download(drive.getId(),check.getId()))
                .isInstanceOf(com.p99softtraining.hiresense.exception.ResourceNotFoundException.class);
    }

    @Test void rejectsInvalidPageBounds() {
        assertThatIllegalArgumentException().isThrownBy(() -> new Search(-1,10,""));
        assertThatIllegalArgumentException().isThrownBy(() -> new Search(0,101,""));
    }
}
