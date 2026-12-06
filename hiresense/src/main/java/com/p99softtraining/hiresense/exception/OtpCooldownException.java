package com.p99softtraining.hiresense.exception;

import lombok.Getter;

@Getter
public class OtpCooldownException extends RuntimeException {

    private final long resendAfterSeconds;

    public OtpCooldownException(String message, long resendAfterSeconds) {
        super(message);
        this.resendAfterSeconds = resendAfterSeconds;
    }
}
