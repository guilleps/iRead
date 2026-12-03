package com.project.iread_back.exception;

/** La historia existe pero no está abierta para responderla (HTTP 410). */
public class StoryClosedException extends RuntimeException {

    public StoryClosedException() {
        super("Esta historia no está disponible. Pídele a tu docente un nuevo código.");
    }
}
