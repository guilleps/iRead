package com.project.iread_back.service;

import com.project.iread_back.config.AppMailProperties;
import com.project.iread_back.entity.AccountToken;
import com.project.iread_back.entity.Role;
import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.AccountTokenPurpose;
import com.project.iread_back.enumeration.RoleName;
import com.project.iread_back.exception.InvalidAccountTokenException;
import com.project.iread_back.repository.AccountTokenRepository;
import com.project.iread_back.service.impl.AccountTokenServiceImpl;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AccountTokenServiceImplTest {

    private static final Instant NOW = Instant.parse("2026-12-03T15:00:00Z");
    private static final AccountTokenPurpose PURPOSE = AccountTokenPurpose.EMAIL_CONFIRMATION;
    private static final AppMailProperties PROPERTIES = new AppMailProperties("iRead <a@b.c>", "http://x/confirm",
            Duration.ofHours(24), Duration.ofMinutes(1), null);

    private final AccountTokenRepository repository = mock(AccountTokenRepository.class);
    private final Teacher teacher = Teacher.register("Elena", "Pérez", "elena@colegio.edu", "hash", false,
            new Role(RoleName.USER));

    @Test
    void issueStoresOnlyTheHashAndInvalidatesPreviousLinks() {
        String raw = service(NOW).issue(teacher, PURPOSE);

        ArgumentCaptor<AccountToken> saved = ArgumentCaptor.forClass(AccountToken.class);
        verify(repository).findAllByTeacherIdAndPurposeAndUsedAtIsNull(teacher.getId(), PURPOSE);
        verify(repository).save(saved.capture());
        assertThat(raw).hasSizeGreaterThanOrEqualTo(43);
        assertThat(saved.getValue().getTokenHash()).hasSize(64).isNotEqualTo(raw);
        assertThat(saved.getValue().getExpiresAt()).isEqualTo(NOW.plus(Duration.ofHours(24)));
    }

    @Test
    void expiredLinkIsRejected() {
        AccountToken token = new AccountToken(teacher, PURPOSE, "h", NOW, NOW.plus(Duration.ofHours(24)));
        when(repository.findByTokenHashAndPurpose(anyString(), eq(PURPOSE))).thenReturn(Optional.of(token));

        assertThatThrownBy(() -> service(NOW.plus(Duration.ofHours(25))).consume("raw", PURPOSE))
                .isInstanceOf(InvalidAccountTokenException.class)
                .satisfies(e -> assertThat(((InvalidAccountTokenException) e).isExpired()).isTrue());
    }

    @Test
    void validLinkIsMarkedAsUsed() {
        AccountToken token = new AccountToken(teacher, PURPOSE, "h", NOW, NOW.plus(Duration.ofHours(24)));
        when(repository.findByTokenHashAndPurpose(anyString(), any())).thenReturn(Optional.of(token));

        assertThat(service(NOW.plusSeconds(60)).consume("raw", PURPOSE)).isSameAs(teacher);
        assertThat(token.isUsed()).isTrue();
    }

    private AccountTokenServiceImpl service(Instant now) {
        return new AccountTokenServiceImpl(repository, PROPERTIES, Clock.fixed(now, ZoneOffset.UTC));
    }
}
