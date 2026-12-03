package com.project.iread_back.security;

import com.project.iread_back.exception.TooManyLoginAttemptsException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Frena ataques de fuerza bruta: tras {@value #MAX_FAILURES} intentos fallidos con el mismo correo
 * dentro de la ventana, bloquea los inicios de sesión de ese correo durante {@link #LOCK_DURATION}.
 *
 * Guarda el estado en memoria: con varias instancias del servidor habría que llevarlo a Redis.
 */
@Service
public class LoginAttemptService {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);
    static final Duration LOCK_DURATION = Duration.ofMinutes(15);
    private static final int CLEANUP_THRESHOLD = 10_000;

    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptService(Clock clock) {
        this.clock = clock;
    }

    /** @throws TooManyLoginAttemptsException si el correo está bloqueado */
    public void ensureAllowed(String email) {
        Attempts current = attempts.get(key(email));
        Instant now = clock.instant();
        if (current != null && current.isLocked(now)) {
            throw new TooManyLoginAttemptsException(Duration.between(now, current.lockedUntil()));
        }
    }

    public void loginFailed(String email) {
        Instant now = clock.instant();
        attempts.compute(key(email), (k, current) -> {
            if (current == null || current.isExpired(now)) {
                return new Attempts(1, now, null);
            }
            int failures = current.failures() + 1;
            Instant lockedUntil = failures >= MAX_FAILURES ? now.plus(LOCK_DURATION) : null;
            return new Attempts(failures, current.firstFailure(), lockedUntil);
        });
        if (attempts.size() > CLEANUP_THRESHOLD) {
            attempts.values().removeIf(a -> a.isExpired(now));
        }
    }

    public void loginSucceeded(String email) {
        attempts.remove(key(email));
    }

    private static String key(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private record Attempts(int failures, Instant firstFailure, Instant lockedUntil) {

        boolean isLocked(Instant now) {
            return lockedUntil != null && now.isBefore(lockedUntil);
        }

        boolean isExpired(Instant now) {
            return !isLocked(now) && now.isAfter(firstFailure.plus(WINDOW));
        }
    }
}
