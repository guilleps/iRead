package com.project.iread_back.service.impl;

import com.project.iread_back.entity.Role;
import com.project.iread_back.enumeration.RoleName;
import com.project.iread_back.exception.ResourceNotFoundException;
import com.project.iread_back.repository.RoleRepository;
import com.project.iread_back.service.RoleService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class RoleServiceImpl implements RoleService {

    private final RoleRepository roleRepository;

    @Override
    @Transactional(readOnly = true)
    public Role getByName(RoleName name) {
        return roleRepository.findByName(name)
                .orElseThrow(() -> new ResourceNotFoundException("No existe el rol " + name));
    }

    @Override
    @Transactional
    public void ensureDefaultRoles() {
        for (RoleName name : RoleName.values()) {
            if (!roleRepository.existsByName(name)) {
                roleRepository.save(new Role(name));
                log.info("Rol {} creado", name);
            }
        }
    }
}
