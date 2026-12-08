import axiosInstance from './axiosInstance';

export const assignInterviewers = (hiringDriveId, candidateId, interviewerIds, interviewRoundId) =>
  axiosInstance.post(
    `/hiring-drives/${hiringDriveId}/candidates/${candidateId}/assignments`,
    { interviewerIds, interviewRoundId }
  );

export const getAssignmentsForDrive = (hiringDriveId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/assignments`);

export const removeAssignment = (hiringDriveId, candidateId, assignmentId) =>
  axiosInstance.delete(
    `/hiring-drives/${hiringDriveId}/candidates/${candidateId}/assignments/${assignmentId}`
  );

export const bulkAssignRoundInterviewers = (hiringDriveId, roundId, payload) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/assign-interviewers`, payload);
