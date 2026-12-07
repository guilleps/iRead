package com.project.iread_back.service;

import com.project.iread_back.controller.request.StartStoryRequest;
import com.project.iread_back.controller.request.StoryRequest;
import com.project.iread_back.controller.response.StoryResponse;
import com.project.iread_back.controller.response.StoryResultsResponse;
import com.project.iread_back.controller.response.StorySummaryResponse;
import com.project.iread_back.controller.response.WaitingRoomResponse;

import java.util.List;

/** Gestión de historias por parte de su docente. */
public interface StoryService {

    StoryResponse create(Long teacherId, StoryRequest request);

    List<StorySummaryResponse> findAll(Long teacherId);

    StoryResponse get(Long teacherId, Long storyId);

    StoryResponse update(Long teacherId, Long storyId, StoryRequest request);

    void delete(Long teacherId, Long storyId);

    /**
     * Prepara una sesión nueva con un código de acceso recién generado (también sirve para
     * cambiar el código antes de iniciar). Quienes esperaban con el código anterior salen.
     */
    StoryResponse prepareSession(Long teacherId, Long storyId);

    /**
     * Abre la historia hasta la hora indicada (antes "activate"). Si no había una sesión
     * preparada, genera el código en ese momento. Si ya está abierta no cambia nada.
     */
    StoryResponse start(Long teacherId, Long storyId, StartStoryRequest request);

    /** Estudiantes que esperan a que la historia empiece. */
    WaitingRoomResponse waitingRoom(Long teacherId, Long storyId);

    /** Cierra la historia y devuelve los resultados (antes "deactivate"). */
    StoryResultsResponse close(Long teacherId, Long storyId);

    StoryResultsResponse results(Long teacherId, Long storyId);
}
