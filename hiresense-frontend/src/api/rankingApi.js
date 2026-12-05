import axiosInstance from './axiosInstance';

export const getRankings = (hiringDriveId, roundId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/rankings`);

export const getOverallRankings = (hiringDriveId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/rankings/overall`);
