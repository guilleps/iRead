package com.project.iread_back.exception;

/** Datos con formato correcto pero inconsistentes entre sí (HTTP 400). */
public class InvalidRequestException extends RuntimeException {

    public InvalidRequestException(String message) {
        super(message);
    }
}
