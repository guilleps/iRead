package com.project.iread_back.event;

import com.project.iread_back.config.AppMailProperties;
import com.project.iread_back.config.AsyncConfig;
import com.project.iread_back.mail.AccountConfirmationEmail;
import com.project.iread_back.mail.EmailService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.retry.RetryException;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Envía los correos de cuenta:
 * <ul>
 *   <li>solo después del commit (si el registro falla, no sale ningún correo);</li>
 *   <li>en segundo plano, en el grupo de hilos {@value AsyncConfig#MAIL_EXECUTOR} (la petición no espera al SMTP);</li>
 *   <li>con reintentos y espera creciente ante fallos temporales del servidor de correo.</li>
 * </ul>
 */
@Slf4j
@Component
public class AccountEmailListener {

    private final EmailService emailService;
    private final AppMailProperties properties;
    private final RetryTemplate retryTemplate;

    public AccountEmailListener(EmailService emailService, AppMailProperties properties) {
        this.emailService = emailService;
        this.properties = properties;
        AppMailProperties.Retry retry = properties.retry();
        // Solo se reintenta si el envío falló (conexión, servidor ocupado...). Un error de
        // credenciales o de armado del mensaje no se arregla reintentando.
        this.retryTemplate = new RetryTemplate(RetryPolicy.builder()
                .maxRetries(retry.maxRetries())
                .delay(retry.delay())
                .multiplier(retry.multiplier())
                .includes(MailSendException.class)
                .build());
    }

    @Async(AsyncConfig.MAIL_EXECUTOR)
    @TransactionalEventListener
    public void onAccountConfirmationRequested(AccountConfirmationRequestedEvent event) {
        String link = UriComponentsBuilder.fromUriString(properties.confirmationUrl())
                .queryParam("token", event.token())
                .build()
                .toUriString();
        AccountConfirmationEmail email = new AccountConfirmationEmail(event.email(), event.teacherName(), link,
                properties.confirmationValidity());
        try {
            retryTemplate.execute(() -> {
                emailService.sendAccountConfirmation(email);
                return null;
            });
            log.info("Correo de confirmación enviado a {}", event.email());
        } catch (RetryException e) {
            // El docente puede pedir otro enlace con /api/auth/resend-confirmation.
            log.error("No se pudo enviar el correo de confirmación a {}", event.email(), e.getCause());
        }
    }
}
