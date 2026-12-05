import axios from 'axios';

const baseURL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080/api/v1';

export const getPublishedDrives = () =>
  axios.get(`${baseURL}/public/drives`);

export const getPublicDrive = (slug) =>
  axios.get(`${baseURL}/public/drives/${slug}`);

export const sendApplicantOtp = (email) =>
  axios.post(`${baseURL}/public/otp/send`, { email });

export const verifyApplicantOtp = (email, otpCode) =>
  axios.post(`${baseURL}/public/otp/verify`, { email, otpCode });

export const submitPublicApplication = (slug, data) =>
  axios.post(`${baseURL}/public/drives/${slug}/apply`, data);
