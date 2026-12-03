package com.project.iread_back.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.project.iread_back.enumeration.RoleName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTokenServiceTest {

    private static final String SECRET = "secreto-de-pruebas-de-al-menos-32-bytes-para-hmac";
    private static final Instant NOW = Instant.parse("2026-12-03T15:00:00Z");
    private static final AuthenticatedTeacher ELENA = new AuthenticatedTeacher(7L, "elena@colegio.edu", RoleName.USER);

    private final JwtProperties properties = new JwtProperties(SECRET, "iread-back", Duration.ofHours(2));

    @Test
    void issuedTokenIsVerifiedBackToTheSameTeacher() {
        JwtTokenService service = service(NOW);

        IssuedToken token = service.issue(ELENA);

        assertThat(token.expiresAt()).isEqualTo(NOW.plus(Duration.ofHours(2)));
        assertThat(service.verify(token.value())).isEqualTo(ELENA);
        assertThat(JWT.decode(token.value()).getSubject()).isEqualTo("7");
    }

    @Test
    void expiredTokenIsRejectedWithAClearMessage() {
        String token = service(NOW).issue(ELENA).value();

        assertThatThrownBy(() -> service(NOW.plus(Duration.ofHours(3))).verify(token))
                .isInstanceOf(InvalidTokenException.class)
                .hasMessageContaining("expiró");
    }

    @Test
    void tokenSignedWithAnotherSecretIsRejected() {
        String forged = JWT.create().withIssuer("iread-back").withSubject("7")
                .withClaim("email", "elena@colegio.edu").withClaim("role", "ADMIN")
                .withExpiresAt(NOW.plusSeconds(600))
                .sign(Algorithm.HMAC256("otro-secreto-de-al-menos-32-bytes-xxxxxxx"));

        assertThatThrownBy(() -> service(NOW).verify(forged)).isInstanceOf(InvalidTokenException.class);
    }

    @Test
    void tokenFromAnotherIssuerIsRejected() {
        JwtTokenService other = new JwtTokenService(new JwtProperties(SECRET, "otra-app", Duration.ofHours(1)), clock(NOW));

        assertThatThrownBy(() -> service(NOW).verify(other.issue(ELENA).value()))
                .isInstanceOf(InvalidTokenException.class);
    }

    @Test
    void garbageIsRejected() {
        assertThatThrownBy(() -> service(NOW).verify("no-es-un-jwt")).isInstanceOf(InvalidTokenException.class);
    }

    @Test
    void shortSecretFailsAtStartup() {
        assertThatThrownBy(() -> new JwtProperties("corto", "iread-back", Duration.ofHours(1)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 bytes");
    }

    private JwtTokenService service(Instant now) {
        return new JwtTokenService(properties, clock(now));
    }

    private static Clock clock(Instant now) {
        return Clock.fixed(now, ZoneOffset.UTC);
    }
}
