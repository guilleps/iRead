package com.project.iread_back.security;

import com.project.iread_back.exception.TooManyLoginAttemptsException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginAttemptServiceTest {

    private final MutableClock clock = new MutableClock(Instant.parse("2026-12-03T15:00:00Z"));
    private final LoginAttemptService service = new LoginAttemptService(clock);

    @Test
    void locksAfterTooManyFailuresAndUnlocksLater() {
        for (int i = 0; i < LoginAttemptService.MAX_FAILURES; i++) {
            service.loginFailed("Elena@Colegio.edu");
        }

        assertThatThrownBy(() -> service.ensureAllowed("elena@colegio.edu"))
                .isInstanceOf(TooManyLoginAttemptsException.class);

        clock.advance(LoginAttemptService.LOCK_DURATION.plusSeconds(1));
        assertThatCode(() -> service.ensureAllowed("elena@colegio.edu")).doesNotThrowAnyException();
    }

    @Test
    void successfulLoginResetsTheCounter() {
        for (int i = 0; i < LoginAttemptService.MAX_FAILURES - 1; i++) {
            service.loginFailed("elena@colegio.edu");
        }
        service.loginSucceeded("elena@colegio.edu");
        service.loginFailed("elena@colegio.edu");

        assertThatCode(() -> service.ensureAllowed("elena@colegio.edu")).doesNotThrowAnyException();
    }

    @Test
    void failuresOutsideTheWindowDoNotAccumulate() {
        for (int i = 0; i < LoginAttemptService.MAX_FAILURES - 1; i++) {
            service.loginFailed("elena@colegio.edu");
        }
        clock.advance(LoginAttemptService.WINDOW.plusSeconds(1));
        service.loginFailed("elena@colegio.edu");

        assertThatCode(() -> service.ensureAllowed("elena@colegio.edu")).doesNotThrowAnyException();
    }

    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
