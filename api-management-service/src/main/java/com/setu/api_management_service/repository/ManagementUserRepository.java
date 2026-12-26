package com.setu.api_management_service.repository;

import com.setu.api_management_service.entity.ManagementUser;
import io.lettuce.core.internal.LettuceClassUtils;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ManagementUserRepository extends JpaRepository<ManagementUser,Long> {

    Optional<ManagementUser> findByUsername(String username);

    Optional<ManagementUser> findByOrganizationId(Long organizationId);

    boolean existsByUsername(String username);

}
