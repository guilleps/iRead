package com.project.iread_back.mail;

import com.project.iread_back.config.AppMailProperties;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.nio.charset.StandardCharsets;

/** Envía los correos por SMTP con JavaMailSender (spring-boot-starter-mail). */
@Service
@RequiredArgsConstructor
public class SmtpEmailService implements EmailService {

    private final JavaMailSender mailSender;
    private final AppMailProperties properties;

    @Override
    public void sendAccountConfirmation(AccountConfirmationEmail email) {
        MimeMessage message = mailSender.createMimeMessage();
        try {
            // multipart: versión HTML y versión de texto plano para clientes sin HTML
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(properties.from());
            helper.setTo(email.to());
            helper.setSubject("Confirma tu cuenta de iRead");
            helper.setText(plainText(email), html(email));
        } catch (MessagingException e) {
            throw new MailPreparationException("No se pudo armar el correo de confirmación", e);
        }
        mailSender.send(message);
    }

    private static String plainText(AccountConfirmationEmail email) {
        return """
                Hola, %s:

                Gracias por registrarte en iRead. Para activar tu cuenta abre este enlace:

                %s

                El enlace vence en %d horas. Si no creaste esta cuenta, ignora este correo.

                El equipo de iRead
                """.formatted(email.teacherName(), email.confirmationLink(), email.validFor().toHours());
    }

    private static String html(AccountConfirmationEmail email) {
        String name = HtmlUtils.htmlEscape(email.teacherName());
        String link = HtmlUtils.htmlEscape(email.confirmationLink());
        return """
                <!DOCTYPE html>
                <html lang="es">
                <body style="margin:0;padding:24px;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">
                    <tr><td align="center">
                      <table role="presentation" width="100%%" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px">
                        <tr><td>
                          <h1 style="margin:0 0 16px;color:#0049ac;font-size:24px">¡Hola, %s!</h1>
                          <p style="margin:0 0 24px;line-height:1.5">Gracias por registrarte en iRead.
                            Confirma tu correo para activar tu cuenta y empezar a crear historias.</p>
                          <p style="margin:0 0 24px;text-align:center">
                            <a href="%s" style="display:inline-block;background:#fd7900;color:#ffffff;text-decoration:none;
                               font-weight:bold;padding:12px 28px;border-radius:999px">Confirmar mi cuenta</a>
                          </p>
                          <p style="margin:0 0 8px;font-size:13px;color:#6b7280">El enlace vence en %d horas.
                            Si el botón no funciona, copia esta dirección en tu navegador:</p>
                          <p style="margin:0 0 24px;font-size:13px;word-break:break-all"><a href="%s" style="color:#0049ac">%s</a></p>
                          <p style="margin:0;font-size:13px;color:#6b7280">Si no creaste esta cuenta, ignora este correo.</p>
                        </td></tr>
                      </table>
                    </td></tr>
                  </table>
                </body>
                </html>
                """.formatted(name, link, email.validFor().toHours(), link, link);
    }
}
