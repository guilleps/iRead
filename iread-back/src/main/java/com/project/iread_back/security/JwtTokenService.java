package com.project.iread_back.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.exceptions.TokenExpiredException;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.project.iread_back.enumeration.RoleName;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

/**
 * Tokens JWT firmados con HMAC-SHA256 (com.auth0:java-jwt).
 * El sujeto es el id del docente (no cambia aunque cambie su correo).
 */
@Service
public class JwtTokenService implements TokenService {

    private static final String CLAIM_EMAIL = "email";
    private static final String CLAIM_ROLE = "role";
    /** Tolerancia ante relojes levemente desfasados entre servidores. */
    private static final long LEEWAY_SECONDS = 5;

    private final JwtProperties properties;
    private final Clock clock;
    private final Algorithm algorithm;
    private final JWTVerifier verifier;

    public JwtTokenService(JwtProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
        this.algorithm = Algorithm.HMAC256(properties.secret());
        this.verifier = ((JWTVerifier.BaseVerification) JWT.require(algorithm)
                .withIssuer(properties.issuer())
                .withClaimPresence(CLAIM_EMAIL)
                .withClaimPresence(CLAIM_ROLE)
                .acceptLeeway(LEEWAY_SECONDS))
                .build(clock);
    }

    @Override
    public IssuedToken issue(AuthenticatedTeacher teacher) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(properties.expiration());
        String token = JWT.create()
                .withIssuer(properties.issuer())
                .withSubject(teacher.id().toString())
                .withClaim(CLAIM_EMAIL, teacher.email())
                .withClaim(CLAIM_ROLE, teacher.role().name())
                .withIssuedAt(now)
                .withNotBefore(now)
                .withExpiresAt(expiresAt)
                .withJWTId(UUID.randomUUID().toString())
                .sign(algorithm);
        return new IssuedToken(token, expiresAt);
    }

    @Override
    public AuthenticatedTeacher verify(String token) {
        try {
            DecodedJWT jwt = verifier.verify(token);
            return new AuthenticatedTeacher(
                    Long.valueOf(jwt.getSubject()),
                    jwt.getClaim(CLAIM_EMAIL).asString(),
                    RoleName.valueOf(jwt.getClaim(CLAIM_ROLE).asString()));
        } catch (TokenExpiredException e) {
            throw new InvalidTokenException("Tu sesión expiró. Inicia sesión de nuevo.");
        } catch (JWTVerificationException | IllegalArgumentException e) {
            // IllegalArgumentException: sujeto no numérico o rol desconocido
            throw new InvalidTokenException("El token de acceso no es válido.");
        }
    }
}
