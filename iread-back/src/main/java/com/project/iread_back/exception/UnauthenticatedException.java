package com.project.iread_back.exception;

/** No se pudo identificar al docente que hace la petición (HTTP 401). */
public class UnauthenticatedException extends RuntimeException {

    public UnauthenticatedException(String message) {
        super(message);
    }
}
