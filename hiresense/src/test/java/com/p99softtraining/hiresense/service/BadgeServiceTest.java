package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.enums.*;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.when;

@SpringBootTest(properties="spring.ai.google.genai.api-key=test-key-not-real")
@Transactional
class BadgeServiceTest {
    @Autowired EntityManager db;
    @Autowired JdbcTemplate sql;
    @Autowired BadgeService badges;
    @Autowired DirectoryService directory;
    @MockitoBean ActivityLogService activityLog;
    @MockitoBean SecurityService security;
    @MockitoBean ChatClient chat;

    @Autowired com.p99softtraining.hiresense.controller.BadgeReviewerController staff;
    @MockitoBean EmailQueueService emails;

    @Test
    @org.springframework.security.test.context.support.WithMockUser(roles="SUPER_ADMIN")
    void invitedReviewersAreRestrictedToAppeals() {
        var admin = account(Role.SUPER_ADMIN,null);
        var person = account(Role.CANDIDATE,null);
        as(admin);
        String address = UUID.randomUUID()+"@example.test";
        staff.invite(new com.p99softtraining.hiresense.controller.BadgeReviewerController.Invitation("Appeals team",address));
        var invite = staff.list().stream().filter(r->r.email().equals(address)).findFirst().orElseThrow();
        var worker = db.find(User.class,invite.id());
        as(worker);
        var search = new DirectoryService.Search(0,10,person.getEmail());
        assertThatThrownBy(()->badges.queue("PENDING",search)).isInstanceOf(AccessDeniedException.class);
        worker.setEmailVerified(true);
        worker.setAccountStatus(AccountStatus.ACTIVE);
        db.flush();
        as(person);
        var original = badges.submit(new BadgeService.Request(null,null,null,true,null)).request();
        as(worker);
        assertThat(badges.queue("PENDING",search).items()).isEmpty();
        assertThatThrownBy(()->badges.decide(original.id(),approve("LIVE_ID"))).isInstanceOf(AccessDeniedException.class);
        as(admin);
        badges.decide(original.id(),new BadgeService.Decision("DECLINED","Check the spelling.",null,false,false,null));
        as(person);
        var appeal = badges.submit(new BadgeService.Request(null,null,null,true,original.id())).request();
        as(worker);
        assertThat(badges.queue("PENDING",search).items()).hasSize(1);
        badges.decide(appeal.id(),approve("LIVE_ID"));
        assertThatThrownBy(()->badges.queue("APPROVED",search)).isInstanceOf(AccessDeniedException.class);
        as(admin);
        badges.decide(appeal.id(),new BadgeService.Decision("REVOKED","Ownership changed",null,false,false,null));
        staff.disable(worker.getId());
        as(worker);
        assertThatThrownBy(()->badges.queue("PENDING",search)).isInstanceOf(AccessDeniedException.class);
    }

    User account(Role role, Company company) {
        User user = new User();
        user.setFullName("Demo User");
        user.setEmail(UUID.randomUUID()+"@example.test");
        user.setRole(role);
        user.setEmailVerified(true);
        user.setCompany(company);
        db.persist(user);
        db.flush();
        return user;
    }

    Company business() {
        Company co = new Company();
        co.setName("Studio "+UUID.randomUUID());
        co.setAddress("Pune");
        co.setEmail(UUID.randomUUID()+"@example.test");
        co.setAllowedDomain("example.test");
        db.persist(co);
        return co;
    }

    HiringDrive drive(Company co) {
        HiringDrive drive = new HiringDrive();
        drive.setCompany(co);
        drive.setTitle("Developer");
        drive.setStatus(HiringDriveStatus.ACTIVE);
        drive.setPublishedToBoard(true);
        drive.setAcceptingApplications(true);
        drive.setPublicSlug(UUID.randomUUID().toString());
        drive.setStartDate(LocalDate.now());
        drive.setEndDate(LocalDate.now().plusDays(3));
        db.persist(drive);
        db.flush();
        return drive;
    }

    void as(User user) { when(security.getCurrentUser()).thenReturn(user); }

    BadgeService.Decision approve(String method) {
        return new BadgeService.Decision("APPROVED",null,method,true,true,LocalDate.now().plusMonths(3));
    }

    @Test void independentCompanyReviewAndInvalidation() {
        var co = business();
        drive(co);
        User admin = account(Role.COMPANY_ADMIN,co);
        User reviewer = account(Role.SUPER_ADMIN,null);
        as(admin);
        var input = new BadgeService.Request("Example Ltd","India","ABC",true,null);
        var pending = badges.submit(input).request();
        assertThat(pending.domainToken()).isNotNull();
        assertThatThrownBy(()->badges.submit(input)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(()->badges.decide(pending.id(),approve("DNS"))).isInstanceOf(AccessDeniedException.class);
        assertThat(badges.companies(List.of(co.getId()))).isEmpty();
        as(reviewer);
        assertThat(badges.queue("PENDING",new DirectoryService.Search(0,10,co.getName())).total()).isOne();
        assertThatThrownBy(()->badges.decide(pending.id(),approve("LIVE_ID"))).isInstanceOf(IllegalArgumentException.class);
        badges.decide(pending.id(),approve("DNS"));
        assertThatThrownBy(()->badges.decide(pending.id(),approve("DNS"))).isInstanceOf(IllegalArgumentException.class);
        var job = directory.jobs(new DirectoryService.Search(0,10,co.getName()),false).items().getFirst();
        assertThat(job.get("companyBadge")).isInstanceOf(BadgeService.Badge.class);
        assertThat(job).doesNotContainKeys("badgeCompany","registration","domainToken","email");
        co.setName("A different business");
        db.flush();
        assertThat(badges.companies(List.of(co.getId()))).isEmpty();
        as(admin);
        assertThat(badges.mine().request().status()).isEqualTo("REVOKED");
    }

    @Test void appealNeedsDifferentReviewerAndRespectsExpiry() {
        var user = account(Role.CANDIDATE,null);
        var reviewer = account(Role.SUPER_ADMIN,null);
        as(user);
        assertThatThrownBy(()->badges.submit(new BadgeService.Request(null,null,null,false,null)))
                .isInstanceOf(IllegalArgumentException.class);
        var first = badges.submit(new BadgeService.Request(null,null,null,true,null)).request();
        as(reviewer);
        badges.decide(first.id(),new BadgeService.Decision("DECLINED","Check the spelling.",null,false,false,null));
        as(user);
        var next = badges.submit(new BadgeService.Request(null,null,null,true,first.id())).request();
        assertThat(next.appeal()).isTrue();
        as(reviewer);
        assertThatThrownBy(()->badges.decide(next.id(),approve("LIVE_ID"))).isInstanceOf(AccessDeniedException.class);
        as(account(Role.SUPER_ADMIN,null));
        badges.decide(next.id(),approve("LIVE_ID"));
        sql.update("update badge_requests set decided_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=?",next.id());
        as(user);
        assertThat(badges.mine().request().status()).isEqualTo("EXPIRED");
        assertThat(badges.identity(user)).isNull();
    }

    @Test void identityRequiresExplicitApplicationGrantAndMatchingName() {
        var user = account(Role.CANDIDATE,null);
        var reviewer = account(Role.SUPER_ADMIN,null);
        var co = business();
        var application = new Candidate();
        application.setHiringDrive(drive(co));
        application.setFullName("Another Person");
        application.setStatus(CandidateStatus.IMPORTED);
        application.setPhone("1234567890");
        application.setEmail(user.getEmail());
        application.setResumeUrl("https://example.test/resume");
        db.persist(application);
        db.flush();
        UUID id = application.getId();
        as(user);
        var pending = badges.submit(new BadgeService.Request(null,null,null,true,null)).request();
        as(reviewer);
        badges.decide(pending.id(),approve("LIVE_ID"));
        as(user);
        assertThat(badges.identity(user)).isNotNull();
        assertThat(badges.sharedIdentity(id,co.getId())).isNull();
        assertThatThrownBy(()->badges.share(application)).isInstanceOf(IllegalArgumentException.class);
        application.setFullName(user.getFullName());
        badges.share(application);
        assertThat(badges.mine().sharedWith()).hasSize(1);
        assertThat(badges.sharedIdentity(id,UUID.randomUUID())).isNull();
        assertThat(badges.sharedIdentity(id,co.getId())).isNotNull();
        badges.unshare(id);
        assertThat(badges.sharedIdentity(id,co.getId())).isNull();
        badges.share(application);
        badges.withdraw(pending.id());
        assertThat(badges.sharedIdentity(id,co.getId())).isNull();
        var again = badges.submit(new BadgeService.Request(null,null,null,true,pending.id())).request();
        as(reviewer);
        badges.decide(again.id(),approve("LIVE_ID"));
        as(user);
        assertThat(badges.sharedIdentity(id,co.getId())).isNull();
        user.setFullName("New Name");
        assertThat(badges.identity(user)).isNull();
    }
}
