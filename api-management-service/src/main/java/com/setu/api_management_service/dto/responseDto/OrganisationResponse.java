package com.setu.api_management_service.dto.responseDto;

import com.setu.api_management_service.entity.Organization;
import com.setu.api_management_service.entity.OrganizationStatus;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class OrganisationResponse {

    private Long id;
    private String name;
    private String slug;
    private OrganizationStatus status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static OrganisationResponse from(Organization organization){
        return new OrganisationResponse(organization.getId(), organization.getName(), organization.getSlug(), organization.getStatus(), organization.getCreatedAt(), organization.getUpdatedAt());
    }
}
