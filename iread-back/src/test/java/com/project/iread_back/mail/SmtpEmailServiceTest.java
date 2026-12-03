package com.project.iread_back.mail;

import com.project.iread_back.config.AppMailProperties;
import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SmtpEmailServiceTest {

    @Test
    void sendsHtmlAndPlainTextWithTheEscapedNameAndTheLink() throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        AppMailProperties properties = new AppMailProperties("iRead <no-reply@iread.local>",
                "http://localhost:4200/auth/confirm", Duration.ofHours(24), Duration.ofMinutes(1), null);
        String link = "http://localhost:4200/auth/confirm?token=abc";

        new SmtpEmailService(sender, properties).sendAccountConfirmation(
                new AccountConfirmationEmail("elena@colegio.edu", "<b>Elena</b>", link, Duration.ofHours(24)));

        ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(captor.capture());
        MimeMessage message = captor.getValue();
        message.saveChanges();

        assertThat(message.getSubject()).isEqualTo("Confirma tu cuenta de iRead");
        assertThat(((InternetAddress) message.getFrom()[0]).getPersonal()).isEqualTo("iRead");
        assertThat(message.getAllRecipients()[0].toString()).isEqualTo("elena@colegio.edu");

        List<String> texts = new ArrayList<>();
        collectTexts(message, texts);
        assertThat(texts).hasSize(2);
        assertThat(texts).allSatisfy(text -> assertThat(text).contains(link).contains("24 horas"));
        assertThat(texts).anySatisfy(html -> assertThat(html).contains("&lt;b&gt;Elena&lt;/b&gt;"));
    }

    private static void collectTexts(Part part, List<String> texts) throws Exception {
        if (part.isMimeType("text/*")) {
            texts.add((String) part.getContent());
        } else if (part.isMimeType("multipart/*")) {
            Multipart multipart = (Multipart) part.getContent();
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart child = multipart.getBodyPart(i);
                collectTexts(child, texts);
            }
        }
    }
}
