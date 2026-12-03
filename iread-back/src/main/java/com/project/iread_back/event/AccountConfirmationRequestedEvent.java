package com.project.iread_back.event;

/** Hay que enviar (o reenviar) el correo de confirmación de cuenta. */
public record AccountConfirmationRequestedEvent(String email, String teacherName, String token) {

    /** El token es secreto: no se imprime en logs. */
    @Override
    public String toString() {
        return "AccountConfirmationRequestedEvent[email=" + email + "]";
    }
}
