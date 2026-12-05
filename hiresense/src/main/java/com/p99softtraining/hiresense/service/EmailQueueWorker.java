package com.p99softtraining.hiresense.service;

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

import java.time.LocalDateTime;
import java.util.List;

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

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${app.mail.from:noreply@hireflow.local}")
    private String fromAddress;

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
        boolean smtpConfigured = mailSender != null && mailHost != null && !mailHost.isBlank();

        for (EmailMessage msg : dueMessages) {
            msg.setStatus(EmailStatus.PROCESSING);
            emailMessageRepository.save(msg);

            if (!smtpConfigured) {
                log.warn("SMTP_HOST is not configured. Marking email [id={}] to={} as FAILED.",
                        msg.getId(), msg.getRecipientEmail());
                msg.setStatus(EmailStatus.FAILED);
                msg.setErrorMessage("SMTP_HOST is not configured in environment.");
                emailMessageRepository.save(msg);
                continue;
            }

            try {
                SimpleMailMessage mail = new SimpleMailMessage();
                mail.setFrom(fromAddress);
                mail.setTo(msg.getRecipientEmail());
                mail.setSubject(msg.getSubject());
                mail.setText(msg.getBody());

                mailSender.send(mail);

                msg.setStatus(EmailStatus.SENT);
                msg.setSentAt(LocalDateTime.now());
                msg.setErrorMessage(null);
                emailMessageRepository.save(msg);
                log.info("Sent queued email [id={}] to={}", msg.getId(), msg.getRecipientEmail());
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
}
