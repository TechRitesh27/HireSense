import axios from 'axios';

const baseURL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080/api/v1';

export const getPublishedDrives = () =>
  axios.get(`${baseURL}/public/drives`);

export const getPublicDrive = (slug) =>
  axios.get(`${baseURL}/public/drives/${slug}`);

export const checkPublicEmailApplied = (slug, email) =>
  axios.get(`${baseURL}/public/drives/${slug}/check-email`, { params: { email } });

export const sendApplicantOtp = (email, driveSlug) =>
  axios.post(`${baseURL}/public/otp/send`, { email, driveSlug });

export const verifyApplicantOtp = (email, otpCode) =>
  axios.post(`${baseURL}/public/otp/verify`, { email, otpCode });

export const uploadPublicResume = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return axios.post(`${baseURL}/public/resumes/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const getPublicResumeBlob = (filename) =>
  axios.get(`${baseURL}/public/resumes/${encodeURIComponent(filename)}`, {
    responseType: 'blob',
  });

export const deletePublicResume = (filename) =>
  axios.delete(`${baseURL}/public/resumes/${encodeURIComponent(filename)}`);

export const submitPublicApplication = (slug, data) =>
  axios.post(`${baseURL}/public/drives/${slug}/apply`, data);
