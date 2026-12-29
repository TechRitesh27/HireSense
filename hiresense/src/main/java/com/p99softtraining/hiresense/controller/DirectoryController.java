package com.p99softtraining.hiresense.controller;

import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.service.DirectoryService;
import com.p99softtraining.hiresense.service.DirectoryService.Page;
import com.p99softtraining.hiresense.service.DirectoryService.Search;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class DirectoryController {
    private final DirectoryService directory;

    @GetMapping("/hiring-drives/{driveId}/rounds/{roundId}/decisions/page")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public DirectoryService.ReviewPage review(@PathVariable UUID driveId, @PathVariable UUID roundId,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="10") int size,
            @RequestParam(defaultValue="") String q, @RequestParam(defaultValue="ALL") String filter) {
        return directory.review(new Search(page,size,q), driveId, roundId, filter);
    }

    @GetMapping("/public/jobs")
    public Page<Map<String,Object>> jobs(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="12") int size, @RequestParam(defaultValue="") String q) {
        return directory.jobs(new Search(page,size,q),false);
    }

    @GetMapping("/candidate-portal/jobs")
    @PreAuthorize("hasRole('CANDIDATE')")
    public Page<Map<String,Object>> openJobs(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="12") int size, @RequestParam(defaultValue="") String q) {
        return directory.jobs(new Search(page,size,q),true);
    }

    @GetMapping("/candidate-portal/applications/page")
    @PreAuthorize("hasRole('CANDIDATE')")
    public Page<Map<String,Object>> applications(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="10") int size, @RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="") String filter) {
        return directory.applications(new Search(page,size,q),filter);
    }

    @GetMapping("/hiring-drives/{driveId}/candidates/page")
    @PreAuthorize("hasRole('COMPANY_ADMIN')")
    public Page<Map<String,Object>> candidates(@PathVariable UUID driveId, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="10") int size, @RequestParam(defaultValue="") String q,
            @RequestParam(required=false) CandidateStatus status, @RequestParam(required=false) Integer minimum,
            @RequestParam(defaultValue="true") boolean byMatch) {
        return directory.candidates(new Search(page,size,q),driveId,status,minimum,byMatch);
    }
}
