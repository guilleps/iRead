package com.project.iread_back.service.impl;

import com.project.iread_back.config.AppMailProperties;
import com.project.iread_back.controller.request.ConfirmAccountRequest;
import com.project.iread_back.controller.request.LoginRequest;
import com.project.iread_back.controller.request.ResendConfirmationRequest;
import com.project.iread_back.controller.request.TeacherRegisterRequest;
import com.project.iread_back.controller.response.AuthResponse;
import com.project.iread_back.controller.response.RegisterResponse;
import com.project.iread_back.controller.response.TeacherResponse;
import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.AccountTokenPurpose;
import com.project.iread_back.event.AccountConfirmationRequestedEvent;
import com.project.iread_back.security.AuthenticatedTeacher;
import com.project.iread_back.security.IssuedToken;
import com.project.iread_back.security.LoginAttemptService;
import com.project.iread_back.security.TeacherPrincipal;
import com.project.iread_back.security.TokenService;
import com.project.iread_back.service.AccountTokenService;
import com.project.iread_back.service.AuthService;
import com.project.iread_back.service.TeacherService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Locale;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private static final AccountTokenPurpose CONFIRMATION = AccountTokenPurpose.EMAIL_CONFIRMATION;

    private final TeacherService teacherService;
    private final AccountTokenService accountTokenService;
    private final AuthenticationManager authenticationManager;
    private final TokenService tokenService;
    private final LoginAttemptService loginAttemptService;
    private final ApplicationEventPublisher eventPublisher;
    private final AppMailProperties mailProperties;
    private final Clock clock;

    @Override
    @Transactional
    public RegisterResponse register(TeacherRegisterRequest request) {
        TeacherResponse teacher = teacherService.register(request);
        requestConfirmation(teacherService.getEntity(teacher.id()));
        return new RegisterResponse(
                "Te enviamos un correo para confirmar tu cuenta. Revisa tu bandeja de entrada.",
                teacher.email());
    }

    @Override
    @Transactional
    public AuthResponse confirm(ConfirmAccountRequest request) {
        Teacher teacher = accountTokenService.consume(request.token(), CONFIRMATION);
        teacher.enable();
        return respond(TeacherPrincipal.from(teacher).toAuthenticated(), teacherService.getById(teacher.getId()));
    }

    @Override
    @Transactional
    public void resendConfirmation(ResendConfirmationRequest request) {
        teacherService.findByEmail(request.email())
                .filter(teacher -> !teacher.isEnabled())
                .filter(this::cooldownElapsed)
                .ifPresent(this::requestConfirmation);
    }

    @Override
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        loginAttemptService.ensureAllowed(email);

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(email, request.password()));
        } catch (AuthenticationException e) {
            loginAttemptService.loginFailed(email);
            log.info("Inicio de sesión fallido para {}: {}", email, e.getClass().getSimpleName());
            throw e;
        }
        loginAttemptService.loginSucceeded(email);

        TeacherPrincipal principal = (TeacherPrincipal) authentication.getPrincipal();
        return respond(principal.toAuthenticated(), teacherService.getById(principal.id()));
    }

    /** Genera el enlace y avisa al listener, que envía el correo tras el commit. */
    private void requestConfirmation(Teacher teacher) {
        String token = accountTokenService.issue(teacher, CONFIRMATION);
        eventPublisher.publishEvent(new AccountConfirmationRequestedEvent(teacher.getEmail(), teacher.getName(), token));
    }

    /** Evita usar el reenvío para llenar la bandeja de alguien. */
    private boolean cooldownElapsed(Teacher teacher) {
        Instant now = clock.instant();
        return accountTokenService.lastIssuedAt(teacher.getId(), CONFIRMATION)
                .map(last -> !now.isBefore(last.plus(mailProperties.resendCooldown())))
                .orElse(true);
    }

    private AuthResponse respond(AuthenticatedTeacher teacher, TeacherResponse profile) {
        IssuedToken token = tokenService.issue(teacher);
        return AuthResponse.bearer(token.value(), token.expiresAt(), profile);
    }
}
