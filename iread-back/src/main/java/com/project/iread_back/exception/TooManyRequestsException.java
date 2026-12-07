package com.project.iread_back.exception;

import lombok.Getter;

import java.time.Duration;

/** Se superó un límite de uso (HTTP 429 con la cabecera Retry-After). */
@Getter
public class TooManyRequestsException extends RuntimeException {

    private final Duration retryAfter;

    public TooManyRequestsException(String message, Duration retryAfter) {
        super(message);
        this.retryAfter = retryAfter;
    }

    /** "30 segundos", "1 minuto", "5 minutos"... para el mensaje al usuario. */
    public static String describe(Duration wait) {
        long seconds = Math.max(1, wait.toSeconds());
        if (seconds < 60) {
            return seconds + (seconds == 1 ? " segundo" : " segundos");
        }
        long minutes = (seconds + 59) / 60;
        return minutes + (minutes == 1 ? " minuto" : " minutos");
    }
}
