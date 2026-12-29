import api from './axiosInstance';
import { getReadyCandidates } from './roundApi';

jest.mock('./axiosInstance', () => ({ get: jest.fn() }));

const rows = Array.from({ length: 101 }, (_, i) => ({ candidateId: String(i), score: 80, state: 'READY' }));

test('bulk preview reads all ready pages including ties on a page boundary', async () => {
  api.get.mockResolvedValueOnce({ data: { total: 101, page: 0, items: rows.slice(0,100) } })
    .mockResolvedValueOnce({ data: { total: 101, page: 1, items: rows.slice(100) } });
  expect(await getReadyCandidates('/test', 101)).toEqual(rows);
  expect(api.get).toHaveBeenLastCalledWith('/test', expect.objectContaining({ params: { page: 1, size: 100, filter: 'READY' } }));
});

test('changed results cannot silently create an incomplete draft', async () => {
  api.get.mockResolvedValueOnce({ data: { total: 2, page: 0, items: [rows[0],rows[0]] } });
  await expect(getReadyCandidates('/test', 2)).rejects.toThrow('Results changed');
  api.get.mockResolvedValueOnce({ data: { total: 1, page: 0, items: [rows[0]] } });
  await expect(getReadyCandidates('/test', 2)).rejects.toThrow('Results changed');
});
