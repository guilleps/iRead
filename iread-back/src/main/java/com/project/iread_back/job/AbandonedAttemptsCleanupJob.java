package com.project.iread_back.job;

import com.project.iread_back.repository.StudentAttemptRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;

/**
 * Borra a los estudiantes que entraron a la sala de espera y se fueron sin empezar
 * (cerraron la pestaña, la historia nunca se inició...). No tienen respuestas, así que no se pierde nada.
 */
@Slf4j
@Component
public class AbandonedAttemptsCleanupJob {

    private final StudentAttemptRepository attemptRepository;
    private final Clock clock;

    /** Tiempo sin señales de vida tras el cual se borra la participación. */
    private final Duration abandonedAfter;

    public AbandonedAttemptsCleanupJob(StudentAttemptRepository attemptRepository, Clock clock,
                                       @Value("${app.students.abandoned-after:PT1H}") Duration abandonedAfter) {
        this.attemptRepository = attemptRepository;
        this.clock = clock;
        this.abandonedAfter = abandonedAfter;
    }

    @Scheduled(fixedDelayString = "${app.students.cleanup-interval:PT30M}",
            initialDelayString = "${app.students.cleanup-interval:PT30M}")
    @Transactional
    public void purge() {
        int deleted = attemptRepository.deleteAbandoned(clock.instant().minus(abandonedAfter));
        if (deleted > 0) {
            log.info("Se borraron {} participaciones abandonadas en la sala de espera", deleted);
        }
    }
}
