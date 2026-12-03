package com.project.iread_back.mail;

/** Envío de correos; la implementación SMTP puede reemplazarse (por ejemplo, la API de un proveedor). */
public interface EmailService {

    /**
     * Envía el correo de forma síncrona.
     *
     * @throws org.springframework.mail.MailException si el servidor de correo lo rechaza o no responde
     */
    void sendAccountConfirmation(AccountConfirmationEmail email);
}
