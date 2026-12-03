package com.project.iread_back.exception;

/** La operación es válida en forma pero contradice el estado actual (HTTP 409). */
public class BusinessRuleException extends RuntimeException {

    public BusinessRuleException(String message) {
        super(message);
    }
}
