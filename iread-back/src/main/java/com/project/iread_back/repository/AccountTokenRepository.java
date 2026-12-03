package com.project.iread_back.repository;

import com.project.iread_back.entity.AccountToken;
import com.project.iread_back.enumeration.AccountTokenPurpose;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AccountTokenRepository extends JpaRepository<AccountToken, Long> {

    @EntityGraph(attributePaths = {"teacher", "teacher.role"})
    Optional<AccountToken> findByTokenHashAndPurpose(String tokenHash, AccountTokenPurpose purpose);

    Optional<AccountToken> findTopByTeacherIdAndPurposeOrderByCreatedAtDesc(Long teacherId,
                                                                            AccountTokenPurpose purpose);

    List<AccountToken> findAllByTeacherIdAndPurposeAndUsedAtIsNull(Long teacherId, AccountTokenPurpose purpose);
}
