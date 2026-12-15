import axiosInstance from './axiosInstance';

export const startOrResumeAiInterview = (roundId) =>
  axiosInstance.post(`/candidate/ai-interviews/rounds/${roundId}/start`);

export const submitAiInterviewAnswer = (sessionId, answer) =>
  axiosInstance.post(`/candidate/ai-interviews/sessions/${sessionId}/answer`, { answer });

export const finishAiInterviewEarly = (sessionId) =>
  axiosInstance.post(`/candidate/ai-interviews/sessions/${sessionId}/finish`);

export const getAdminAiInterviewTranscripts = (hiringDriveId, candidateId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/ai-interviews`);
