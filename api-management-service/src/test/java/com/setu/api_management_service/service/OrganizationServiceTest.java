package com.setu.api_management_service.service;

import com.setu.api_management_service.dto.requestDto.OrganisationStatusRequest;
import com.setu.api_management_service.entity.Organization;
import com.setu.api_management_service.entity.OrganizationStatus;
import com.setu.api_management_service.event.GatewayConfigurationEventService;
import com.setu.api_management_service.exception.ApiException;
import com.setu.api_management_service.repository.ManagementUserRepository;
import com.setu.api_management_service.repository.OrganisationRepository;
import com.setu.api_management_service.repository.RoleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrganizationServiceTest {

    @Mock
    private OrganisationRepository organisationRepository;
    @Mock
    private ManagementUserRepository managementUserRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private TenantContext tenantContext;
    @Mock
    private AuditService auditService;
    @Mock
    private GatewayConfigurationEventService eventService;

    private OrganizationService organizationService;

    @BeforeEach
    void setUp() {
        organizationService = new OrganizationService(
                organisationRepository, managementUserRepository, roleRepository,
                passwordEncoder, tenantContext, auditService, eventService);
    }

    @Test
    void changeStatusPublishesUnderscoredEventName() {
        Organization org = new Organization();
        org.setId(3L);
        org.setName("Acme");
        org.setSlug("acme");
        org.setStatus(OrganizationStatus.PENDING);
        org.setCreatedAt(LocalDateTime.now());
        org.setUpdatedAt(LocalDateTime.now());

        when(organisationRepository.findByIdAndStatusNot(3L, OrganizationStatus.DELETED))
                .thenReturn(Optional.of(org));

        OrganisationStatusRequest request = new OrganisationStatusRequest();
        request.setStatus(OrganizationStatus.ACTIVE);

        organizationService.changeStatus(3L, request);

        assertEquals(OrganizationStatus.ACTIVE, org.getStatus());
        verify(eventService).publish("ORGANIZATION_ACTIVE", 3L, null, null);
    }

    @Test
    void changeStatusRejectsDeleted() {
        Organization org = new Organization();
        org.setId(3L);
        org.setStatus(OrganizationStatus.ACTIVE);
        when(organisationRepository.findByIdAndStatusNot(3L, OrganizationStatus.DELETED))
                .thenReturn(Optional.of(org));

        OrganisationStatusRequest request = new OrganisationStatusRequest();
        request.setStatus(OrganizationStatus.DELETED);

        ApiException ex = assertThrows(ApiException.class,
                () -> organizationService.changeStatus(3L, request));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verifyNoInteractions(eventService);
    }
}
