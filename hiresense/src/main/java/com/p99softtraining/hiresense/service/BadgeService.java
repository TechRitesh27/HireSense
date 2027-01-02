package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.*;
import com.p99softtraining.hiresense.enums.*;
import jakarta.persistence.EntityManager;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;

@Service
@Transactional
@RequiredArgsConstructor
public class BadgeService {
    private final JdbcTemplate sql;
    private final EntityManager db;
    private final SecurityService security;
    private final PermissionService permissions;

    public record Request(@Size(max=180) String legalName, @Size(max=100) String jurisdiction,
                          @Size(max=100) String registration, boolean consent, UUID previousId) {}
    public record Decision(@NotBlank String action, @Size(max=500) String reason, String method,
                           boolean matched, boolean authority, LocalDate documentExpiry) {}
    public record Badge(String method, Instant checkedAt, Instant expiresAt) {}
    public record Review(UUID id, String companyName, String fullName, String email, String domain,
                         UUID domainToken, String legalName, String jurisdiction, String registration,
                         String status, String reason, Instant submittedAt, Badge badge, boolean appeal,
                         boolean canReview) {}
    public record Grant(UUID applicationId, String company, String title) {}
    public record Personal(String companyName, String fullName, String email, boolean confirmed, Review request,
                           List<Grant> sharedWith) {}

    private User owner() {
        User user = security.getCurrentUser();
        if (user.getAccountStatus()!=AccountStatus.ACTIVE) throw denied();
        if (user.getRole()==Role.CANDIDATE) return user;
        if (user.getRole()!=Role.COMPANY_ADMIN || user.getCompany()==null) throw denied();
        permissions.requirePermission(user, Permission.TEAM_MANAGE);
        return user;
    }

    private User reviewer() {
        User user = security.getCurrentUser();
        if ((user.getRole()!=Role.SUPER_ADMIN && user.getRole()!=Role.BADGE_REVIEWER) || !user.isEmailVerified()
                || user.getCompany()!=null || user.getAccountStatus()!=AccountStatus.ACTIVE)
            throw denied();
        return user;
    }

    private static AccessDeniedException denied() {
        return new AccessDeniedException("You cannot manage this check.");
    }

    private static Badge badge(ResultSet row) throws SQLException {
        return new Badge(row.getString("method"), row.getTimestamp("decided_at").toInstant(),
                row.getTimestamp("expires_at").toInstant());
    }

    private Review review(ResultSet row, UUID actor) throws SQLException {
        String status = row.getString("status");
        UUID prior = row.getObject("prior_reviewer",UUID.class);
        return new Review(row.getObject("id",UUID.class),row.getString("company_name"),
                row.getString("full_name"),row.getString("email"),row.getString("allowed_domain"),
                row.getObject("domain_token",UUID.class),row.getString("legal_name"),
                row.getString("jurisdiction"),row.getString("registration"),status,row.getString("reason"),
                row.getTimestamp("submitted_at").toInstant(),"APPROVED".equals(status) ? badge(row) : null,
                prior!=null, (!actor.equals(prior) || "APPROVED".equals(status)) && !actor.equals(row.getObject("applicant_id",UUID.class)));
    }

    private UUID companyId(User user) {
        return user.getRole()==Role.COMPANY_ADMIN ? user.getCompany().getId() : null;
    }

    private Review current(User user, boolean lock) {
        UUID company = companyId(user);
        String where = company==null ? "company_id is null and applicant_id=?" : "company_id=?";
        if (lock) sql.queryForList("select id from badge_requests where current_request and "+where+" for update",
                company==null ? user.getId() : company);
        return sql.query("select * from current_badge_requests where "+where,
                (row,i)->review(row,user.getId()),company==null ? user.getId() : company).stream().findFirst().orElse(null);
    }

    @Transactional(readOnly=true)
    public Personal mine() {
        User user = owner();
        Review review = current(user,false);
        List<Grant> grants = companyId(user)==null && review!=null && review.badge()!=null ?
                sql.query("""
                    select c.id,co.name,d.title from candidates c join hiring_drives d on d.id=c.hiring_drive_id
                    join companies co on co.id=d.company_id where c.identity_grant=? order by c.created_at desc
                    """,(rs,i)->new Grant(rs.getObject(1,UUID.class),rs.getString(2),rs.getString(3)),review.id()) : List.of();
        return new Personal(companyId(user)==null ? null : user.getCompany().getName(),user.getFullName(),
                user.getEmail(),user.isEmailVerified(),review,grants);
    }

    private void event(UUID request, User actor, String action, UUID application) {
        sql.update("insert into badge_events(request_id,actor_id,action,application_id) values(?,?,?,?)",
                request,actor.getId(),action,application);
    }

    public Personal submit(Request input) {
        User user = owner();
        if (!input.consent() || !user.isEmailVerified())
            throw new IllegalArgumentException("Confirm your email and agree to this check first.");
        UUID company = companyId(user);
        boolean business = company!=null;
        if (business && (blank(input.legalName()) || blank(input.registration()) || blank(input.jurisdiction())))
            throw new IllegalArgumentException("Enter the legal name, registration reference and jurisdiction.");
        // Serialize initial requests as well as replacements. Never reuse a prior consent or grant.
        sql.queryForObject("select id from users where id=? for update",UUID.class,user.getId());
        if (business) sql.queryForObject("select id from companies where id=? for update",UUID.class,company);
        Review previous = current(user,true);
        if (!Objects.equals(input.previousId(),previous==null ? null : previous.id())) throw stale();
        UUID prior = null;
        if (previous!=null) {
            if (Set.of("PENDING","APPROVED").contains(previous.status())) throw stale();
            if (Set.of("DECLINED","REVOKED").contains(previous.status())) {
                prior = sql.queryForObject("""
                        select case when exists (
                            select 1 from badge_events where request_id=b.id and action='DETAILS_CHANGED'
                        ) then null else reviewer_id end from badge_requests b where id=?
                        """,UUID.class,previous.id());
            } else if (previous.appeal()) {
                prior = sql.queryForObject("select prior_reviewer from badge_requests where id=?",UUID.class,previous.id());
            }
            sql.update("update badge_requests set current_request=false where id=?",previous.id());
        }
        UUID id = UUID.randomUUID();
        sql.update("""
            insert into badge_requests(id,applicant_id,company_id,legal_name,jurisdiction,registration,domain_token,prior_reviewer)
            values(?,?,?,?,?,?,?,?)
            """,id,user.getId(),company,business ? input.legalName().trim() : null,
                business ? input.jurisdiction().trim() : null,business ? input.registration().trim() : null,
                business && !blank(user.getCompany().getAllowedDomain()) ? UUID.randomUUID() : null,prior);
        event(id,user,"CONSENT_AND_SUBMIT",null);
        return mine();
    }

    private static boolean blank(String s) { return s==null || s.isBlank(); }
    private static IllegalArgumentException stale() {
        return new IllegalArgumentException("This request has changed. Refresh to see its latest status.");
    }

    public Personal withdraw(UUID id) {
        User user = owner();
        Review request = current(user,true);
        if (request==null || !request.id().equals(id) || !Set.of("PENDING","APPROVED").contains(request.status()))
            throw stale();
        sql.update("update badge_requests set state='WITHDRAWN' where id=?",id);
        event(id,user,"WITHDRAWN",null);
        return mine();
    }

    public DirectoryService.Page<Review> queue(String status, DirectoryService.Search search) {
        User actor = reviewer();
        if (!Set.of("PENDING","APPROVED","DECLINED","CHANGES","REVOKED","EXPIRED","WITHDRAWN").contains(status))
            throw new IllegalArgumentException("Select a review status.");
        String where = """
                 from current_badge_requests where status=? and
                 strpos(lower(concat_ws(' ', company_name, legal_name, full_name, email)), lower(?))>0
                """;
        if (actor.getRole()==Role.BADGE_REVIEWER) {
            if (!"PENDING".equals(status)) throw denied();
            where += " and prior_reviewer is not null";
        }
        long total = sql.queryForObject("select count(*)"+where,Long.class,status,search.q());
        int page = (int)Math.min(search.page(),Math.max(0,total-1)/search.size());
        var rows = sql.query("select *"+where+" order by submitted_at,id limit ? offset ?",
                (r,i)->review(r,actor.getId()),status,search.q(),search.size(),page*search.size());
        return new DirectoryService.Page<>(rows,total,page,search.size());
    }

    public void decide(UUID id, Decision decision) {
        User actor = reviewer();
        sql.queryForList("select id from badge_requests where id=? for update",id);
        Review request = sql.query("select * from current_badge_requests where id=?",
                (rs,i)->review(rs,actor.getId()),id).stream().findFirst().orElseThrow(BadgeService::stale);
        if (actor.getRole()==Role.BADGE_REVIEWER && (!request.appeal() || !"PENDING".equals(request.status())))
            throw denied();
        String action = decision.action();
        if (!request.canReview() || actor.getEmail().equalsIgnoreCase(request.email())) throw denied();
        if ("REVOKED".equals(action)) {
            if (!"APPROVED".equals(request.status())) throw stale();
        } else if (!"PENDING".equals(request.status()) || !Set.of("APPROVED","DECLINED","CHANGES").contains(action)) {
            throw stale();
        }
        if ("APPROVED".equals(action)) {
            boolean company = request.companyName()!=null;
            String method = decision.method();
            boolean validMethod = company ? "OFFICIAL_CONTACT".equals(method) ||
                    ("DNS".equals(method) && request.domainToken()!=null) : "LIVE_ID".equals(method);
            if (!validMethod || !decision.matched() || !decision.authority())
                throw new IllegalArgumentException("Complete both independent checks before approving.");
            LocalDate today = LocalDate.now(ZoneOffset.UTC);
            LocalDate end = today.plusYears(1);
            if (!company) {
                if (decision.documentExpiry()==null || !decision.documentExpiry().isAfter(today))
                    throw new IllegalArgumentException("Enter the future expiry date on the document.");
                if (decision.documentExpiry().isBefore(end)) end=decision.documentExpiry();
            }
            sql.update("""
                    update badge_requests set state='APPROVED',reviewer_id=?,method=?,reason=null,decided_at=now(),expires_at=?
                    where id=?
                    """,actor.getId(),method,end.atStartOfDay().atOffset(ZoneOffset.UTC),id);
        } else {
            if (blank(decision.reason())) throw new IllegalArgumentException("Explain what the applicant should do next.");
            String cleanReason = decision.reason().strip();
            int updated = sql.update("update badge_requests set state=?,reviewer_id=?,reason=?,decided_at=now() where id=?",
                    action,actor.getId(),cleanReason,id);
            if (updated != 1) throw stale();
        }
        event(id,actor,action,null);
    }

    @Transactional(readOnly=true)
    public Map<UUID,Badge> companies(Collection<UUID> ids) {
        Map<UUID,Badge> result = new HashMap<>();
        if (!ids.isEmpty()) new NamedParameterJdbcTemplate(sql).query("""
            select company_id,method,decided_at,expires_at from current_badge_requests
            where company_id in (:ids) and status='APPROVED'
            """,Map.of("ids",ids),row -> { result.put(row.getObject(1,UUID.class),badge(row)); });
        return result;
    }

    public void addCompanies(List<Map<String,Object>> items) {
        var badges = companies(items.stream().map(item -> (UUID)item.get("badgeCompany")).distinct().toList());
        items.forEach(item -> item.put("companyBadge",badges.get(item.remove("badgeCompany"))));
    }

    public Badge identity(User user) {
        db.flush();
        return sql.query("""
                select method,decided_at,expires_at from current_badge_requests
                where applicant_id=? and company_id is null and status='APPROVED'
                """,(r,i)->badge(r),user.getId()).stream().findFirst().orElse(null);
    }

    public void share(Candidate saved) {
        User user = owner();
        db.flush();
        Review request = current(user,true);
        if (companyId(user)!=null || request==null || request.badge()==null ||
                !request.fullName().equalsIgnoreCase(saved.getFullName().strip()) ||
                !request.email().equalsIgnoreCase(saved.getEmail()))
            throw new IllegalArgumentException("Use your verified name or turn off identity sharing before applying.");
        sql.update("update candidates set identity_grant=? where id=?",request.id(),saved.getId());
        event(request.id(),user,"SHARED",saved.getId());
    }

    public Personal unshare(UUID application) {
        User user = owner();
        Review request = current(user,true);
        if (companyId(user)!=null || request==null || sql.update(
                "update candidates set identity_grant=null where id=? and identity_grant=?",application,request.id())!=1)
            throw denied();
        event(request.id(),user,"UNSHARED",application);
        return mine();
    }

    @Transactional(readOnly=true)
    public Badge sharedIdentity(UUID application, UUID company) {
        return sql.query("""
                select b.method,b.decided_at,b.expires_at from candidates c
                join hiring_drives d on d.id=c.hiring_drive_id
                join current_badge_requests b on b.id=c.identity_grant
                where c.id=? and d.company_id=? and b.company_id is null and b.status='APPROVED'
                and lower(c.email)=lower(b.email) and lower(trim(c.full_name))=lower(b.full_name)
                """,(r,i)->badge(r),application,company).stream().findFirst().orElse(null);
    }
}
