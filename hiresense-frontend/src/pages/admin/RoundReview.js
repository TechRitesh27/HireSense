import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, MenuItem, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { ArrowForward, Refresh } from '@mui/icons-material';
import { Link } from 'react-router-dom';
import { applyRoundDecisions, getReadyCandidates } from '../../api/roundApi';
import { DataPagination, PageLoader, usePagination } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import useDirectory from '../../utils/useDirectory';
import { friendlyError } from '../../utils/friendlyError';
import { suggestDecisions } from '../../utils/roundDecisions';

const labels = {
  ADVANCE: 'Advance', SELECT: 'Select', REJECT: 'Reject', HOLD: 'Review later',
  PENDING: 'Awaiting score', SELECTED: 'Selected', REJECTED: 'Rejected', MOVED: 'Moved on',
};

export default function RoundReview({ driveId, round, next, onSaved }) {
  const { hasPermission } = useAuth();
  const canDecide = hasPermission('RANKINGS_DECIDE');
  const [error, setError] = useState('');
  const [cutoff, setCutoff] = useState(String(round.cutoffScore ?? 0));
  const [limit, setLimit] = useState('');
  const [reject, setReject] = useState(false);
  const [draft, setDraft] = useState({});
  const [email, setEmail] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filled, setFilled] = useState(false);
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const path = '/hiring-drives/' + driveId + '/rounds/' + round.id + '/decisions/page';
  const { items: rows, loading, error: loadError, summary, pagination, reload } =
    useDirectory(path, { filter, q: query.trim() });
  const { all, ready, pending } = summary || { all: 0, ready: 0, pending: 0 };
  const [preparing, setPreparing] = useState(false);
  const draftRequest = useRef(null);
  useEffect(() => () => draftRequest.current?.abort(), []);

  const fill = async () => {
    setPreparing(true);
    setError('');
    const controller = new AbortController();
    draftRequest.current = controller;
    try {
      // Only an explicit bulk preview reads beyond the current page. Keep a snapshot
      // of the score for every choice so the server can reject a stale draft.
      const eligible = await getReadyCandidates(path, ready, controller.signal);
      const choices = suggestDecisions(eligible, +cutoff, +limit, reject, next);
      const preview = {};
      for (const row of eligible) {
        const action = choices[row.candidateId];
        if (action) preview[row.candidateId] = { ...row, action };
      }
      setDraft(preview);
      setFilled(true);
      setFilter('READY');
      setQuery('');
      pagination.onPageChange(0);
    } catch (err) {
      if (!controller.signal.aborted) setError(friendlyError(err, 'Could not prepare decisions. Refresh the results and try again.'));
    } finally {
      if (!controller.signal.aborted) setPreparing(false);
    }
  };

  const changed = Object.values(draft).filter(row => row.action !== 'HOLD');
  const previewPg = usePagination(changed, 25);
  const rejected = changed.filter(row => row.action === 'REJECT').length;
  const positive = next ? 'ADVANCE' : 'SELECT';
  const passing = changed.length - rejected;
  const recipients = changed.filter(r => r.email?.trim()).length;
  const valid = cutoff !== '' && +cutoff >= 0 && +cutoff <= 100 &&
    (!limit || (Number.isSafeInteger(+limit) && +limit > 0));
  const refresh = () => {
    setFilled(false);
    setDraft({});
    setFilter('ALL');
    setQuery('');
    setEmail(false);
    setReject(false);
    reload();
  };

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await applyRoundDecisions(driveId, round.id, {
        nextRoundId: next?.id ?? null,
        choices: changed.map(({ candidateId, score, action }) => ({ candidateId, score, action })),
        sendEmail: email,
      });
      onSaved(data.updated + (data.updated === 1 ? ' decision saved.' : ' decisions saved.') +
        (data.queued ? ' Email updates scheduled for ' + data.queued + '.' : ''));
    } catch (err) {
      onSaved('', friendlyError(err, 'Could not confirm these changes. Check results before trying again.'));
    } finally {
      setSaving(false);
      setConfirm(false);
      refresh();
    }
  };


  return (
    <Stack gap={2}>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
        <Typography variant="h6" sx={{ mr: 'auto' }}>{next ? 'Advance to ' + next.name : 'Final hiring decisions'}</Typography>
        <Button component={Link} to={'/admin/hiring-drives/' + driveId + '/rounds'} variant="outlined">
          Rounds &amp; scores
        </Button>
        <Button startIcon={<Refresh />} disabled={saving || preparing} onClick={() => { setError(''); refresh(); }}>Refresh</Button>
      </Stack>
      {canDecide && ready > 0 && (
        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Typography fontWeight={600} mb={0.5}>Prepare decisions</Typography>
          <Typography variant="body2" mb={2}>
            Prepare a draft for {ready === 1 ? 'one candidate' : 'all ' + ready + ' candidates'} awaiting a decision. You can adjust each choice.
            Ties stay together. You confirm before saving.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} flexWrap="wrap" gap={1.5} alignItems={{ sm: 'center' }}>
            <TextField disabled={preparing} size="small" label="Minimum score (%)" type="number" value={cutoff}
              inputProps={{ min: 0, max: 100 }} sx={{ width: { sm: 180 } }}
              onChange={e => { setCutoff(e.target.value); setFilled(false); setDraft({}); }} />
            <TextField disabled={preparing} size="small" label="Limit (optional)" type="number" value={limit}
              inputProps={{ min: 1, step: 1 }} sx={{ width: { sm: 165 } }}
              onChange={e => { setLimit(e.target.value); setFilled(false); setDraft({}); }} />
            <FormControlLabel control={<Checkbox disabled={preparing} checked={reject} onChange={e => { setReject(e.target.checked); setFilled(false); setDraft({}); }} />}
              label="Reject below cutoff" />
            <Button variant="contained" disabled={!valid || preparing || !!loadError} onClick={fill}>
              {preparing ? 'Preparing...' : 'Fill decisions'}
            </Button>
          </Stack>
          {filled && !changed.length && valid && <Alert severity="info" sx={{ mt: 1 }}>No decisions in the draft. Adjust the cutoff or choose an action for each candidate.</Alert>}
          {!valid && <Alert severity="warning" sx={{ mt: 1 }}>Enter a cutoff from 0 to 100 and a positive whole number for the optional limit.</Alert>}
          {valid && limit && passing > +limit && <Typography variant="body2" mt={1}>The draft exceeds the limit because of ties or individual choices.</Typography>}
        </Paper>
      )}
      <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
        {[
          ['ALL', 'All', all], ['READY', 'To decide', ready],
          ['PENDING', 'Awaiting score', pending], ['DONE', 'Decided', all - ready - pending],
        ].map(([key, name, count]) => (
          <Button key={key} size="small" aria-pressed={filter === key} variant={filter === key ? 'contained' : 'outlined'}
            onClick={() => { setFilter(key); pagination.onPageChange(0); }}>{name} ({count})</Button>
        ))}
        <TextField size="small" type="search" inputProps={{ maxLength: 120 }} label="Find candidate" value={query}
          sx={{ ml: { md: 'auto' }, width: { xs: '100%', sm: 220 } }}
          onChange={e => { setQuery(e.target.value); pagination.onPageChange(0); }} />
      </Stack>
      <Paper variant="outlined">
        {loadError && <Alert severity="error" action={<Button onClick={reload}>Try again</Button>}>{loadError}</Alert>}
        {loading && <PageLoader variant="table" message="Loading results..." />}
        {!loading && !loadError && !rows.length && <Typography color="text.secondary" p={3}>
          {all ? 'No candidates match this filter.' : 'No candidates in this round yet.'}
        </Typography>}
        {rows.map(r => (
          <Stack direction="row" alignItems="center" flexWrap="wrap" key={r.candidateId} gap={2}
            sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Box sx={{ flex: { xs: '1 1 100%', sm: '1 1 200px' }, minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography component={Link} target="_blank" rel="noopener" title="Open profile in a new tab" to={'/admin/candidates/' + r.candidateId + '?drive=' + driveId}
                state={{ candidateName: r.fullName, hiringDriveId: driveId }}
                sx={{ fontWeight: 600, color: 'primary.dark', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>
                {r.fullName}
              </Typography>
              <Typography variant="body2">{r.email}</Typography>
            </Box>
            <Box sx={{ minWidth: 92, mr: { xs: 'auto', sm: 0 } }}>
              {r.score != null && <Typography fontWeight={600}>{r.score}%</Typography>}
              {r.state === 'READY' && valid && <Typography variant="caption" color="text.secondary">
                {r.score >= +cutoff ? 'Meets cutoff' : 'Below cutoff'}
              </Typography>}
            </Box>
            <Box sx={{ width: 165 }}>
              {r.state === 'READY' && canDecide ? (
                <TextField disabled={preparing} select fullWidth size="small" value={draft[r.candidateId]?.action || 'HOLD'}
                  SelectProps={{ SelectDisplayProps: { 'aria-label': 'Decision for ' + r.fullName, 'aria-labelledby': undefined } }}
                  onChange={e => setDraft({ ...draft, [r.candidateId]: { ...r, action: e.target.value } })}>
                  {['HOLD', positive, 'REJECT'].map(key => <MenuItem key={key} value={key}>{labels[key]}</MenuItem>)}
                </TextField>
              ) : <Chip label={labels[r.state] || 'Ready for review'} variant="outlined" />}
            </Box>
          </Stack>
        ))}
        <DataPagination {...pagination} />
      </Paper>
      {changed.length > 0 && (
        <Paper variant="outlined" sx={{ position: 'sticky', bottom: 8, p: 2, boxShadow: '0 4px 20px #10234912' }}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.5}>
            <Typography fontWeight={600} mr="auto">{labels[positive]} {passing} / Reject {rejected} / Unchanged {all - changed.length}</Typography>
            <Button disabled={preparing} onClick={() => { setFilled(false); setDraft({}); }}>Clear</Button>
            <Button variant="contained" endIcon={<ArrowForward />} disabled={preparing || !!loadError} onClick={() => { previewPg.setPage(0); setConfirm(true); }}>Review {changed.length} {changed.length === 1 ? 'decision' : 'decisions'}</Button>
          </Stack>
        </Paper>
      )}
      <Dialog open={confirm} fullWidth maxWidth="sm" onClose={() => { if (!saving) { setEmail(false); setConfirm(false); } }}>
        <DialogTitle>Confirm decisions for {round.name}</DialogTitle>
        <DialogContent dividers>
          <Typography fontWeight={600}>{labels[positive]} {passing}{next ? ' to ' + next.name : ''} / Reject {rejected}</Typography>
          <Typography variant="body2" mb={2}>Confirming updates everyone listed across all pages, including people hidden by your filters.</Typography>
          {previewPg.pagedItems.map(r => (
            <Stack key={r.candidateId} direction="row" alignItems="center" gap={1} py={1}>
              <Box sx={{ flex: 1, overflowWrap: 'anywhere' }}>{r.fullName}<Typography variant="body2">{r.email}</Typography></Box>
              <Typography>{r.score}%</Typography>
              <Chip label={labels[r.action]} color={r.action === 'REJECT' ? 'error' : 'primary'} />
            </Stack>
          ))}
          {changed.length > 25 && <DataPagination count={changed.length} page={previewPg.page} rowsPerPage={previewPg.rowsPerPage}
            rowsPerPageOptions={[25, 50, 100]} onPageChange={previewPg.setPage} onRowsPerPageChange={previewPg.setRowsPerPage} />}
        </DialogContent>
        <DialogActions sx={{ p: 2, flexWrap: 'wrap', gap: 1 }}>
          <FormControlLabel sx={{ mr: 'auto' }} control={<Checkbox disabled={saving || !recipients} checked={email} onChange={e => setEmail(e.target.checked)} />}
            label={'Email updates (' + recipients + ')'} />
          <Button disabled={saving} onClick={() => { setEmail(false); setConfirm(false); }}>Back</Button>
          <Button disabled={saving} variant="contained" onClick={save}>{saving ? 'Saving...' : email ? 'Confirm & notify' : 'Confirm decisions'}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
