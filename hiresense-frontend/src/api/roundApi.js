import axiosInstance from './axiosInstance';

export const getRounds = (hiringDriveId) =>
  axiosInstance.get(`/hiring-drives/${hiringDriveId}/rounds`);

export const createRound = (hiringDriveId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds`, data);

export const updateRound = (hiringDriveId, roundId, data) =>
  axiosInstance.put(`/hiring-drives/${hiringDriveId}/rounds/${roundId}`, data);

export const deleteRound = (hiringDriveId, roundId) =>
  axiosInstance.delete(`/hiring-drives/${hiringDriveId}/rounds/${roundId}`);

export const shortlistCandidates = (hiringDriveId, roundId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/shortlist`, data);

export const autoShortlistCandidates = (hiringDriveId, roundId, data) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/auto-shortlist`, data);

export const recordBulkRoundScores = (hiringDriveId, roundId, scores) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/scores`, { scores });

export const inviteCandidatesToRound = (hiringDriveId, roundId) =>
  axiosInstance.post(`/hiring-drives/${hiringDriveId}/rounds/${roundId}/invite`);

export async function getReadyCandidates(path, expected, signal) {
  const rows = new Map();
  const size = 100;
  for (let page = 0; page * size < expected; page++) {
    const { data } = await axiosInstance.get(path, { params: { page, size, filter: 'READY' }, signal, timeout: 15000 });
    if (data.total !== expected || page !== data.page) throw new Error('Results changed');
    for (const row of data.items) rows.set(row.candidateId, row);
  }
  if (rows.size !== expected) throw new Error('Results changed');
  return Array.from(rows.values());
}

export const applyRoundDecisions = (driveId, roundId, batch) =>
  axiosInstance.post(`/hiring-drives/${driveId}/rounds/${roundId}/decisions`, batch);
