package com.p99softtraining.hiresense.service;

import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/**
 * Abstraction for storing, loading, and deleting uploaded candidate resumes.
 * Switchable between local disk ("local") and AWS S3 ("s3") via STORAGE_TYPE.
 */
public interface ResumeStorageService {

    long MAX_BYTES = 5L * 1024 * 1024; // 5 MB
    String LOCAL_URI_PREFIX = "local://resumes/";
    String S3_URI_PREFIX = "s3://resumes/";

    String store(MultipartFile file) throws IOException;

    byte[] loadByUri(String resumeUri) throws IOException;

    byte[] loadByFilename(String filename) throws IOException;

    boolean deleteByUri(String resumeUri) throws IOException;

    boolean deleteByFilename(String filename) throws IOException;

    static boolean isManagedUri(String uri) {
        return uri != null && (uri.startsWith(LOCAL_URI_PREFIX) || uri.startsWith(S3_URI_PREFIX));
    }

    static String extractFilename(String uri) {
        if (uri == null) {
            throw new IllegalArgumentException("Invalid resume URI.");
        }
        if (uri.startsWith(LOCAL_URI_PREFIX)) {
            return uri.substring(LOCAL_URI_PREFIX.length());
        }
        if (uri.startsWith(S3_URI_PREFIX)) {
            return uri.substring(S3_URI_PREFIX.length());
        }
        throw new IllegalArgumentException("Invalid resume URI.");
    }

    static String validateFilename(String filename) {
        if (filename == null || filename.isBlank() || filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new IllegalArgumentException("Invalid resume filename.");
        }
        return filename;
    }

    static String validateAndDetectExtension(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Resume file must not be empty.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Resume file must be 5 MB or smaller.");
        }
        byte[] bytes = file.getBytes();
        if (bytes.length >= 4 && bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46) {
            return ".pdf";
        }
        if (bytes.length >= 2 && bytes[0] == 0x50 && bytes[1] == 0x4B) {
            return ".docx";
        }
        String originalFilename = file.getOriginalFilename();
        if (originalFilename != null) {
            String lower = originalFilename.toLowerCase();
            if (lower.endsWith(".pdf")) return ".pdf";
            if (lower.endsWith(".docx")) return ".docx";
        }
        throw new IllegalArgumentException("Only PDF (.pdf) or Word (.docx) resumes are supported.");
    }
}
