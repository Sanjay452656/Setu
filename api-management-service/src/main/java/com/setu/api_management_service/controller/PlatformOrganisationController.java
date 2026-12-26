package com.setu.api_management_service.controller;

import com.setu.api_management_service.dto.requestDto.OrganisationRequest;
import com.setu.api_management_service.dto.requestDto.OrganisationStatusRequest;
import com.setu.api_management_service.dto.requestDto.TenantAdminRequest;
import com.setu.api_management_service.dto.responseDto.OrganisationResponse;
import com.setu.api_management_service.dto.responseDto.TenantAdminResponse;
import com.setu.api_management_service.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/platform/organizations")
public class PlatformOrganisationController {

    private final OrganizationService organisationService;

    public PlatformOrganisationController(OrganizationService organisationService) {
        this.organisationService = organisationService;
    }

    // CRUD --> organsiation

    @PostMapping
    public ResponseEntity<OrganisationResponse> create(
            @Valid @RequestBody OrganisationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(organisationService.create(request));
    }

    @GetMapping
    public ResponseEntity<List<OrganisationResponse>> findAll() {
        return ResponseEntity.ok(organisationService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrganisationResponse> findById(@PathVariable Long id) {
        return ResponseEntity.ok(organisationService.findById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<OrganisationResponse> update(@PathVariable Long id,
                                                       @Valid @RequestBody OrganisationRequest request) {
        return ResponseEntity.ok(organisationService.update(id, request));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<OrganisationResponse> changeStatus(@PathVariable Long id,
                                                             @Valid @RequestBody
                                                             OrganisationStatusRequest request) {

        return ResponseEntity.ok(organisationService.changeStatus(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        organisationService.delete(id);
        return ResponseEntity.noContent().build();
    }

    // CRUD --> Tenant Admins
    @PostMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<TenantAdminResponse> createTenantAdmin(@PathVariable Long organizationId,
                                                                 @Valid @RequestBody TenantAdminRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(organisationService.createTenantAdmin(organizationId, request));
    }

    @GetMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<TenantAdminResponse> getTenantAdmin(@PathVariable Long organizationId) {
        return ResponseEntity.ok(organisationService.getTenantAdmin(organizationId));
    }

    @PutMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<TenantAdminResponse> updateTenantAdmin(@PathVariable Long organizationId,
                                                                 @Valid @RequestBody TenantAdminRequest request) {
        return ResponseEntity.ok(organisationService.updateTenantAdmin(organizationId, request));
    }

    @DeleteMapping("/{organizationId}/tenant-admin")
    public ResponseEntity<Void> deleteTenantAdmin(@PathVariable Long organizationId) {
        organisationService.deleteTenantAdmin(organizationId);
        return ResponseEntity.noContent().build();
    }

}