// Build an editable draft. A top-N limit never splits tied scores or rejects the overflow.
export function suggestDecisions(rows, cutoff, limit, rejectBelow, nextRound) {
  const ready = rows.filter(r => r.state === 'READY' && Number.isFinite(r.score));
  const passing = ready.filter(r => r.score >= cutoff).sort((a, b) => b.score - a.score);
  const boundary = limit && passing.length > limit ? passing[limit - 1].score : cutoff;
  const draft = {};
  ready.forEach(row => {
    if (row.score >= boundary) draft[row.candidateId] = nextRound ? 'ADVANCE' : 'SELECT';
    else if (row.score < cutoff && rejectBelow) draft[row.candidateId] = 'REJECT';
  });
  return draft;
}
