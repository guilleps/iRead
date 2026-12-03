package com.project.iread_back.service.impl;

import com.project.iread_back.controller.request.TeacherProfileRequest;
import com.project.iread_back.controller.request.TeacherRegisterRequest;
import com.project.iread_back.controller.response.TeacherResponse;
import com.project.iread_back.entity.MediaFile;
import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.MediaKind;
import com.project.iread_back.enumeration.RoleName;
import com.project.iread_back.exception.EmailAlreadyExistsException;
import com.project.iread_back.exception.ResourceNotFoundException;
import com.project.iread_back.mapper.TeacherMapper;
import com.project.iread_back.repository.TeacherRepository;
import com.project.iread_back.service.MediaService;
import com.project.iread_back.service.RoleService;
import com.project.iread_back.service.TeacherService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class TeacherServiceImpl implements TeacherService {

    /** Rol asignado al registrarse; el cliente no puede elegirlo. */
    private static final RoleName DEFAULT_ROLE = RoleName.USER;

    private final TeacherRepository teacherRepository;
    private final RoleService roleService;
    private final PasswordEncoder passwordEncoder;
    private final TeacherMapper teacherMapper;
    private final MediaService mediaService;

    @Override
    @Transactional
    public TeacherResponse register(TeacherRegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (teacherRepository.existsByEmail(email)) {
            throw new EmailAlreadyExistsException(email);
        }

        Teacher teacher = Teacher.register(
                request.name().trim(),
                request.surname().trim(),
                email,
                passwordEncoder.encode(request.password()),
                request.newsletter(),
                roleService.getByName(DEFAULT_ROLE)
        );
        return teacherMapper.toResponse(teacherRepository.saveAndFlush(teacher));
    }

    @Override
    @Transactional(readOnly = true)
    public TeacherResponse getById(Long id) {
        return teacherMapper.toResponse(findOrThrow(id));
    }

    @Override
    @Transactional
    public TeacherResponse updateProfile(Long id, TeacherProfileRequest request) {
        Teacher teacher = findOrThrow(id);
        MediaFile previousPhoto = teacher.getPhoto();
        MediaFile photo = request.photoMediaId() == null
                ? null
                : mediaService.getOwned(id, request.photoMediaId(), MediaKind.IMAGE);

        teacher.updateProfile(
                request.name().trim(),
                request.surname().trim(),
                blankToNull(request.institution()),
                request.independent(),
                photo,
                request.newsletter()
        );
        TeacherResponse response = teacherMapper.toResponse(teacherRepository.saveAndFlush(teacher));

        // La foto reemplazada o quitada se borra (registro ahora, archivo tras el commit) si nada más la usa.
        if (previousPhoto != null && !Objects.equals(previousPhoto.getId(), request.photoMediaId())) {
            mediaService.deleteIfUnused(List.of(previousPhoto.getId()));
        }
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public Teacher getEntity(Long id) {
        return findOrThrow(id);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Teacher> findByEmail(String email) {
        return teacherRepository.findByEmail(normalizeEmail(email));
    }

    private Teacher findOrThrow(Long id) {
        return teacherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No existe el docente con id " + id));
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
