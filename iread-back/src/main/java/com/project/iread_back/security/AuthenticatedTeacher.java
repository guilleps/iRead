package com.project.iread_back.security;

import com.project.iread_back.enumeration.RoleName;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;

/** Docente autenticado por token: lo que el resto de la aplicación sabe de quién llama. */
public record AuthenticatedTeacher(Long id, String email, RoleName role) {

    public List<GrantedAuthority> authorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }
}
