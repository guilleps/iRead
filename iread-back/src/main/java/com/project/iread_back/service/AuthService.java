package com.project.iread_back.service;

import com.project.iread_back.controller.request.ConfirmAccountRequest;
import com.project.iread_back.controller.request.LoginRequest;
import com.project.iread_back.controller.request.ResendConfirmationRequest;
import com.project.iread_back.controller.request.TeacherRegisterRequest;
import com.project.iread_back.controller.response.AuthResponse;
import com.project.iread_back.controller.response.RegisterResponse;

/** Registro, confirmación por correo e inicio de sesión de docentes. */
public interface AuthService {

    /** Crea la cuenta deshabilitada y envía el correo de confirmación. */
    RegisterResponse register(TeacherRegisterRequest request);

    /** Habilita la cuenta con el token del correo y deja la sesión iniciada. */
    AuthResponse confirm(ConfirmAccountRequest request);

    /** Reenvía el enlace si la cuenta existe y no está confirmada (no revela si existe). */
    void resendConfirmation(ResendConfirmationRequest request);

    AuthResponse login(LoginRequest request);
}
