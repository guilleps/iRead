package com.project.iread_back.repository;

import com.project.iread_back.entity.Question;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    boolean existsByMediaId(Long mediaId);
}
