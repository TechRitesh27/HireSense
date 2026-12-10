import axiosInstance from './axiosInstance';

export const getPermissionCatalog = () =>
  axiosInstance.get('/rbac/permissions');

export const getRbacRoles = () =>
  axiosInstance.get('/rbac/roles');

export const createRbacRole = (data) =>
  axiosInstance.post('/rbac/roles', data);

export const updateRbacRole = (roleId, data) =>
  axiosInstance.put(`/rbac/roles/${roleId}`, data);

export const deleteRbacRole = (roleId) =>
  axiosInstance.delete(`/rbac/roles/${roleId}`);

export const getRbacMembers = () =>
  axiosInstance.get('/rbac/members');

export const getAuthorizedSignatories = () =>
  axiosInstance.get('/rbac/signatories');

export const inviteRbacMember = (data) =>
  axiosInstance.post('/rbac/members/invite', data);

export const assignRbacMemberRole = (userId, data) =>
  axiosInstance.put(`/rbac/members/${userId}/role`, data);

export const getActivityLogs = (category = 'ALL') =>
  axiosInstance.get(`/activity-logs${category && category !== 'ALL' ? `?category=${category}` : ''}`);
