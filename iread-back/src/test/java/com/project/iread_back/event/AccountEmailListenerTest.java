package com.project.iread_back.event;

import com.project.iread_back.config.AppMailProperties;
import com.project.iread_back.mail.AccountConfirmationEmail;
import com.project.iread_back.mail.EmailService;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class AccountEmailListenerTest {

    private static final AppMailProperties PROPERTIES = new AppMailProperties(
            "iRead <no-reply@iread.local>", "http://localhost:4200/auth/confirm", Duration.ofHours(24),
            Duration.ofMinutes(1), new AppMailProperties.Retry(3, Duration.ofMillis(10), 2));

    private static final AccountConfirmationRequestedEvent EVENT =
            new AccountConfirmationRequestedEvent("elena@colegio.edu", "Elena", "abc_123-XYZ");

    @Test
    void buildsTheConfirmationLinkWithTheToken() {
        List<AccountConfirmationEmail> sent = new ArrayList<>();
        new AccountEmailListener(sent::add, PROPERTIES).onAccountConfirmationRequested(EVENT);

        assertThat(sent).singleElement().satisfies(email -> {
            assertThat(email.to()).isEqualTo("elena@colegio.edu");
            assertThat(email.confirmationLink()).isEqualTo("http://localhost:4200/auth/confirm?token=abc_123-XYZ");
            assertThat(email.validFor()).isEqualTo(Duration.ofHours(24));
        });
    }

    @Test
    void retriesTemporaryFailuresUntilItWorks() {
        AtomicInteger calls = new AtomicInteger();
        EmailService flaky = email -> {
            if (calls.incrementAndGet() < 3) {
                throw new MailSendException("SMTP ocupado");
            }
        };

        new AccountEmailListener(flaky, PROPERTIES).onAccountConfirmationRequested(EVENT);

        assertThat(calls).hasValue(3);
    }

    @Test
    void givesUpAfterTheMaximumRetriesWithoutThrowing() {
        AtomicInteger calls = new AtomicInteger();
        EmailService down = email -> {
            calls.incrementAndGet();
            throw new MailSendException("SMTP caído");
        };

        new AccountEmailListener(down, PROPERTIES).onAccountConfirmationRequested(EVENT);

        assertThat(calls).hasValue(4); // 1 intento + 3 reintentos
    }

    @Test
    void doesNotRetryWrongCredentials() {
        AtomicInteger calls = new AtomicInteger();
        EmailService badCredentials = email -> {
            calls.incrementAndGet();
            throw new MailAuthenticationException("Credenciales SMTP inválidas");
        };

        new AccountEmailListener(badCredentials, PROPERTIES).onAccountConfirmationRequested(EVENT);

        assertThat(calls).hasValue(1);
    }
}
