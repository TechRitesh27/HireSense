import { suggestDecisions } from './roundDecisions';

const rows = [
  { candidateId: 'a', state: 'READY', score: 80 },
  { candidateId: 'b', state: 'READY', score: 95 },
  { candidateId: 'c', state: 'READY', score: 80 },
  { candidateId: 'd', state: 'READY', score: 70 },
  { candidateId: 'e', state: 'READY', score: 45 },
  { candidateId: 'f', state: 'SELECTED', score: 99 },
  { candidateId: 'g', state: 'PENDING', score: null },
  { candidateId: 'h', state: 'MOVED', score: 55 },
  { candidateId: 'i', state: 'REJECTED', score: 12 },
];

test('includes the cutoff and leaves below-cutoff and pending results unchanged by default', () => {
  expect(suggestDecisions(rows, 70, 0, false, true)).toEqual({
    a: 'ADVANCE', b: 'ADVANCE', c: 'ADVANCE', d: 'ADVANCE',
  });
});

test('preserves ties and only rejects below cutoff when requested', () => {
  expect(suggestDecisions(rows, 70, 2, true, true)).toEqual({
    a: 'ADVANCE', b: 'ADVANCE', c: 'ADVANCE', e: 'REJECT',
  });
});

test('uses selection for the final round and excludes decided and missing scores', () => {
  expect(suggestDecisions(rows, 0, 1, false, null)).toEqual({ b: 'SELECT' });
  expect(suggestDecisions(rows, 100, 5, false, null)).toEqual({});
});
