package com.project.iread_back.mapper;

import com.project.iread_back.controller.response.MediaResponse;
import com.project.iread_back.entity.MediaFile;
import org.springframework.stereotype.Component;

@Component
public class MediaMapper {

    /** Acepta null (pregunta sin escena o historia sin portada). */
    public MediaResponse toResponse(MediaFile media) {
        if (media == null) {
            return null;
        }
        return new MediaResponse(media.getId(), media.getKind(), media.getUrl(), media.getMimeType(),
                media.getSizeBytes());
    }

    public String urlOf(MediaFile media) {
        return media == null ? null : media.getUrl();
    }
}
