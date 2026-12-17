import axiosInstance from './axiosInstance';

export const getHiringDrives = () =>
  axiosInstance.get('/hiring-drives');

export const createHiringDrive = (data) =>
  axiosInstance.post('/hiring-drives', data);

export const updateHiringDriveStatus = (hiringDriveId, status) =>
  axiosInstance.patch(`/hiring-drives/${hiringDriveId}/status`, { status });

export const updateAcceptingApplications = (hiringDriveId, accepting) =>
  axiosInstance.patch(`/hiring-drives/${hiringDriveId}/applications-status?accepting=${accepting}`);

export const getDriveOperations = (hiringDriveId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/operations`);

export const updateHiringDrivePost = (hiringDriveId, data) =>
  axiosInstance.patch(`/hiring-drives/${hiringDriveId}/post`, data);

export const suggestRequiredSkills = (payload) =>
  axiosInstance.post('/hiring-drives/suggest-skills', payload);
