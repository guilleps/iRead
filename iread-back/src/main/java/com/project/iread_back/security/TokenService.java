package com.project.iread_back.security;

/** Emite y valida tokens de acceso; aísla al resto del código de la librería JWT. */
public interface TokenService {

    IssuedToken issue(AuthenticatedTeacher teacher);

    /** @throws InvalidTokenException si la firma, el emisor o la vigencia no son válidos */
    AuthenticatedTeacher verify(String token);
}
