package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.entity.Candidate;
import com.p99softtraining.hiresense.entity.EmailMessage;
import com.p99softtraining.hiresense.entity.HiringDrive;
import com.p99softtraining.hiresense.entity.User;
import com.p99softtraining.hiresense.enums.CandidateStatus;
import com.p99softtraining.hiresense.enums.EmailStatus;
import com.p99softtraining.hiresense.repository.EmailMessageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailQueueService {

    private final EmailMessageRepository emailMessageRepository;

    @Value("${app.hiring-emails.enabled:true}")
    private boolean hiringEmailsEnabled;

    @Transactional
    public EmailMessage enqueueHiringEmail(
            UUID companyId,
            String recipientEmail,
            String recipientName,
            String subject,
            String body
    ) {
        if (!hiringEmailsEnabled) {
            log.info("Skipped hiring process email (HIRING_EMAILS_ENABLED=false) to={} subject='{}'", recipientEmail, subject);
            return null;
        }
        return enqueue(companyId, recipientEmail, recipientName, subject, body);
    }

    @Transactional
    public EmailMessage enqueue(
            UUID companyId,
            String recipientEmail,
            String recipientName,
            String subject,
            String body
    ) {
        EmailMessage msg = new EmailMessage();
        msg.setCompanyId(companyId);
        msg.setRecipientEmail(recipientEmail);
        msg.setRecipientName(recipientName);
        msg.setSubject(subject);
        msg.setBody(body);
        msg.setStatus(EmailStatus.PENDING);
        msg.setRetryCount(0);
        msg.setMaxRetries(3);
        msg.setNextRetryAt(LocalDateTime.now());

        EmailMessage saved = emailMessageRepository.save(msg);
        log.info("Enqueued email [id={}] to={} subject='{}'", saved.getId(), recipientEmail, subject);
        return saved;
    }

    @Transactional
    public EmailMessage enqueueCandidateDecisionEmail(Candidate candidate, CandidateStatus status, String decisionNotes) {
        if (status != CandidateStatus.SELECTED && status != CandidateStatus.REJECTED) {
            return null;
        }
        if (!hiringEmailsEnabled) {
            log.info("Skipped hiring decision email (HIRING_EMAILS_ENABLED=false) to={} status={}",
                    candidate.getEmail(), status);
            return null;
        }

        HiringDrive drive = candidate.getHiringDrive();
        String companyName = drive.getCompany().getName();
        String driveTitle = drive.getTitle();
        String candidateName = candidate.getFullName();

        String subject;
        String body;

        if (status == CandidateStatus.SELECTED) {
            subject = String.format("Congratulations! Next steps for %s at %s", driveTitle, companyName);
            body = String.format(
                    "Hi %s,%n%n" +
                    "We are pleased to inform you that you have been SELECTED for %s at %s.%n%n" +
                    "%s" +
                    "Our recruitment team will reach out shortly with the next steps.%n%n" +
                    "Best regards,%n%s Hiring Team",
                    candidateName,
                    driveTitle,
                    companyName,
                    (decisionNotes != null && !decisionNotes.isBlank())
                            ? "Feedback / Notes: " + decisionNotes.trim() + "\n\n"
                            : "",
                    companyName
            );
        } else {
            subject = String.format("Update on your application for %s at %s", driveTitle, companyName);
            body = String.format(
                    "Hi %s,%n%n" +
                    "Thank you for taking the time to interview for %s at %s.%n%n" +
                    "After careful consideration, we will not be moving forward with your application at this time.%n%n" +
                    "%s" +
                    "We appreciate your interest and wish you the very best in your career.%n%n" +
                    "Best regards,%n%s Hiring Team",
                    candidateName,
                    driveTitle,
                    companyName,
                    (decisionNotes != null && !decisionNotes.isBlank())
                            ? "Feedback / Notes: " + decisionNotes.trim() + "\n\n"
                            : "",
                    companyName
            );
        }

        return enqueue(
                drive.getCompany().getId(),
                candidate.getEmail(),
                candidateName,
                subject,
                body
        );
    }

    @Transactional
    public void enqueueAccountInviteEmail(User user, String frontendUrl) {
        String companyName = user.getCompany() != null ? user.getCompany().getName() : "HireFlow";
        String activationLink = String.format("%s/activate-account?token=%s&email=%s",
                frontendUrl, user.getInviteToken(), java.net.URLEncoder.encode(user.getEmail(), java.nio.charset.StandardCharsets.UTF_8));

        String subject = String.format("You're invited to %s on HireFlow — Activate your account", companyName);
        String body = String.format(
                "Hi %s,%n%n" +
                "You have been invited to join %s on HireFlow as a %s.%n%n" +
                "To verify your email and set your password, click the link below:%n" +
                "%s%n%n" +
                "Or enter this 6-digit verification OTP on the activation page:%n" +
                "OTP Code: %s%n%n" +
                "This invite and OTP expire in 24 hours.%n%n" +
                "Best regards,%nHireFlow Security Team",
                user.getFullName(),
                companyName,
                user.getRole().name().replace("_", " "),
                activationLink,
                user.getOtpCode()
        );

        enqueue(
                user.getCompany() != null ? user.getCompany().getId() : null,
                user.getEmail(),
                user.getFullName(),
                subject,
                body
        );
    }

    @Transactional
    public void enqueueOtpEmail(User user) {
        String subject = "Your HireFlow Verification OTP";
        String body = String.format(
                "Hi %s,%n%n" +
                "Your 6-digit HireFlow verification OTP is: %s%n%n" +
                "This code expires in 15 minutes.%n%n" +
                "Best regards,%nHireFlow Security Team",
                user.getFullName(),
                user.getOtpCode()
        );

        enqueue(
                user.getCompany() != null ? user.getCompany().getId() : null,
                user.getEmail(),
                user.getFullName(),
                subject,
                body
        );
    }

    @Transactional
    public void enqueuePasswordResetOtpEmail(User user) {
        String subject = "HireFlow — Password Reset OTP";
        String body = String.format(
                "Hi %s,%n%n" +
                "We received a request to reset your HireFlow account password.%n%n" +
                "Your 6-digit password reset OTP is: %s%n%n" +
                "This code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.%n%n" +
                "Best regards,%nHireFlow Security Team",
                user.getFullName(),
                user.getOtpCode()
        );

        enqueue(
                user.getCompany() != null ? user.getCompany().getId() : null,
                user.getEmail(),
                user.getFullName(),
                subject,
                body
        );
    }
}
