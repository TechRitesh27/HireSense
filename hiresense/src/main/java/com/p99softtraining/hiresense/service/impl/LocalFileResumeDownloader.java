package com.p99softtraining.hiresense.service.impl;

import com.p99softtraining.hiresense.exception.ResumeDownloadException;
import com.p99softtraining.hiresense.service.ResumeDownloader;
import com.p99softtraining.hiresense.service.ResumeStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * Strategy implementation for reading managed uploaded resumes (local://resumes/{filename} or s3://resumes/{filename})
 * during AI resume parsing.
 */
@Component
@Order(1)
@RequiredArgsConstructor
public class LocalFileResumeDownloader implements ResumeDownloader {

    private final ResumeStorageService storageService;

    @Override
    public boolean supports(String url) {
        return ResumeStorageService.isManagedUri(url);
    }

    @Override
    public byte[] download(String url) throws ResumeDownloadException {
        try {
            return storageService.loadByUri(url);
        } catch (IOException | IllegalArgumentException e) {
            throw new ResumeDownloadException("Failed to read uploaded resume: " + e.getMessage(), e);
        }
    }
}
