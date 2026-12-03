package com.project.iread_back.mapper;

import com.project.iread_back.controller.response.TeacherResponse;
import com.project.iread_back.entity.Teacher;
import org.springframework.stereotype.Component;

/** Convierte la entidad a su representación pública (nunca expone la contraseña). */
@Component
public class TeacherMapper {

    public TeacherResponse toResponse(Teacher teacher) {
        return new TeacherResponse(
                teacher.getId(),
                teacher.getName(),
                teacher.getSurname(),
                teacher.getFullName(),
                teacher.getEmail(),
                teacher.getInstitution(),
                teacher.isIndependent(),
                teacher.getPhoto() == null ? null : teacher.getPhoto().getUrl(),
                teacher.getPhoto() == null ? null : teacher.getPhoto().getId(),
                teacher.isNewsletter(),
                teacher.getRole().getName().name(),
                teacher.isEnabled(),
                teacher.getTermsAcceptedAt(),
                teacher.getCreatedAt()
        );
    }
}
