package com.project.iread_back.service;

import com.project.iread_back.controller.request.StoryRequest;
import com.project.iread_back.controller.response.StoryResponse;
import com.project.iread_back.controller.response.StoryResultsResponse;
import com.project.iread_back.controller.response.StorySummaryResponse;

import java.util.List;

/** Gestión de historias por parte de su docente. */
public interface StoryService {

    StoryResponse create(Long teacherId, StoryRequest request);

    List<StorySummaryResponse> findAll(Long teacherId);

    StoryResponse get(Long teacherId, Long storyId);

    StoryResponse update(Long teacherId, Long storyId, StoryRequest request);

    void delete(Long teacherId, Long storyId);

    /** Abre la historia durante sus horas de disponibilidad (antes "activate"). */
    StoryResponse start(Long teacherId, Long storyId);

    /** Cierra la historia y devuelve los resultados (antes "deactivate"). */
    StoryResultsResponse close(Long teacherId, Long storyId);

    StoryResultsResponse results(Long teacherId, Long storyId);
}
