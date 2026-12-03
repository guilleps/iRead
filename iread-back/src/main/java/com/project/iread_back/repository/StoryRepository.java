package com.project.iread_back.repository;

import com.project.iread_back.entity.Story;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StoryRepository extends JpaRepository<Story, Long> {

    @EntityGraph(attributePaths = "coverMedia")
    List<Story> findAllByTeacherIdOrderByCreatedAtDesc(Long teacherId);

    Optional<Story> findByAccessWord(String accessWord);

    boolean existsByAccessWord(String accessWord);

    boolean existsByAccessWordAndIdNot(String accessWord, Long id);

    boolean existsByCoverMediaId(Long mediaId);
}
