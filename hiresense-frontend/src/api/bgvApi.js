import axiosInstance from './axiosInstance';

export const initiateAdminBgv = (hiringDriveId, candidateId, sendEmail = true, checks = null) =>
  axiosInstance.post(
    `/hiring-drives/${hiringDriveId}/candidates/${candidateId}/bgv/initiate?sendEmail=${sendEmail}`,
    checks ? { checks } : {}
  );

export const addAdminBgvCheck = (hiringDriveId, candidateId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/bgv/checks`, data);

export const removeAdminBgvCheck = (hiringDriveId, checkId) =>
  axiosInstance.delete(`/hiring-drives/${hiringDriveId}/bgv/checks/${checkId}`);

export const getAdminBgvCase = (hiringDriveId, candidateId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/bgv`);

export const reviewAdminBgvCheck = (hiringDriveId, checkId, data) =>
  axiosInstance.patch(`/hiring-drives/${hiringDriveId}/bgv/checks/${checkId}`, data);

export const getMyBgvCases = () =>
  axiosInstance.get('/candidate/bgv');

export const submitCandidateBgvCheck = (checkId, data) =>
  axiosInstance.post(`/candidate/bgv/checks/${checkId}/submit`, data);
