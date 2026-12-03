package com.project.iread_back.support;

import com.project.iread_back.mail.AccountConfirmationEmail;
import com.project.iread_back.mail.EmailService;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Reemplaza al SMTP en los tests: guarda el último correo enviado a cada dirección. */
public class RecordingEmailService implements EmailService {

    private final Map<String, AccountConfirmationEmail> confirmations = new ConcurrentHashMap<>();

    @Override
    public void sendAccountConfirmation(AccountConfirmationEmail email) {
        confirmations.put(email.to(), email);
    }

    /** Espera el correo (se envía en segundo plano) y devuelve el token de su enlace. */
    public String awaitConfirmationToken(String to) throws InterruptedException {
        Instant deadline = Instant.now().plus(Duration.ofSeconds(5));
        while (Instant.now().isBefore(deadline)) {
            AccountConfirmationEmail email = confirmations.remove(to);
            if (email != null) {
                String link = email.confirmationLink();
                return link.substring(link.indexOf("token=") + "token=".length());
            }
            Thread.sleep(20);
        }
        throw new AssertionError("No llegó el correo de confirmación a " + to);
    }

    public boolean hasConfirmationFor(String to) {
        return confirmations.containsKey(to);
    }
}
