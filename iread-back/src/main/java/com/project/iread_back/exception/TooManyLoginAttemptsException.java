package com.project.iread_back.exception;

import lombok.Getter;

import java.time.Duration;

/** Demasiados intentos de inicio de sesión fallidos (HTTP 429). */
@Getter
public class TooManyLoginAttemptsException extends RuntimeException {

    private final Duration retryAfter;

    public TooManyLoginAttemptsException(Duration retryAfter) {
        super("Demasiados intentos fallidos. Inténtalo de nuevo en "
                + Math.max(1, retryAfter.toMinutes()) + " minuto(s).");
        this.retryAfter = retryAfter;
    }
}
