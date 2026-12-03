package com.project.iread_back.service;

import com.project.iread_back.controller.response.MediaResponse;
import com.project.iread_back.entity.MediaFile;
import com.project.iread_back.enumeration.MediaKind;
import org.springframework.web.multipart.MultipartFile;

import java.util.Collection;

public interface MediaService {

    MediaResponse upload(Long teacherId, MultipartFile file);

    /** Borra un archivo del docente; falla si lo usa una historia o es su foto de perfil. */
    void delete(Long teacherId, Long mediaId);

    /** Archivo del docente del tipo esperado (lo usan las historias y el perfil al guardarse). */
    MediaFile getOwned(Long teacherId, Long mediaId, MediaKind expectedKind);

    /** Borra los archivos de la lista que ya no use ninguna historia ni ningún perfil. */
    void deleteIfUnused(Collection<Long> mediaIds);
}
