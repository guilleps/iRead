package com.project.iread_back.service.impl;

import com.project.iread_back.config.AppMailProperties;
import com.project.iread_back.entity.AccountToken;
import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.AccountTokenPurpose;
import com.project.iread_back.exception.InvalidAccountTokenException;
import com.project.iread_back.repository.AccountTokenRepository;
import com.project.iread_back.service.AccountTokenService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AccountTokenServiceImpl implements AccountTokenService {

    /** 32 bytes aleatorios = 256 bits: imposible de adivinar por fuerza bruta. */
    private static final int TOKEN_BYTES = 32;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AccountTokenRepository repository;
    private final AppMailProperties properties;
    private final Clock clock;

    @Override
    @Transactional
    public String issue(Teacher teacher, AccountTokenPurpose purpose) {
        // Solo vale el último enlace enviado. Se borran por id y no con un DELETE por rango:
        // en MySQL ese DELETE bloquea huecos del índice y, con varios registros a la vez, provoca deadlocks.
        List<AccountToken> previous = repository.findAllByTeacherIdAndPurposeAndUsedAtIsNull(teacher.getId(), purpose);
        if (!previous.isEmpty()) {
            repository.deleteAllInBatch(previous);
        }

        byte[] bytes = new byte[TOKEN_BYTES];
        RANDOM.nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        Instant now = clock.instant();
        repository.save(new AccountToken(teacher, purpose, hash(rawToken), now,
                now.plus(properties.confirmationValidity())));
        return rawToken;
    }

    @Override
    @Transactional(noRollbackFor = InvalidAccountTokenException.class)
    public Teacher consume(String rawToken, AccountTokenPurpose purpose) {
        AccountToken token = repository.findByTokenHashAndPurpose(hash(rawToken.trim()), purpose)
                .filter(t -> !t.isUsed())
                .orElseThrow(InvalidAccountTokenException::invalid);
        Instant now = clock.instant();
        if (token.isExpired(now)) {
            throw InvalidAccountTokenException.expired();
        }
        token.markUsed(now);
        return token.getTeacher();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Instant> lastIssuedAt(Long teacherId, AccountTokenPurpose purpose) {
        return repository.findTopByTeacherIdAndPurposeOrderByCreatedAtDesc(teacherId, purpose)
                .map(AccountToken::getCreatedAt);
    }

    static String hash(String rawToken) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 no está disponible", e);
        }
    }
}
