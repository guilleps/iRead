package com.project.iread_back.repository;

import com.project.iread_back.entity.StudentAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentAttemptRepository extends JpaRepository<StudentAttempt, Long> {

    List<StudentAttempt> findAllByStoryIdOrderByStartedAtAsc(Long storyId);

    Optional<StudentAttempt> findByIdAndStoryId(Long id, Long storyId);

    long countByStoryId(Long storyId);

    boolean existsByStoryId(Long storyId);
}
