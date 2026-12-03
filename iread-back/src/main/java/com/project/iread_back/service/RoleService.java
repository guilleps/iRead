package com.project.iread_back.service;

import com.project.iread_back.entity.Role;
import com.project.iread_back.enumeration.RoleName;

public interface RoleService {

    /** Devuelve el rol o lanza ResourceNotFoundException si no existe. */
    Role getByName(RoleName name);

    /** Crea los roles de {@link RoleName} que aún no existen. */
    void ensureDefaultRoles();
}
