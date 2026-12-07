import axiosInstance from './axiosInstance';

export const getCandidates = (hiringDriveId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/candidates`);

export const createCandidate = (hiringDriveId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates`, data);

export const updateCandidate = (hiringDriveId, candidateId, data) =>
  axiosInstance.put(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}`, data);

export const deleteCandidate = (hiringDriveId, candidateId) =>
  axiosInstance.delete(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}`);

export const recalculateAtsScores = (hiringDriveId, candidateId = null) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/recalculate-ats`, null, {
    params: candidateId ? { candidateId } : {},
  });

export const uploadCandidatesExcel = (hiringDriveId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  return axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const importCandidatesFromUrl = (hiringDriveId, url) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/import-url`, null, {
    params: { url },
  });

export const updateCandidateDecision = (hiringDriveId, candidateId, status, decisionNotes, sendEmail = false) =>
  axiosInstance.patch(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/decision`, {
    status,
    decisionNotes,
    sendEmail,
  });

export const getCandidateHistory = (hiringDriveId, candidateId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/history`);

export const bulkAtsFilter = (hiringDriveId, payload) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/ats-filter`, payload);

export const reopenCandidate = (hiringDriveId, candidateId, targetStatus = 'IMPORTED', notes = '') =>
  axiosInstance.patch(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/reopen`, {
    targetStatus,
    notes,
  });
