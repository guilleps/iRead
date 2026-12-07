package com.project.iread_back.repository.projection;

/**
 * Participantes de una historia, contados en una sola consulta para "Mis historias".
 *
 * @param students estudiantes que ya empezaron a responder
 * @param waiting  estudiantes en la sala de espera ahora mismo
 */
public record StoryAttemptCounts(Long storyId, Long students, Long waiting) {

    public static final StoryAttemptCounts NONE = new StoryAttemptCounts(null, 0L, 0L);
}
