package com.project.iread_back.ratelimit;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimiterTest {

    private final RateLimiter limiter = new RateLimiter();
    private final RateLimitRule failures = RateLimitRule.of("access", HttpMethod.POST, "/api/student/access",
            RateLimitRule.Counts.FAILURES, new RateLimitProperties.Limit(2, Duration.ofMinutes(10)), "x");
    private final RateLimitRule all = RateLimitRule.of("register", HttpMethod.POST, "/api/auth/register",
            RateLimitRule.Counts.ALL, new RateLimitProperties.Limit(2, Duration.ofHours(1)), "x");

    @Test
    void consumesUntilTheLimitAndTellsHowLongToWait() {
        assertThat(limiter.tryConsume(all, "1.1.1.1")).isEmpty();
        assertThat(limiter.tryConsume(all, "1.1.1.1")).isEmpty();

        assertThat(limiter.tryConsume(all, "1.1.1.1")).hasValueSatisfying(wait ->
                // 2 por hora con recarga gradual: la siguiente unidad llega en ~30 min
                assertThat(wait).isBetween(Duration.ofMinutes(29), Duration.ofMinutes(30)));
        assertThat(limiter.tryConsume(all, "2.2.2.2")).isEmpty();
    }

    @Test
    void onlyRecordedFailuresBlock() {
        assertThat(limiter.blockedFor(failures, "1.1.1.1")).isEmpty();
        limiter.recordFailure(failures, "1.1.1.1");
        assertThat(limiter.blockedFor(failures, "1.1.1.1")).isEmpty();
        limiter.recordFailure(failures, "1.1.1.1");
        assertThat(limiter.blockedFor(failures, "1.1.1.1")).isPresent();
    }

    @Test
    void forgetsIpsThatAreNoLongerLimited() {
        limiter.blockedFor(failures, "1.1.1.1"); // solo consultar no crea contadores
        assertThat(limiter.trackedKeys()).isZero();

        limiter.recordFailure(failures, "1.1.1.1");
        limiter.evictIdle();
        assertThat(limiter.trackedKeys()).isEqualTo(1); // aún tiene un fallo pendiente
    }

    @Test
    void rulesMatchMethodAndPath() {
        RateLimitRule join = RateLimitRule.of("join", HttpMethod.POST, "/api/student/stories/{code}/attempts",
                RateLimitRule.Counts.ALL, new RateLimitProperties.Limit(1, Duration.ofMinutes(1)), "x");
        assertThat(join.matches("POST", "/api/student/stories/4829173/attempts")).isTrue();
        assertThat(join.matches("POST", "/api/student/stories/4829173/attempts/5/heartbeat")).isFalse();
        assertThat(join.matches("GET", "/api/student/stories/4829173/attempts")).isFalse();
    }
}
