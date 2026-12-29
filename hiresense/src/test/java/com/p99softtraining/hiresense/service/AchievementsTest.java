package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.enums.RoundType;
import org.junit.jupiter.api.Test;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;

class AchievementsTest {
    @Test void progressCountsDistinctScoredRoundsAndDrives() {
        var goals = new Achievements();
        var drive = UUID.randomUUID();
        var round = UUID.randomUUID();
        goals.record(drive,round,RoundType.CODING,90);
        goals.record(drive,round,RoundType.CODING,97);
        goals.record(drive,UUID.randomUUID(),RoundType.CODING,89);
        assertThat(goals.goals(0)).noneMatch(g -> Boolean.TRUE.equals(g.get("earned")));
        goals.record(drive,UUID.randomUUID(),RoundType.CODING,91);
        assertThat(goals.goals(0)).filteredOn(g -> Boolean.TRUE.equals(g.get("earned")))
                .extracting(g -> g.get("code")).containsExactly("CODE");
    }
}
