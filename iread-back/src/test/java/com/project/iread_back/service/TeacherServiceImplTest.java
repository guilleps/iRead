package com.project.iread_back.service;

import com.project.iread_back.controller.request.TeacherProfileRequest;
import com.project.iread_back.controller.request.TeacherRegisterRequest;
import com.project.iread_back.controller.response.TeacherResponse;
import com.project.iread_back.entity.MediaFile;
import com.project.iread_back.entity.Role;
import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.MediaKind;
import com.project.iread_back.enumeration.RoleName;
import com.project.iread_back.exception.EmailAlreadyExistsException;
import com.project.iread_back.exception.ResourceNotFoundException;
import com.project.iread_back.mapper.TeacherMapper;
import com.project.iread_back.repository.TeacherRepository;
import com.project.iread_back.service.impl.TeacherServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TeacherServiceImplTest {

    @Mock
    private TeacherRepository teacherRepository;
    @Mock
    private RoleService roleService;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private MediaService mediaService;

    private TeacherServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new TeacherServiceImpl(teacherRepository, roleService, passwordEncoder, new TeacherMapper(),
                mediaService);
    }

    @Test
    void registerHashesPasswordNormalizesEmailAndAssignsUserRole() {
        when(teacherRepository.existsByEmail("elena@colegio.edu")).thenReturn(false);
        when(roleService.getByName(RoleName.USER)).thenReturn(new Role(RoleName.USER));
        when(passwordEncoder.encode("secreta123")).thenReturn("{bcrypt}hash");
        when(teacherRepository.saveAndFlush(any(Teacher.class))).thenAnswer(inv -> inv.getArgument(0));

        TeacherResponse response = service.register(new TeacherRegisterRequest(
                " Elena ", "Pérez", "  Elena@Colegio.EDU ", "secreta123", true, true));

        ArgumentCaptor<Teacher> saved = ArgumentCaptor.forClass(Teacher.class);
        verify(teacherRepository).saveAndFlush(saved.capture());
        Teacher teacher = saved.getValue();
        assertThat(teacher.getEmail()).isEqualTo("elena@colegio.edu");
        assertThat(teacher.getName()).isEqualTo("Elena");
        assertThat(teacher.getPasswordHash()).isEqualTo("{bcrypt}hash");
        assertThat(teacher.getTermsAcceptedAt()).isNotNull();
        assertThat(teacher.isNewsletter()).isTrue();
        assertThat(teacher.isEnabled()).as("queda pendiente de confirmar su correo").isFalse();
        assertThat(response.role()).isEqualTo("USER");
        assertThat(response.fullName()).isEqualTo("Elena Pérez");
    }

    @Test
    void registerRejectsDuplicatedEmail() {
        when(teacherRepository.existsByEmail("elena@colegio.edu")).thenReturn(true);

        assertThatThrownBy(() -> service.register(new TeacherRegisterRequest(
                "Elena", "Pérez", "elena@colegio.edu", "secreta123", true, false)))
                .isInstanceOf(EmailAlreadyExistsException.class);
        verify(teacherRepository, never()).saveAndFlush(any());
    }

    @Test
    void independentTeacherHasNoInstitution() {
        Teacher teacher = Teacher.register("Elena", "Pérez", "elena@colegio.edu", "hash", false,
                new Role(RoleName.USER));
        when(teacherRepository.findById(1L)).thenReturn(Optional.of(teacher));
        when(teacherRepository.saveAndFlush(teacher)).thenReturn(teacher);

        TeacherResponse response = service.updateProfile(1L, new TeacherProfileRequest(
                "Elena", "Pérez", "Colegio San Martín", true, null, false));

        assertThat(response.independent()).isTrue();
        assertThat(response.institution()).isNull();
        assertThat(response.photoUrl()).isNull();
        verify(mediaService, never()).deleteIfUnused(anyCollection());
    }

    @Test
    void replacingThePhotoDeletesThePreviousOneIfUnused() {
        Teacher teacher = Teacher.register("Elena", "Pérez", "elena@colegio.edu", "hash", false,
                new Role(RoleName.USER));
        MediaFile oldPhoto = photo(teacher, 5L);
        MediaFile newPhoto = photo(teacher, 6L);
        teacher.updateProfile("Elena", "Pérez", null, true, oldPhoto, false);
        when(teacherRepository.findById(1L)).thenReturn(Optional.of(teacher));
        when(teacherRepository.saveAndFlush(teacher)).thenReturn(teacher);
        when(mediaService.getOwned(1L, 6L, MediaKind.IMAGE)).thenReturn(newPhoto);

        TeacherResponse response = service.updateProfile(1L, new TeacherProfileRequest(
                "Elena", "Pérez", null, true, 6L, false));

        assertThat(response.photoMediaId()).isEqualTo(6L);
        assertThat(response.photoUrl()).isEqualTo("/media/6.png");
        verify(mediaService).deleteIfUnused(List.of(5L));
    }

    @Test
    void keepingThePhotoDoesNotDeleteIt() {
        Teacher teacher = Teacher.register("Elena", "Pérez", "elena@colegio.edu", "hash", false,
                new Role(RoleName.USER));
        MediaFile current = photo(teacher, 5L);
        teacher.updateProfile("Elena", "Pérez", null, true, current, false);
        when(teacherRepository.findById(1L)).thenReturn(Optional.of(teacher));
        when(teacherRepository.saveAndFlush(teacher)).thenReturn(teacher);
        when(mediaService.getOwned(1L, 5L, MediaKind.IMAGE)).thenReturn(current);

        service.updateProfile(1L, new TeacherProfileRequest("Ana", "Pérez", null, true, 5L, false));

        verify(mediaService, never()).deleteIfUnused(anyCollection());
    }

    private static MediaFile photo(Teacher owner, Long id) {
        MediaFile media = new MediaFile(owner, MediaKind.IMAGE, id + ".png", "/media/" + id + ".png",
                "image/png", 10);
        ReflectionTestUtils.setField(media, "id", id);
        return media;
    }

    @Test
    void getByIdFailsWhenTeacherDoesNotExist() {
        when(teacherRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getById(99L)).isInstanceOf(ResourceNotFoundException.class);
    }
}
