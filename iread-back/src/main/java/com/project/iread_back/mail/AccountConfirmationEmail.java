package com.project.iread_back.mail;

import java.time.Duration;

/** Datos del correo de confirmación de cuenta. */
public record AccountConfirmationEmail(String to, String teacherName, String confirmationLink, Duration validFor) {

    /** El enlace contiene el token: no se imprime en logs. */
    @Override
    public String toString() {
        return "AccountConfirmationEmail[to=" + to + "]";
    }
}
