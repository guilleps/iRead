package com.project.iread_back.service;

import com.project.iread_back.controller.request.AnswerSubmitRequest;
import com.project.iread_back.controller.request.AttemptJoinRequest;
import com.project.iread_back.controller.response.AttemptResultResponse;
import com.project.iread_back.controller.response.AttemptStartResponse;
import com.project.iread_back.controller.response.AttemptStatusResponse;
import com.project.iread_back.controller.response.StoryAccessResponse;

/**
 * Participación de los estudiantes (sin cuenta, identificados por el código de acceso).
 * Flujo: validar código → unirse (sala de espera) → señales de vida → empezar →
 * una respuesta por pregunta → finalizar.
 */
public interface StudentService {

    StoryAccessResponse access(String accessCode);

    /** Registra al estudiante en la sala de espera (la historia puede no haberse iniciado aún). */
    AttemptStatusResponse join(String accessCode, AttemptJoinRequest request);

    /** Señal de vida; responde si la historia ya se abrió (410 cuando ya cerró). */
    AttemptStatusResponse heartbeat(String accessCode, Long attemptId);

    /** Entrega las preguntas (sin respuestas correctas) cuando la historia está abierta. */
    AttemptStartResponse start(String accessCode, Long attemptId);

    /** Guarda la respuesta a una pregunta. Solo mientras la historia está abierta. */
    void answer(String accessCode, Long attemptId, AnswerSubmitRequest request);

    /**
     * Termina la participación con lo respondido hasta ahora (también después de que la historia
     * cerró, para ver el resultado). Idempotente.
     */
    AttemptResultResponse finish(String accessCode, Long attemptId);
}
