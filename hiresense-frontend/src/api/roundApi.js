import axiosInstance from './axiosInstance';

export const getRounds = (hiringDriveId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/rounds`);

export const createRound = (hiringDriveId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds`, data);

export const updateRound = (hiringDriveId, roundId, data) =>
  axiosInstance.put(`/hiring-drives/${hiringDriveId}/rounds/${roundId}`, data);

export const deleteRound = (hiringDriveId, roundId) =>
  axiosInstance.delete(`/hiring-drives/${hiringDriveId}/rounds/${roundId}`);

export const shortlistCandidates = (hiringDriveId, roundId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/shortlist`, data);

export const autoShortlistCandidates = (hiringDriveId, roundId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/auto-shortlist`, data);

export const recordBulkRoundScores = (hiringDriveId, roundId, scores) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/scores`, { scores });

export const inviteCandidatesToRound = (hiringDriveId, roundId) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/invite`);
