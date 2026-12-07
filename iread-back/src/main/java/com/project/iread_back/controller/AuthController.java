package com.project.iread_back.controller;

import com.project.iread_back.controller.request.ConfirmAccountRequest;
import com.project.iread_back.controller.request.LoginRequest;
import com.project.iread_back.controller.request.ResendConfirmationRequest;
import com.project.iread_back.controller.request.TeacherRegisterRequest;
import com.project.iread_back.controller.response.AuthResponse;
import com.project.iread_back.controller.response.MessageResponse;
import com.project.iread_back.controller.response.RegisterResponse;
import com.project.iread_back.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Registro, confirmación por correo e inicio de sesión de docentes (endpoints públicos). */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Autenticación", description = "Registro, confirmación de cuenta e inicio de sesión de docentes")
@SecurityRequirements
public class AuthController {

    private final AuthService authService;

    @Operation(summary = "Registrar docente",
            description = "Crea la cuenta con rol USER (exige aceptar los Términos y Condiciones) y envía un "
                    + "correo con el enlace de confirmación. Hasta confirmarla no se puede iniciar sesión.")
    @ApiResponse(responseCode = "201", description = "Cuenta creada; falta confirmar el correo")
    @ApiResponse(responseCode = "400", description = "Datos inválidos (detalle por campo en `errors`)")
    @ApiResponse(responseCode = "409", description = "El correo ya está registrado")
    @ApiResponse(responseCode = "429", description = "Demasiados registros desde esta IP; ver Retry-After")
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public RegisterResponse register(@Valid @RequestBody TeacherRegisterRequest request) {
        return authService.register(request);
    }

    @Operation(summary = "Confirmar cuenta",
            description = "Recibe el `token` del enlace del correo (la página del frontend lo envía aquí). "
                    + "Habilita la cuenta y devuelve un token de acceso: el docente queda con la sesión iniciada. "
                    + "Es POST (y no un GET en el enlace) para que los antivirus de correo que abren los "
                    + "enlaces no confirmen cuentas por su cuenta.")
    @ApiResponse(responseCode = "200", description = "Cuenta confirmada")
    @ApiResponse(responseCode = "400", description = "El enlace no es válido o ya fue usado")
    @ApiResponse(responseCode = "410", description = "El enlace venció; hay que pedir uno nuevo")
    @PostMapping("/confirm")
    public AuthResponse confirm(@Valid @RequestBody ConfirmAccountRequest request) {
        return authService.confirm(request);
    }

    @Operation(summary = "Reenviar correo de confirmación",
            description = "Responde siempre igual, exista o no la cuenta, para no revelar qué correos están "
                    + "registrados. Invalida los enlaces anteriores. Máximo un reenvío por minuto.")
    @ApiResponse(responseCode = "202", description = "Si la cuenta existe y no está confirmada, se envió el correo")
    @ApiResponse(responseCode = "400", description = "Correo inválido")
    @ApiResponse(responseCode = "429", description = "Demasiadas solicitudes desde esta IP; ver Retry-After")
    @PostMapping("/resend-confirmation")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public MessageResponse resendConfirmation(@Valid @RequestBody ResendConfirmationRequest request) {
        authService.resendConfirmation(request);
        return new MessageResponse("Si tu cuenta está pendiente de confirmar, te enviamos un nuevo enlace.");
    }

    @Operation(summary = "Iniciar sesión",
            description = "Valida correo y contraseña y devuelve un token de acceso. Tras 5 intentos fallidos "
                    + "en 15 minutos, ese correo queda bloqueado 15 minutos.")
    @ApiResponse(responseCode = "200", description = "Sesión iniciada")
    @ApiResponse(responseCode = "400", description = "Datos inválidos")
    @ApiResponse(responseCode = "401", description = "Correo o contraseña incorrectos, o cuenta sin confirmar")
    @ApiResponse(responseCode = "429", description = "Demasiados intentos (con ese correo o desde esta IP); ver Retry-After")
    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }
}
