package com.p99softtraining.hiresense.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

/**
 * Stores and retrieves uploaded candidate resumes on local disk.
 * Active when app.storage.type=local (default).
 */
@Service
@ConditionalOnProperty(name = "app.storage.type", havingValue = "local", matchIfMissing = true)
public class LocalResumeStorageService implements ResumeStorageService {

    private final Path rootDir;

    public LocalResumeStorageService(@Value("${app.storage.resume-dir:./uploads/resumes}") String resumeDir) {
        this.rootDir = Paths.get(resumeDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootDir);
        } catch (IOException e) {
            throw new IllegalStateException("Could not initialize resume upload directory: " + this.rootDir, e);
        }
    }

    @Override
    public String store(MultipartFile file) throws IOException {
        String ext = ResumeStorageService.validateAndDetectExtension(file);
        String storedName = UUID.randomUUID() + ext;
        Path target = rootDir.resolve(storedName).normalize();
        if (!target.startsWith(rootDir)) {
            throw new IllegalArgumentException("Invalid file path.");
        }
        Files.write(target, file.getBytes());
        return LOCAL_URI_PREFIX + storedName;
    }

    @Override
    public byte[] loadByUri(String resumeUri) throws IOException {
        return loadByFilename(ResumeStorageService.extractFilename(resumeUri));
    }

    @Override
    public byte[] loadByFilename(String filename) throws IOException {
        ResumeStorageService.validateFilename(filename);
        Path target = rootDir.resolve(filename).normalize();
        if (!target.startsWith(rootDir) || !Files.exists(target)) {
            throw new IllegalArgumentException("Resume file not found.");
        }
        return Files.readAllBytes(target);
    }

    @Override
    public boolean deleteByUri(String resumeUri) throws IOException {
        if (!ResumeStorageService.isManagedUri(resumeUri)) {
            return false;
        }
        return deleteByFilename(ResumeStorageService.extractFilename(resumeUri));
    }

    @Override
    public boolean deleteByFilename(String filename) throws IOException {
        ResumeStorageService.validateFilename(filename);
        Path target = rootDir.resolve(filename).normalize();
        if (!target.startsWith(rootDir)) {
            throw new IllegalArgumentException("Invalid resume filename.");
        }
        return Files.deleteIfExists(target);
    }
}
