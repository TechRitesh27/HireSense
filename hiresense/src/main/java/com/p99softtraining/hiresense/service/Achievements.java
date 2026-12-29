package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.enums.RoundType;
import java.util.*;

final class Achievements {
    private final Set<UUID> rounds = new HashSet<>();
    private final Set<UUID> drives = new HashSet<>();
    private int coding, assessment, interviews, strong;

    void record(UUID drive, UUID round, RoundType kind, double score) {
        if (round == null || !Double.isFinite(score) || score > 100 || score < 80 || !rounds.add(round)) return;
        drives.add(drive);
        strong++;
        if (kind == RoundType.CODING && score >= 90) coding++;
        if (kind == RoundType.ASSESSMENT && score >= 90) assessment++;
        if ((kind == RoundType.TECHNICAL || kind == RoundType.HR || kind == RoundType.AI_INTERVIEW)
                && score >= 85) interviews++;
    }

    List<Map<String,Object>> goals(int skills) {
        return List.of(
            goal("CODE","Code precision","Score 90% or higher in two coding rounds.",coding,2,"warning"),
            goal("ASSESSMENT_ACE","Test mastery","Score 90% or higher in three assessments.",assessment,3,"primary"),
            goal("INTERVIEW_PRO","Interview standout","Score at least 85% in three interviews.",interviews,3,"success"),
            goal("CONSISTENT","Consistent performer","Reach 80% in five different rounds.",strong,5,"primary"),
            goal("MULTI_DRIVE","Proven across roles","Reach 80% or higher in three hiring drives.",drives.size(),3,"warning"),
            goal("SKILL_MASTER","Skill depth","Earn four strong interview answers in each of two skills.",skills,2,"success")
        );
    }

    private Map<String,Object> goal(String code,String title,String description,int progress,int target,String tier) {
        return Map.of("code",code,"title",title,"description",description,"tier",tier,"progress",progress,
                "target",target,"earned",progress >= target);
    }
}
