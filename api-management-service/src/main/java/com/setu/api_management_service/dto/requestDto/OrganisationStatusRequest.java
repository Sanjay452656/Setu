package com.setu.api_management_service.dto.requestDto;

import com.setu.api_management_service.entity.OrganizationStatus;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class OrganisationStatusRequest {

    @NotNull
    private OrganizationStatus status;
}
