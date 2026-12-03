package com.project.iread_back.security;

import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.RoleName;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

/** Docente tal como lo necesita Spring Security para validar el inicio de sesión. */
public record TeacherPrincipal(Long id, String email, String passwordHash, RoleName role, boolean enabled)
        implements UserDetails {

    public static TeacherPrincipal from(Teacher teacher) {
        return new TeacherPrincipal(teacher.getId(), teacher.getEmail(), teacher.getPasswordHash(),
                teacher.getRole().getName(), teacher.isEnabled());
    }

    public AuthenticatedTeacher toAuthenticated() {
        return new AuthenticatedTeacher(id, email, role);
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return toAuthenticated().authorities();
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }

    /** Nunca imprime el hash de la contraseña en logs. */
    @Override
    public String toString() {
        return "TeacherPrincipal[id=" + id + ", email=" + email + ", role=" + role + "]";
    }
}
