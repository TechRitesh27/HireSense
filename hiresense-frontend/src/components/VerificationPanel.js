import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, FormControlLabel, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import { ShieldOutlined } from '@mui/icons-material';
import api from '../api/axiosInstance';
import { friendlyError } from '../utils/friendlyError';
import VerifiedBadge from './ui/VerifiedBadge';

export const labels = { PENDING: 'Under review', CHANGES: 'Changes requested', DECLINED: 'Declined',
  APPROVED: 'Approved', REVOKED: 'Revoked', WITHDRAWN: 'Withdrawn', EXPIRED: 'Expired' };

export function DomainCheck({ request }) {
  if (!request.domainToken) return null;
  return <Box sx={{ bgcolor: 'background.default', p: 1.75, borderRadius: 2, overflowWrap: 'anywhere' }}>
    <Typography variant="body2" fontWeight={700}>DNS TXT record</Typography>
    <Typography variant="body2" component="code" display="block">_hireflow.{request.domain}</Typography>
    <Typography variant="body2" component="code">hireflow-verification={request.domainToken}</Typography>
  </Box>;
}

export default function VerificationPanel({ company = false, revision }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remove, setRemove] = useState(null);
  const run = useCallback(async action => {
    setBusy(true);
    setError('');
    try {
      const result = await action();
      setData(result.data);
      setEditing(false);
      setForm({});
    } catch (e) {
      setError(friendlyError(e, 'Could not update your verification. Refresh and try again.'));
    } finally {
      setBusy(false);
      setRemove(null);
    }
  }, []);
  const refresh = useCallback(() => run(() => api.get('/badges/mine')), [run]);
  useEffect(() => { refresh(); }, [refresh, revision]);
  const request = data?.request;
  const status = request?.status;
  const active = status === 'APPROVED' || status === 'PENDING';
  const title = company ? 'Company verification' : 'Identity verification';
  const start = () => {
    setForm({ legalName: request?.legalName || data.companyName, jurisdiction: request?.jurisdiction || '',
      registration: request?.registration || '', previousId: request?.id, consent: false });
    setEditing(true);
  };
  return <Card variant="outlined" sx={{ maxWidth: 820, overflowWrap: 'anywhere' }}>
    {busy && <LinearProgress aria-label="Updating verification" />}
    <CardContent><Stack spacing={2}>
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <ShieldOutlined color="primary" />
        <Typography variant="h6" component="h2">{title}</Typography>
        {request?.badge ? <VerifiedBadge badge={request.badge} /> : status &&
          <Chip label={labels[status]} color={status === 'PENDING' ? 'info' : 'default'} size="small" />}
        <Button sx={{ ml: 'auto' }} size="small" disabled={busy} onClick={refresh}>Refresh</Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {data && <>
        <Box>
          <Typography fontWeight={700}>{data.companyName || data.fullName}</Typography>
          <Typography variant="body2" color="text.secondary">{data.email}</Typography>
        </Box>
        {!data.confirmed && <Alert severity="warning">Confirm your account email before requesting a check.</Alert>}
        {request?.reason && <Alert severity="warning">{request.reason}</Alert>}
        {!active && <Typography variant="body2">{company
          ? 'A platform reviewer will check the business registration and your authority to represent it. Approved companies get a visible badge on their jobs for up to a year.'
          : 'Optional. A reviewer can confirm your identity in a live meeting. Choose whether to share the badge each time you apply. Your scores stay separate.'}</Typography>}
        {status === 'PENDING' && <>
          <Alert severity="info">{company
            ? 'A reviewer will check your registration. Ask your website administrator to add the record below if available, or use an independent business contact.'
            : 'A platform reviewer will contact your confirmed email to arrange a live check. Have your current photo ID ready. Never email a copy.'} Pending requests expire after seven days.</Alert>
          <DomainCheck request={request} />
        </>}
        {request?.badge && <Typography variant="body2">{company
          ? 'Your badge is visible on your job listings. Withdraw it if your company or representative changes.'
          : 'Your badge stays private until you share it. Changing your saved name requires a new check.'}</Typography>}
        {data.sharedWith?.length > 0 && <>
          <Divider /><Typography variant="subtitle2">Shared applications</Typography>
          {data.sharedWith.map(g => <Stack key={g.applicationId} direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="body2">{g.title} at {g.company}</Typography>
            <Button size="small" disabled={busy} onClick={() => setRemove(g)}>Stop sharing</Button>
          </Stack>)}
        </>}
        {editing ? <Stack component="form" spacing={2} onSubmit={e => {
          e.preventDefault();
          run(() => api.post('/badges/mine', form));
        }}>
          {company && [['legalName','Registered business name',180],['jurisdiction','Registration country or region',100],
            ['registration','Business registration reference',100]].map(([key,label,maxLength]) =>
            <TextField required key={key} label={label} value={form[key]} inputProps={{ maxLength }}
              onChange={e => setForm({ ...form, [key]: e.target.value })} />)}
          <Typography variant="body2" color="text.secondary">{company
            ? 'Platform reviewers use these details to check public business records. Registration details stay private.'
            : 'Show your photo and name live. Cover unrelated details. We keep a review record and expiry date without storing an ID image or number.'}</Typography>
          <FormControlLabel control={<Checkbox checked={form.consent} onChange={e => setForm({ ...form, consent: e.target.checked })} />}
            label={company ? 'I am authorized to represent this company and agree to this check.' : 'I agree to a live identity check and contact by email to arrange it.'} />
          <Stack direction="row" spacing={1}>
            <Button variant="contained" type="submit" disabled={busy || !form.consent}>Submit request</Button>
            <Button disabled={busy} onClick={() => setEditing(false)}>Cancel</Button>
          </Stack>
        </Stack> : active
          ? <Button sx={{ alignSelf: 'flex-start' }} color="error" disabled={busy} onClick={() => setRemove(request)}>
              {request.badge ? 'Withdraw badge' : 'Withdraw request'}</Button>
          : <Button variant="outlined" sx={{ alignSelf: 'flex-start' }} disabled={busy || !data.confirmed} onClick={start}>
              {status === 'DECLINED' || status === 'REVOKED' ? 'Request another review' : status === 'CHANGES'
                ? 'Correct and resubmit' : company ? 'Verify company' : 'Request identity check'}</Button>}
      </>}
    </Stack></CardContent>
    <Dialog open={!!remove} onClose={() => !busy && setRemove(null)}>
      <DialogTitle>{remove?.applicationId ? 'Stop sharing this badge?' : 'Withdraw verification?'}</DialogTitle>
      <DialogContent>{remove?.applicationId ? 'This employer will lose access for this application.'
        : 'This ends the current check and hides any active badge everywhere. You can request a fresh check later.'}</DialogContent>
      <DialogActions><Button disabled={busy} onClick={() => setRemove(null)}>Cancel</Button>
        <Button color="error" disabled={busy} onClick={() => run(() => api.delete(remove.applicationId
          ? '/badges/shares/' + remove.applicationId : '/badges/mine/' + remove.id))}>Confirm</Button>
      </DialogActions>
    </Dialog>
  </Card>;
}
