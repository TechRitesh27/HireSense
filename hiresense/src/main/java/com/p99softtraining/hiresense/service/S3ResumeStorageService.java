package com.p99softtraining.hiresense.service;

import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.IOException;
import java.util.UUID;

/**
 * Stores and retrieves uploaded candidate resumes in AWS S3.
 * Active when app.storage.type=s3 (STORAGE_TYPE=s3).
 */
@Service
@ConditionalOnProperty(name = "app.storage.type", havingValue = "s3")
public class S3ResumeStorageService implements ResumeStorageService {

    private final S3Client s3Client;
    private final String bucket;
    private final String prefix;

    public S3ResumeStorageService(
            @Value("${app.storage.s3.bucket:}") String bucket,
            @Value("${app.storage.s3.region:ap-south-1}") String region,
            @Value("${app.storage.s3.access-key:}") String accessKey,
            @Value("${app.storage.s3.secret-key:}") String secretKey,
            @Value("${app.storage.s3.prefix:resumes/}") String prefix
    ) {
        if (bucket == null || bucket.isBlank()) {
            throw new IllegalStateException("app.storage.s3.bucket (AWS_S3_BUCKET) must be set when STORAGE_TYPE=s3");
        }
        this.bucket = bucket.trim();
        String normalizedPrefix = (prefix == null ? "resumes/" : prefix.trim());
        if (!normalizedPrefix.isEmpty() && !normalizedPrefix.endsWith("/")) {
            normalizedPrefix += "/";
        }
        this.prefix = normalizedPrefix;

        var builder = S3Client.builder().region(Region.of(region.trim()));
        if (accessKey != null && !accessKey.isBlank() && secretKey != null && !secretKey.isBlank()) {
            builder.credentialsProvider(StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(accessKey.trim(), secretKey.trim())
            ));
        } else {
            builder.credentialsProvider(DefaultCredentialsProvider.create());
        }
        this.s3Client = builder.build();
    }

    @Override
    public String store(MultipartFile file) throws IOException {
        String ext = ResumeStorageService.validateAndDetectExtension(file);
        String storedName = UUID.randomUUID() + ext;
        String key = prefix + storedName;
        String contentType = ".pdf".equals(ext)
                ? "application/pdf"
                : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

        byte[] bytes = file.getBytes();
        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .contentType(contentType)
                        .build(),
                RequestBody.fromBytes(bytes)
        );
        return S3_URI_PREFIX + storedName;
    }

    @Override
    public byte[] loadByUri(String resumeUri) throws IOException {
        return loadByFilename(ResumeStorageService.extractFilename(resumeUri));
    }

    @Override
    public byte[] loadByFilename(String filename) throws IOException {
        ResumeStorageService.validateFilename(filename);
        String key = prefix + filename;
        try {
            return s3Client.getObjectAsBytes(
                    GetObjectRequest.builder().bucket(bucket).key(key).build()
            ).asByteArray();
        } catch (NoSuchKeyException e) {
            throw new IllegalArgumentException("Resume file not found in S3.", e);
        }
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
        String key = prefix + filename;
        s3Client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
        return true;
    }

    @PreDestroy
    public void close() {
        s3Client.close();
    }
}
