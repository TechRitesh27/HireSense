import axiosInstance from './axiosInstance';

export const getDocumentTemplates = () =>
  axiosInstance.get('/document-templates');

export const createDocumentTemplate = (data) =>
  axiosInstance.post('/document-templates', data);

export const updateDocumentTemplate = (templateId, data) =>
  axiosInstance.put(`/document-templates/${templateId}`, data);

export const deleteDocumentTemplate = (templateId) =>
  axiosInstance.delete(`/document-templates/${templateId}`);

export const bulkCreateCandidateDocuments = (hiringDriveId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/documents/bulk`, data);

export const getAdminCandidateDocuments = (hiringDriveId, candidateId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/documents`);

export const generateAiDocumentDraft = (hiringDriveId, candidateId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/documents/ai-draft`, data);

export const createCandidateDocument = (hiringDriveId, candidateId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/candidates/${candidateId}/documents`, data);

export const companySignAndSendDocument = (hiringDriveId, documentId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/documents/${documentId}/sign-and-send`, data);

export const downloadAdminDocumentPdf = (hiringDriveId, documentId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/documents/${documentId}/pdf`, { responseType: 'blob' });

export const getMyCandidateDocuments = () =>
  axiosInstance.get('/candidate/documents');

export const candidateSignDocument = (documentId, data) =>
  axiosInstance.post(`/candidate/documents/${documentId}/sign`, data);

export const candidateDeclineDocument = (documentId, reason) =>
  axiosInstance.post(`/candidate/documents/${documentId}/decline`, { reason });

export const downloadCandidateDocumentPdf = (documentId) =>
  axiosInstance.get(`/candidate/documents/${documentId}/pdf`, { responseType: 'blob' });
