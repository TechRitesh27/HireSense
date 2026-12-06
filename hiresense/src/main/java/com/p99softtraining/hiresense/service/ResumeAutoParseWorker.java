package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.repository.CandidateRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class ResumeAutoParseWorker {

    private final CandidateRepository candidateRepository;
    private final ResumeIntelligenceService resumeIntelligenceService;

    @Scheduled(fixedDelay = 30000, initialDelay = 5000)
    public void processPendingResumes() {
        List<UUID> pendingIds = candidateRepository.findCandidateIdsPendingAutoParse();
        if (pendingIds.isEmpty()) {
            return;
        }
        int limit = Math.min(10, pendingIds.size());
        log.info("Auto-parsing {} pending candidate resume(s)...", limit);
        for (int i = 0; i < limit; i++) {
            resumeIntelligenceService.parseResumeInternal(pendingIds.get(i));
        }
    }
}
