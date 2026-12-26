package com.setu.api_management_service.controller;

import com.setu.api_management_service.dto.requestDto.TenantOrganizationRequest;
import com.setu.api_management_service.dto.responseDto.OrganisationResponse;
import com.setu.api_management_service.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tenant/organization")
public class TenantOrganizationController {

    private final OrganizationService organisationService;

    public TenantOrganizationController(OrganizationService organisationService) {
        this.organisationService = organisationService;
    }

    @GetMapping
    public ResponseEntity<OrganisationResponse> getOwnOrganization() {
        return ResponseEntity.ok(organisationService.getOwnOrganization());
    }

    @PutMapping
    public ResponseEntity<OrganisationResponse> updateOwnOrganization(
            @Valid @RequestBody TenantOrganizationRequest request) {
        return ResponseEntity.ok(organisationService.updateOwnOrganization(request));
    }
}