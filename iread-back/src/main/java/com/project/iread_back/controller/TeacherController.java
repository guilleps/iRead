package com.project.iread_back.controller;

import com.project.iread_back.controller.request.TeacherProfileRequest;
import com.project.iread_back.controller.response.TeacherResponse;
import com.project.iread_back.security.CurrentTeacher;
import com.project.iread_back.service.TeacherService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Perfil del docente que inició sesión (el registro está en /api/auth/register). */
@RestController
@RequestMapping("/api/teachers/me")
@RequiredArgsConstructor
@Tag(name = "Perfil del docente", description = "Datos del docente que inició sesión")
@ApiResponse(responseCode = "401", description = "Falta el token o no es válido")
public class TeacherController {

    private final TeacherService teacherService;

    @Operation(summary = "Ver mi perfil")
    @ApiResponse(responseCode = "200", description = "Perfil del docente")
    @GetMapping
    public TeacherResponse me(@CurrentTeacher Long teacherId) {
        return teacherService.getById(teacherId);
    }

    @Operation(summary = "Actualizar mi perfil",
            description = "Nombres, institución o docente independiente (en ese caso se borra la institución), "
                    + "foto y suscripción a novedades. El correo no se puede cambiar aquí.")
    @ApiResponse(responseCode = "200", description = "Perfil actualizado")
    @ApiResponse(responseCode = "400", description = "Datos inválidos")
    @PutMapping
    public TeacherResponse updateProfile(@CurrentTeacher Long teacherId,
                                         @Valid @RequestBody TeacherProfileRequest request) {
        return teacherService.updateProfile(teacherId, request);
    }
}
