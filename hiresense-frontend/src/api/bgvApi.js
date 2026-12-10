import axiosInstance from './axiosInstance';

export const initiateAdminBgv = (hiringDriveId, candidateId, sendEmail = true) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/bgv/initiate?sendEmail=${sendEmail}`);

export const getAdminBgvCase = (hiringDriveId, candidateId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/bgv`);

export const reviewAdminBgvCheck = (hiringDriveId, checkId, data) =>
  axiosInstance.patch(`/hiring-drives/${hiringDriveId}/bgv/checks/${checkId}`, data);

export const getMyBgvCases = () =>
  axiosInstance.get('/candidate/bgv');

export const submitCandidateBgvCheck = (checkId, data) =>
  axiosInstance.post(`/candidate/bgv/checks/${checkId}/submit`, data);
