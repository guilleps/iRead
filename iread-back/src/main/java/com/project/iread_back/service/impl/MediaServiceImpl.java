package com.project.iread_back.service.impl;

import com.project.iread_back.controller.response.MediaResponse;
import com.project.iread_back.entity.MediaFile;
import com.project.iread_back.entity.Teacher;
import com.project.iread_back.enumeration.MediaKind;
import com.project.iread_back.event.MediaFilesDeletedEvent;
import com.project.iread_back.exception.BusinessRuleException;
import com.project.iread_back.exception.InvalidRequestException;
import com.project.iread_back.exception.MediaStorageException;
import com.project.iread_back.exception.ResourceNotFoundException;
import com.project.iread_back.mapper.MediaMapper;
import com.project.iread_back.repository.MediaFileRepository;
import com.project.iread_back.repository.QuestionRepository;
import com.project.iread_back.repository.StoryRepository;
import com.project.iread_back.repository.TeacherRepository;
import com.project.iread_back.service.MediaService;
import com.project.iread_back.storage.MediaStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class MediaServiceImpl implements MediaService {

    /** Mismos formatos que acepta el frontend (media-upload.service.ts). */
    private static final Map<String, AcceptedType> ACCEPTED_TYPES = Map.of(
            "image/jpeg", new AcceptedType(MediaKind.IMAGE, "jpg"),
            "image/png", new AcceptedType(MediaKind.IMAGE, "png"),
            "image/webp", new AcceptedType(MediaKind.IMAGE, "webp"),
            "image/gif", new AcceptedType(MediaKind.IMAGE, "gif"),
            "video/mp4", new AcceptedType(MediaKind.VIDEO, "mp4"),
            "video/webm", new AcceptedType(MediaKind.VIDEO, "webm"),
            "video/quicktime", new AcceptedType(MediaKind.VIDEO, "mov")
    );

    private final MediaFileRepository mediaFileRepository;
    private final StoryRepository storyRepository;
    private final QuestionRepository questionRepository;
    // Repositorio (no TeacherService): TeacherService depende de este servicio para la foto.
    private final TeacherRepository teacherRepository;
    private final MediaStorage mediaStorage;
    private final MediaMapper mediaMapper;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public MediaResponse upload(Long teacherId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidRequestException("Selecciona un archivo");
        }
        String mimeType = String.valueOf(file.getContentType()).toLowerCase();
        AcceptedType type = ACCEPTED_TYPES.get(mimeType);
        if (type == null) {
            throw new InvalidRequestException("Formato no permitido. Usa JPG, PNG, WEBP, GIF, MP4, WEBM o MOV.");
        }
        Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("No existe el docente con id " + teacherId));

        String key;
        try {
            key = mediaStorage.store(file.getInputStream(), type.extension());
        } catch (IOException e) {
            throw new MediaStorageException("No se pudo leer el archivo subido", e);
        }
        try {
            MediaFile media = mediaFileRepository.save(new MediaFile(teacher, type.kind(), key,
                    mediaStorage.publicUrl(key), mimeType, file.getSize()));
            return mediaMapper.toResponse(media);
        } catch (RuntimeException e) {
            mediaStorage.delete(key); // sin registro, el archivo quedaría huérfano
            throw e;
        }
    }

    @Override
    @Transactional
    public void delete(Long teacherId, Long mediaId) {
        MediaFile media = findOwned(teacherId, mediaId);
        if (isInUse(mediaId)) {
            throw new BusinessRuleException("El archivo está en uso en una historia o como foto de perfil");
        }
        remove(List.of(media));
    }

    @Override
    @Transactional(readOnly = true)
    public MediaFile getOwned(Long teacherId, Long mediaId, MediaKind expectedKind) {
        MediaFile media = findOwned(teacherId, mediaId);
        if (media.getKind() != expectedKind) {
            throw new InvalidRequestException("El archivo " + mediaId + " debe ser de tipo " + expectedKind);
        }
        return media;
    }

    @Override
    @Transactional
    public void deleteIfUnused(Collection<Long> mediaIds) {
        mediaFileRepository.flush();
        List<MediaFile> unused = new ArrayList<>();
        for (Long id : mediaIds) {
            if (!isInUse(id)) {
                mediaFileRepository.findById(id).ifPresent(unused::add);
            }
        }
        remove(unused);
    }

    private MediaFile findOwned(Long teacherId, Long mediaId) {
        return mediaFileRepository.findById(mediaId)
                .filter(media -> media.isOwnedBy(teacherId))
                .orElseThrow(() -> new ResourceNotFoundException("No existe el archivo " + mediaId));
    }

    private boolean isInUse(Long mediaId) {
        return storyRepository.existsByCoverMediaId(mediaId)
                || questionRepository.existsByMediaId(mediaId)
                || teacherRepository.existsByPhotoId(mediaId);
    }

    /** Borra los registros ahora y los archivos físicos después del commit. */
    private void remove(List<MediaFile> files) {
        if (files.isEmpty()) {
            return;
        }
        mediaFileRepository.deleteAll(files);
        eventPublisher.publishEvent(new MediaFilesDeletedEvent(
                files.stream().map(MediaFile::getStorageKey).toList()));
    }

    private record AcceptedType(MediaKind kind, String extension) {
    }
}
