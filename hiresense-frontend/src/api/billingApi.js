import axiosInstance from './axiosInstance';

export const getSubscriptionPacks = (includeInactive = false) =>
  axiosInstance.get('/billing/packs', { params: { includeInactive } });

export const createSubscriptionPack = (data) =>
  axiosInstance.post('/billing/packs', data);

export const toggleSubscriptionPack = (packId) =>
  axiosInstance.patch(`/billing/packs/${packId}/toggle`);

export const assignPackToCompany = (companyId, packId) =>
  axiosInstance.post(`/billing/companies/${companyId}/assign-pack`, { packId });

export const subscribeCurrentCompany = (packId) =>
  axiosInstance.post('/billing/subscribe', { packId });

export const createTestCheckoutOrder = (packId) =>
  axiosInstance.post('/billing/checkout/create-order', { packId });

export const verifyTestCheckoutPayment = (payload) =>
  axiosInstance.post('/billing/checkout/verify', payload);

export const getCompanyBillingDashboard = () =>
  axiosInstance.get('/billing/company/dashboard');

export const getSuperAdminDashboard = () =>
  axiosInstance.get('/billing/super-admin/dashboard');
