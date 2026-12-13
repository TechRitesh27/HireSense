import axiosInstance from './axiosInstance';

export const getMyReputation = () =>
  axiosInstance.get('/candidate/reputation');

export const getGlobalTalentLeaderboard = (search = '', minPoints = 0) =>
  axiosInstance.get('/leaderboard/talent', {
    params: {
      ...(search ? { search } : {}),
      ...(minPoints > 0 ? { minPoints } : {}),
    },
  });
