package com.project.iread_back.service;

import com.project.iread_back.controller.request.TeacherProfileRequest;
import com.project.iread_back.controller.request.TeacherRegisterRequest;
import com.project.iread_back.controller.response.TeacherResponse;
import com.project.iread_back.entity.Teacher;

import java.util.Optional;

public interface TeacherService {

    TeacherResponse register(TeacherRegisterRequest request);

    TeacherResponse getById(Long id);

    TeacherResponse updateProfile(Long id, TeacherProfileRequest request);

    /** Entidad del docente para asociarla a otros registros; lanza ResourceNotFoundException. */
    Teacher getEntity(Long id);

    /** Búsqueda por correo para el módulo de autenticación. */
    Optional<Teacher> findByEmail(String email);
}
