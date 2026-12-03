package com.project.iread_back.security;

import com.project.iread_back.service.TeacherService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/** Busca al docente por correo para el DaoAuthenticationProvider. */
@Service
@RequiredArgsConstructor
public class TeacherUserDetailsService implements UserDetailsService {

    private final TeacherService teacherService;

    @Override
    public UserDetails loadUserByUsername(String email) {
        return teacherService.findByEmail(email)
                .map(TeacherPrincipal::from)
                .orElseThrow(() -> new UsernameNotFoundException("Docente no encontrado"));
    }
}
