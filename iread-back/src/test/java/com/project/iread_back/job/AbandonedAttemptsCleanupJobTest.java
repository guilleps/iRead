package com.project.iread_back.job;

import com.project.iread_back.repository.StudentAttemptRepository;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class AbandonedAttemptsCleanupJobTest {

    @Test
    void deletesWaitingAttemptsWithoutHeartbeatSinceTheConfiguredTime() {
        Instant now = Instant.parse("2026-12-04T10:00:00Z");
        StudentAttemptRepository repository = mock(StudentAttemptRepository.class);
        AbandonedAttemptsCleanupJob job = new AbandonedAttemptsCleanupJob(
                repository, Clock.fixed(now, ZoneOffset.UTC), Duration.ofHours(1));

        job.purge();

        verify(repository).deleteAbandoned(Instant.parse("2026-12-04T09:00:00Z"));
    }
}
