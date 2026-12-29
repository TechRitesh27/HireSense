package com.p99softtraining.hiresense.service;

import com.p99softtraining.hiresense.dto.request.CreateHiringDriveRequest;
import com.p99softtraining.hiresense.dto.request.UpdateHiringDrivePostRequest;
import com.p99softtraining.hiresense.dto.request.UpdateHiringDriveStatusRequest;
import com.p99softtraining.hiresense.dto.response.DriveOperationsResponse;
import com.p99softtraining.hiresense.dto.response.HiringDriveResponse;

import java.util.List;
import java.util.UUID;

public interface HiringDriveService {

    HiringDriveResponse createHiringDrive(CreateHiringDriveRequest request);

    List<HiringDriveResponse> getHiringDrivesForCurrentCompany();

    DirectoryService.Page<HiringDriveResponse> searchDrives(DirectoryService.Search search,
            com.p99softtraining.hiresense.enums.HiringDriveStatus status, UUID id);

    HiringDriveResponse updateStatus(UUID hiringDriveId, UpdateHiringDriveStatusRequest request);

    HiringDriveResponse updateAcceptingApplications(UUID hiringDriveId, boolean accepting);

    HiringDriveResponse updatePost(UUID hiringDriveId, UpdateHiringDrivePostRequest request);

    DriveOperationsResponse getDriveOperations(UUID hiringDriveId);

    List<String> suggestRequiredSkills(String title, String jobDescription, String query);
}
