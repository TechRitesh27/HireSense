import axiosInstance from './axiosInstance';

export const createInterviewer = (data) =>
  axiosInstance.post('/users/interviewers', data);

export const getInterviewers = () =>
  axiosInstance.get('/users/interviewers');

export const getMyProfile = () =>
  axiosInstance.get('/users/me/profile');

export const updateMyProfile = (data) =>
  axiosInstance.put('/users/me/profile', data);
