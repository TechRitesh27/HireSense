import axiosInstance from './axiosInstance';

export const getMyApplications = () =>
  axiosInstance.get('/candidate-portal/applications');

export const getMyCandidateProfile = () =>
  axiosInstance.get('/candidate-portal/profile');

export const updateMyCandidateProfile = (data) =>
  axiosInstance.put('/candidate-portal/profile', data);

export const deleteMyCandidateResume = () =>
  axiosInstance.delete('/candidate-portal/profile/resume');

export const applyAuthenticated = (slug, data) =>
  axiosInstance.post(`/candidate-portal/apply/${slug}`, data);

export const getOpenDrives = () =>
  axiosInstance.get('/candidate-portal/drives');

export const getAssessmentForCandidate = (roundId) =>
  axiosInstance.get(`/candidate-portal/assessments/${roundId}`);

export const submitAssessment = (roundId, payload) =>
  axiosInstance.post(`/candidate-portal/assessments/${roundId}/submit`, payload);

export const runCandidateCode = (roundId, payload) =>
  axiosInstance.post(`/candidate-portal/assessments/${roundId}/run`, payload);

export const saveRoundAssessment = (hiringDriveId, roundId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/assessment`, data);

export const getRoundAssessment = (hiringDriveId, roundId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/assessment`);

export const generateRoundAssessment = (hiringDriveId, roundId, payload) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/assessment/generate`, payload);

export const getRoundSubmissions = (hiringDriveId, roundId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/assessment/submissions`);
