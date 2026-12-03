package com.project.iread_back.repository;

import com.project.iread_back.entity.Role;
import com.project.iread_back.enumeration.RoleName;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RoleRepository extends JpaRepository<Role, Long> {

    Optional<Role> findByName(RoleName name);

    boolean existsByName(RoleName name);
}
