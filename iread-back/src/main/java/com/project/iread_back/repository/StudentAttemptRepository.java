package com.project.iread_back.repository;

import com.project.iread_back.entity.StudentAttempt;
import com.project.iread_back.repository.projection.StoryAttemptCounts;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface StudentAttemptRepository extends JpaRepository<StudentAttempt, Long> {

    Optional<StudentAttempt> findByIdAndStoryId(Long id, Long storyId);

    /** Participaciones que ya recibieron las preguntas (las que cuentan en los resultados). */
    @Query("""
            select a from StudentAttempt a
            where a.story.id = :storyId and a.startedAt is not null
            order by a.startedAt""")
    List<StudentAttempt> findStarted(@Param("storyId") Long storyId);

    @Query("""
            select count(a) > 0 from StudentAttempt a
            where a.story.id = :storyId and a.startedAt is not null""")
    boolean hasStarted(@Param("storyId") Long storyId);

    /** Quienes están en la sala de espera: aún no empiezan y dieron señales de vida después de {@code since}. */
    @Query("""
            select a from StudentAttempt a
            where a.story.id = :storyId and a.startedAt is null and a.lastSeenAt > :since
            order by a.joinedAt""")
    List<StudentAttempt> findWaiting(@Param("storyId") Long storyId, @Param("since") Instant since);

    /** Estudiantes que empezaron y que esperan, por historia del docente (evita una consulta por fila). */
    @Query("""
            select new com.project.iread_back.repository.projection.StoryAttemptCounts(
                a.story.id,
                sum(case when a.startedAt is not null then 1L else 0L end),
                sum(case when a.startedAt is null and a.lastSeenAt > :since then 1L else 0L end))
            from StudentAttempt a
            where a.story.teacher.id = :teacherId
            group by a.story.id""")
    List<StoryAttemptCounts> countByTeacher(@Param("teacherId") Long teacherId, @Param("since") Instant since);

    /**
     * Participantes activos de la sesión: en la sala de espera (con señales de vida después de
     * {@code since}) o respondiendo. Los de sesiones anteriores ya terminaron al cerrarse la historia.
     */
    @Query("""
            select count(a) from StudentAttempt a
            where a.story.id = :storyId and a.finishedAt is null
              and (a.startedAt is not null or a.lastSeenAt > :since)""")
    long countActive(@Param("storyId") Long storyId, @Param("since") Instant since);

    /** Empezaron a responder y aún no terminan (se cierran al terminar la historia). */
    @Query("""
            select a from StudentAttempt a
            where a.story.id = :storyId and a.startedAt is not null and a.finishedAt is null""")
    List<StudentAttempt> findInProgress(@Param("storyId") Long storyId);

    /** Al cambiar el código, quienes esperaban con el anterior ya no pueden seguir. */
    @Modifying
    @Query("delete from StudentAttempt a where a.story.id = :storyId and a.startedAt is null")
    int deleteWaiting(@Param("storyId") Long storyId);

    /**
     * Borra los resultados de las sesiones anteriores (sus respuestas y palabras consultadas se
     * borran en cascada en la base). No toca a quienes esperan en la sala de la sesión actual.
     */
    @Modifying
    @Query("delete from StudentAttempt a where a.story.id = :storyId and a.startedAt is not null")
    int deleteStarted(@Param("storyId") Long storyId);

    /** Borra a quienes dejaron la sala de espera sin llegar a empezar (no tienen respuestas). */
    @Modifying
    @Query("delete from StudentAttempt a where a.startedAt is null and a.lastSeenAt < :before")
    int deleteAbandoned(@Param("before") Instant before);
}
