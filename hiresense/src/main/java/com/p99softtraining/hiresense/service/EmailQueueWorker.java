package com.p99softtraining.hiresense.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.p99softtraining.hiresense.entity.EmailMessage;
import com.p99softtraining.hiresense.enums.EmailStatus;
import com.p99softtraining.hiresense.repository.EmailMessageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Background worker that drains the PostgreSQL-backed email_queue using simple SMTP
 * with exponential backoff retries.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EmailQueueWorker {

    private final EmailMessageRepository emailMessageRepository;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${app.mail.from:noreply@hireflow.local}")
    private String fromAddress;

    @Value("${app.mail.brevo.api-key:}")
    private String brevoApiKey;

    @Value("${app.mail.brevo.sender-name:HireFlow}")
    private String brevoSenderName;

    @Scheduled(fixedDelay = 5000)
    public void processQueue() {
        List<EmailMessage> dueMessages = emailMessageRepository
                .findTop20ByStatusAndNextRetryAtLessThanEqualOrderByCreatedAtAsc(
                        EmailStatus.PENDING,
                        LocalDateTime.now()
                );

        if (dueMessages.isEmpty()) {
            return;
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        boolean brevoConfigured = brevoApiKey != null && !brevoApiKey.isBlank();
        boolean smtpConfigured = mailSender != null && mailHost != null && !mailHost.isBlank();

        for (EmailMessage msg : dueMessages) {
            msg.setStatus(EmailStatus.PROCESSING);
            emailMessageRepository.save(msg);

            if (!brevoConfigured && !smtpConfigured) {
                log.warn("Neither BREVO_API_KEY nor SMTP_HOST is configured. Marking email [id={}] to={} as FAILED.",
                        msg.getId(), msg.getRecipientEmail());
                msg.setStatus(EmailStatus.FAILED);
                msg.setErrorMessage("Neither BREVO_API_KEY nor SMTP_HOST is configured in environment.");
                emailMessageRepository.save(msg);
                continue;
            }

            try {
                if (brevoConfigured) {
                    sendViaBrevo(msg);
                } else {
                    SimpleMailMessage mail = new SimpleMailMessage();
                    mail.setFrom(fromAddress);
                    mail.setTo(msg.getRecipientEmail());
                    mail.setSubject(msg.getSubject());
                    mail.setText(msg.getBody());

                    mailSender.send(mail);
                }

                msg.setStatus(EmailStatus.SENT);
                msg.setSentAt(LocalDateTime.now());
                msg.setErrorMessage(null);
                emailMessageRepository.save(msg);
                log.info("Sent queued email [id={}] via {} to={}",
                        msg.getId(), brevoConfigured ? "Brevo HTTPS" : "SMTP", msg.getRecipientEmail());
            } catch (Exception ex) {
                int nextRetry = msg.getRetryCount() + 1;
                msg.setRetryCount(nextRetry);
                String err = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
                msg.setErrorMessage(err.length() > 1000 ? err.substring(0, 1000) : err);

                if (nextRetry >= msg.getMaxRetries()) {
                    msg.setStatus(EmailStatus.FAILED);
                    log.error("Email [id={}] to={} permanently FAILED after {} retries: {}",
                            msg.getId(), msg.getRecipientEmail(), nextRetry, err);
                } else {
                    long backoffSeconds = 30L * (1L << (nextRetry - 1)); // 30s, 60s, 120s
                    msg.setStatus(EmailStatus.PENDING);
                    msg.setNextRetryAt(LocalDateTime.now().plusSeconds(backoffSeconds));
                    log.warn("Email [id={}] to={} failed (attempt {}/{}). Retrying in {}s.",
                            msg.getId(), msg.getRecipientEmail(), nextRetry, msg.getMaxRetries(), backoffSeconds);
                }
                emailMessageRepository.save(msg);
            }
        }
    }

    private void sendViaBrevo(EmailMessage msg) throws Exception {
        if (fromAddress == null || fromAddress.isBlank() || fromAddress.endsWith(".local")) {
            log.warn("SMTP_FROM is '{}'; Brevo requires a verified sender email (e.g. your verified Gmail).", fromAddress);
        }

        Map<String, Object> sender = new LinkedHashMap<>();
        sender.put("name", (brevoSenderName != null && !brevoSenderName.isBlank()) ? brevoSenderName : "HireFlow");
        sender.put("email", fromAddress);

        Map<String, Object> recipient = new LinkedHashMap<>();
        recipient.put("email", msg.getRecipientEmail());
        if (msg.getRecipientName() != null && !msg.getRecipientName().isBlank()) {
            recipient.put("name", msg.getRecipientName());
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("sender", sender);
        body.put("to", List.of(recipient));
        body.put("subject", msg.getSubject());
        body.put("textContent", msg.getBody());

        String json = objectMapper.writeValueAsString(body);
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.brevo.com/v3/smtp/email"))
                .timeout(Duration.ofSeconds(15))
                .header("api-key", brevoApiKey.trim())
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("Brevo API returned HTTP " + response.statusCode() + ": " + response.body());
        }
    }
}
