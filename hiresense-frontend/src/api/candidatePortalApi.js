import axiosInstance from './axiosInstance';

export const getMyApplications = () =>
  axiosInstance.get('/candidate-portal/applications');

export const getOpenDrives = () =>
  axiosInstance.get('/candidate-portal/drives');

export const getAssessmentForCandidate = (roundId) =>
  axiosInstance.get(`/candidate-portal/assessments/${roundId}`);

export const submitAssessment = (roundId, payload) =>
  axiosInstance.post(`/candidate-portal/assessments/${roundId}/submit`, payload);

export const saveRoundAssessment = (hiringDriveId, roundId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/assessment`, data);

export const getRoundAssessment = (hiringDriveId, roundId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/assessment`);
