package com.project.iread_back.exception;

public class EmailAlreadyExistsException extends RuntimeException {

    public EmailAlreadyExistsException(String email) {
        super("Ya existe una cuenta con el correo " + email);
    }
}
