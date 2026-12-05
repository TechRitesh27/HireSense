import axiosInstance from './axiosInstance';

export const login = (email, password) =>
  axiosInstance.post('/auth/login', { email, password });

export const register = (data) =>
  axiosInstance.post('/auth/register', data);

export const activateAccount = (data) =>
  axiosInstance.post('/auth/activate', data);

export const resendOtp = (email) =>
  axiosInstance.post('/auth/resend-otp', { email });

export const registerCompanySelfService = (data) =>
  axiosInstance.post('/auth/register-company', data);

export const registerMemberByDomain = (data) =>
  axiosInstance.post('/auth/register-member', data);

export const registerCandidateSelfService = (data) =>
  axiosInstance.post('/auth/register-candidate', data);
