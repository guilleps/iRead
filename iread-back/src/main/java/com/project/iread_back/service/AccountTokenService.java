package com.project.iread_back.service;

import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.AccountTokenPurpose;

import java.time.Instant;
import java.util.Optional;

/** Tokens de un solo uso que viajan por correo. */
public interface AccountTokenService {

    /** Genera un token nuevo (invalida los anteriores sin usar) y devuelve su valor en claro. */
    String issue(Teacher teacher, AccountTokenPurpose purpose);

    /**
     * Marca el token como usado y devuelve su docente.
     *
     * @throws com.project.iread_back.exception.InvalidAccountTokenException si no existe, ya se usó o venció
     */
    Teacher consume(String rawToken, AccountTokenPurpose purpose);

    Optional<Instant> lastIssuedAt(Long teacherId, AccountTokenPurpose purpose);
}
