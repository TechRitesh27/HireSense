package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.HiringDriveStatus;
import com.p99softtraining.hiresense.exception.ResourceNotFoundException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;
import jakarta.persistence.TypedQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;
import java.util.function.Function;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class DirectoryService {
    private final EntityManager db;
    private final SecurityService security;
    private final BadgeService badges;

    @Value("${app.timezone:Asia/Kolkata}")
    private String timezone;

    public record Page<T>(List<T> items, long total, int page, int size) {
        public <R> Page<R> map(Function<T,R> mapper) {
            return new Page<>(items.stream().map(mapper).toList(), total, page, size);
        }
    }

    public record Search(int page, int size, String q) {
        public Search {
            q = q == null ? "" : q.strip();
            if (q.length() > 120 || page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE)
                throw new IllegalArgumentException("Use a shorter search or a page size between 1 and 100.");
        }
    }

    // Query fragments come only from fixed server-side field lists. Bind all search values.
    private String matching(Search search, Map<String,Object> args, String... fields) {
        if (search.q().isEmpty()) return "";
        args.put("term", search.q().toLowerCase(Locale.ROOT));
        return " and (" + String.join(" or ", Arrays.stream(fields)
                .map(f -> "locate(:term, lower(" + f + ")) > 0").toList()) + ")";
    }

    private <T> Page<T> page(Search search, String columns, Class<T> type, String from,
                             String order, Map<String,Object> args) {
        var count = db.createQuery("select count(*) " + from, Long.class);
        args.forEach(count::setParameter);
        long total = count.getSingleResult();
        int index = (int) Math.min(search.page(), Math.max(0, total - 1) / search.size());
        if (total == 0) return new Page<>(List.of(), 0, 0, search.size());
        TypedQuery<T> query = db.createQuery("select " + columns + " " + from + " order by " + order, type);
        args.forEach(query::setParameter);
        return new Page<>(query.setFirstResult(index * search.size()).setMaxResults(search.size()).getResultList(),
                total, index, search.size());
    }

    private static Map<String,Object> fields(Tuple row) {
        Map<String,Object> item = new LinkedHashMap<>();
        row.getElements().forEach(f -> item.put(f.getAlias(), row.get(f)));
        return item;
    }

    public record ReviewPage(List<Map<String,Object>> items, long total, int page, int size, Map<String,Long> summary) {}

    public ReviewPage review(Search search, UUID drive, UUID round, String filter) {
        var args = new HashMap<String,Object>();
        args.put("company",security.getCurrentUserCompany().getId());
        args.put("drive",drive);
        args.put("round",round);
        var ordered = db.createQuery("""
                select r.id from InterviewRound r where r.hiringDrive.id = :drive
                  and r.hiringDrive.company.id = :company and r.deleted = false
                order by r.roundOrder, r.createdAt
                """,UUID.class).setParameter("drive",drive).setParameter("company",args.get("company")).getResultList();
        if (!ordered.contains(round)) throw new ResourceNotFoundException("This round could not be found.");

        // Same eligibility as RoundDecisionService.apply. An unassigned candidate starts in the first round.
        String current = ordered.getFirst().equals(round)
                ? "(c.currentRound.id = :round or c.currentRound is null)" : "c.currentRound.id = :round";
        String from = """
                from Candidate c left join EvaluationResult e on e.candidate = c
                  and e.interviewRound.id = :round and e.hiringDrive.id = :drive
                where c.hiringDrive.id = :drive and c.hiringDrive.company.id = :company
                """ + " and (e.id is not null or " + current + ")";
        String eligible = "(c.status not in (SELECTED, REJECTED) and " + current + ")";
        String state = "case when c.status = SELECTED then 'SELECTED' when c.status = REJECTED then 'REJECTED' "
                + "when " + current + " then case when e.totalScore is null then 'PENDING' else 'READY' end else 'MOVED' end";
        var counts = db.createQuery("select count(c), count(case when " + eligible + " and e.totalScore is not null then 1 end), "
                + "count(case when " + eligible + " and e.totalScore is null then 1 end) " + from, Object[].class);
        args.forEach(counts::setParameter);
        var totals = counts.getSingleResult();
        var summary = Map.of("all",(Long)totals[0], "ready",(Long)totals[1], "pending",(Long)totals[2]);
        from += switch (filter) {
            case "READY" -> " and " + eligible + " and e.totalScore is not null";
            case "PENDING" -> " and " + eligible + " and e.totalScore is null";
            case "DONE" -> " and (" + state + ") in ('SELECTED','REJECTED','MOVED')";
            case "ALL" -> "";
            default -> throw new IllegalArgumentException("Choose a valid decision filter.");
        };
        from += matching(search,args,"c.fullName","c.email");
        var result = page(search,"c.id as candidateId, c.fullName as fullName, c.email as email, e.totalScore as score, "
                + state + " as state",Tuple.class,from,"e.totalScore desc nulls last, c.createdAt desc, c.id",args)
                .map(DirectoryService::fields);
        return new ReviewPage(result.items(), result.total(), result.page(),result.size(),summary);
    }

    public Page<HiringDrive> drives(Search search, HiringDriveStatus status, UUID id) {
        var args = new HashMap<String,Object>();
        args.put("company", security.getCurrentUserCompany().getId());
        String from = "from HiringDrive d where d.company.id = :company";
        if (status != null) {
            from += " and d.status = :status";
            args.put("status", status);
        }
        if (id != null) {
            from += " and d.id = :id";
            args.put("id", id);
        }
        from += matching(search,args,"d.title","d.postTitle","d.location","d.requiredSkills");
        return page(search, "d", HiringDrive.class, from, "d.createdAt desc, d.id", args);
    }

    public Page<Map<String,Object>> jobs(Search search, boolean signedIn) {
        var args = new HashMap<String,Object>();
        args.put("active", HiringDriveStatus.ACTIVE);
        args.put("today", LocalDate.now(ZoneId.of(timezone)));
        String from = """
                from HiringDrive d join d.company co
                where d.status = :active and d.acceptingApplications = true and d.publicSlug is not null
                and (d.endDate is null or d.endDate >= :today)
                """ + (signedIn ? "" : " and d.publishedToBoard = true")
                + matching(search,args,"d.title","d.postTitle","co.name","d.location","d.requiredSkills");
        var jobs = page(search, """
                co.id as badgeCompany, d.id as hiringDriveId, d.title as title, d.postTitle as postTitle, co.name as companyName,
                d.publicSlug as publicSlug, d.location as location, d.salaryRange as salaryRange,
                d.employmentType as employmentType, d.experienceRange as experienceRange, d.endDate as endDate,
                d.requiredSkills as requiredSkills, substring(coalesce(nullif(d.postSummary,''), nullif(d.description,''),
                d.jobDescription),1,450) as postSummary
                """, Tuple.class, from, "d.createdAt desc, d.id", args).map(DirectoryService::fields);
        badges.addCompanies(jobs.items());
        if (signedIn && !jobs.items().isEmpty()) {
            var applied = db.createQuery("""
                    select c.hiringDrive.id from Candidate c where lower(c.email) = lower(:email)
                    and c.hiringDrive.id in :ids
                    """, UUID.class).setParameter("email",security.getCurrentUser().getEmail())
                    .setParameter("ids",jobs.items().stream().map(j -> j.get("hiringDriveId")).toList())
                    .getResultList();
            jobs.items().forEach(j -> j.put("alreadyApplied", applied.contains(j.get("hiringDriveId"))));
        }
        return jobs;
    }

    public Page<Map<String,Object>> candidates(Search search, UUID drive, CandidateStatus status, Integer minimum, boolean byMatch) {
        var args = new HashMap<String,Object>();
        args.put("drive",drive);
        args.put("company",security.getCurrentUserCompany().getId());
        String from = """
                from Candidate c left join CandidateProfile p on p.candidate = c left join c.currentRound r
                left join BgvCase b on b.candidate = c and b.hiringDrive = c.hiringDrive
                where c.hiringDrive.id = :drive and c.hiringDrive.company.id = :company
                """ + matching(search,args,"c.fullName","c.email","c.collegeName","c.currentCompany","c.currentRole","p.primarySkills","p.secondarySkills");
        if (status != null) {
            args.put("status",status);
            from += " and c.status = :status";
        }
        if (minimum != null) {
            if (minimum < 0 || minimum > 100) throw new IllegalArgumentException("Enter a score between 0 and 100.");
            args.put("minimum",minimum);
            from += " and p.jdMatchScore >= :minimum";
        }
        var people = page(search, """
                c.id as id, c.fullName as fullName, c.email as email, c.phone as phone, c.status as status, b.status as verificationStatus,
                c.collegeName as collegeName, c.degree as degree, c.branch as branch, c.graduationYear as graduationYear,
                c.currentRole as currentRole, c.currentCompany as currentCompany, c.experienceType as experienceType,
                c.experienceYears as experienceYears, c.resumeUrl as resumeUrl, c.eliminatedRoundName as eliminatedRoundName,
                r.name as currentRoundName, p.jdMatchScore as jdMatchScore, p.status as resumeProfileStatus
                """, Tuple.class, from, (byMatch ? "p.jdMatchScore desc nulls last, " : "") + "c.createdAt desc, c.id",args)
                .map(DirectoryService::fields);
        if (people.items().isEmpty()) return people;
        var byId = new HashMap<Object,Map<String,Object>>();
        people.items().forEach(item -> byId.put(item.get("id"), item));
        db.createQuery("""
                select e.candidate.id, r.name, e.totalScore from EvaluationResult e join e.interviewRound r
                where e.hiringDrive.id = :drive and e.candidate.id in :ids
                order by r.roundOrder desc, r.createdAt desc
                """, Object[].class).setParameter("drive",drive).setParameter("ids",byId.keySet()).getResultList()
                .forEach(row -> {
                    var person = byId.get(row[0]);
                    person.putIfAbsent("latestRoundName",row[1]);
                    person.putIfAbsent("latestRoundScore",row[2]);
                });
        return people;
    }

    public Page<Map<String,Object>> applications(Search search, String filter) {
        var args = new HashMap<String,Object>();
        args.put("email",security.getCurrentUser().getEmail());
        String from = """
                from Candidate c join c.hiringDrive d join d.company co left join c.currentRound currentStage
                where lower(c.email) = lower(:email)
                """ + matching(search,args,"d.title","d.postTitle","co.name","currentStage.name");
        if (!filter.isBlank()) {
            args.put("finished",List.of(CandidateStatus.REJECTED,CandidateStatus.SELECTED));
            from += switch (filter) {
                case "active" -> " and c.status not in :finished";
                case "finished" -> " and c.status in :finished";
                default -> throw new IllegalArgumentException("Choose a valid application filter.");
            };
        }
        var apps = page(search, """
                c.id as candidateId, d.id as hiringDriveId, coalesce(nullif(d.postTitle,''), d.title) as driveTitle,
                co.id as badgeCompany, co.name as companyName, c.status as status, c.decisionNotes as decisionNotes, c.createdAt as appliedAt,
                currentStage.id as currentRoundId
                """, Tuple.class, from, "c.createdAt desc, c.id", args).map(DirectoryService::fields);
        if (apps.items().isEmpty()) return apps;
        badges.addCompanies(apps.items());

        // One query for every schedule on this page. Never load test questions, answers or code submissions.
        var schedules = new HashMap<Object,List<Map<String,Object>>>();
        apps.items().forEach(app -> {
            List<Map<String,Object>> list = new ArrayList<>();
            schedules.put(app.get("candidateId"), list);
            app.put("rounds",list);
        });
        var rows = db.createQuery("""
                select c.id as candidateId, r.id as roundId, r.name as name, r.roundType as roundType,
                       r.deliveryMode as deliveryMode, r.scheduledAt as scheduledAt, r.meetingLink as meetingLink,
                       r.venueAddress as venueAddress, r.instructions as instructions, r.aiConducted as aiConducted,
                       ai.status as aiInterviewStatus, a.durationMinutes as durationMinutes, a.title as testTitle,
                       s.submittedAt as submittedAt, e.id as evaluationId
                from Candidate c join InterviewRound r on r.hiringDrive = c.hiringDrive
                left join c.currentRound cr
                left join RoundAssessment a on a.interviewRound = r
                left join AssessmentSubmission s on s.roundAssessment = a and s.candidate = c
                left join AiInterviewSession ai on ai.interviewRound = r and ai.candidate = c
                left join EvaluationResult e on e.interviewRound = r and e.candidate = c
                where c.id in :ids and r.deleted = false and c.status <> :rejected
                  and r.roundOrder <= coalesce(cr.roundOrder, (select min(rr.roundOrder) from InterviewRound rr
                    where rr.hiringDrive = c.hiringDrive and rr.deleted = false))
                order by r.roundOrder desc, r.createdAt desc, r.id
                """,Tuple.class).setParameter("ids",schedules.keySet()).setParameter("rejected",CandidateStatus.REJECTED)
                .getResultList();
        var zone = ZoneId.of(timezone);
        var now = LocalDateTime.now(zone);
        for (var row : rows) {
            var data = fields(row);
            data.put("evaluated",data.remove("evaluationId") != null);
            var start = row.get("scheduledAt",LocalDateTime.class);
            var duration = row.get("durationMinutes",Integer.class);
            if (start != null) data.put("scheduledAt",start.atZone(zone).toOffsetDateTime());
            if (duration != null) {
                var end = start == null ? null : start.plusMinutes(duration);
                data.put("windowStatus",start == null ? "OPEN" : now.isBefore(start) ? "UPCOMING" : now.isAfter(end) ? "CLOSED" : "OPEN");
                if (end != null) data.put("windowEndAt",end.atZone(zone).toOffsetDateTime());
            }
            schedules.get(data.remove("candidateId")).add(data);
        }
        return apps;
    }
}
