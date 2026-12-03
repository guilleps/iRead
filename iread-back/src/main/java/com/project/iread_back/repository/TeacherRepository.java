package com.project.iread_back.repository;

import com.project.iread_back.entity.Teacher;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TeacherRepository extends JpaRepository<Teacher, Long> {

    /** Trae el rol en la misma consulta (lo usará la autenticación). */
    @EntityGraph(attributePaths = "role")
    Optional<Teacher> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Algún docente usa el archivo como foto de perfil. */
    boolean existsByPhotoId(Long mediaId);
}
