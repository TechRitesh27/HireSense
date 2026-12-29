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

export const submitCandidateBgvCheck = (checkId, file, notes) => {
  const data = new FormData();
  data.append('file', file);
  data.append('notes', notes);
  return axiosInstance.post('/candidate/bgv/checks/' + checkId + '/submit', data, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export async function downloadProof(drive, check) {
  const response = await axiosInstance.get('/hiring-drives/' + drive + '/verification/' + check + '/file', {responseType:'blob'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(response.data);
  link.download = response.headers['content-disposition']?.includes('.docx') ? 'verification.docx' : 'verification.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
