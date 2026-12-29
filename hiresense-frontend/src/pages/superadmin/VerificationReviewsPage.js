import React, { useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import AppealReviewers from './AppealReviewers';
import { useAuth } from '../../context/AuthContext';
import { PortalLayout } from '../../components/ui';
import SuperAdminLayout from '../../components/SuperAdminLayout';
import { DataPagination } from '../../components/ui';
import { DomainCheck, labels } from '../../components/VerificationPanel';
import VerifiedBadge, { dateLabel } from '../../components/ui/VerifiedBadge';
import api from '../../api/axiosInstance';
import useDirectory from '../../utils/useDirectory';
import { friendlyError } from '../../utils/friendlyError';

function ReviewDialog({ item, onClose, onSuccess }) {
  const company = !!item.companyName;
  const revoke = item.status === 'APPROVED';
  const [action, setAction] = useState(revoke ? 'REVOKED' : '');
  const [method, setMethod] = useState(company ? 'OFFICIAL_CONTACT' : 'LIVE_ID');
  const [matched, setMatched] = useState(false);
  const [authority, setAuthority] = useState(false);
  const [documentExpiry, setExpiry] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const approve = action === 'APPROVED';
  const valid = action && (approve ? matched && authority && (company || documentExpiry) : reason.trim());
  const save = async () => {
    setSaving(true);
    try {
      await api.post('/badges/reviews/' + item.id, approve
        ? { action, method, matched, authority, documentExpiry: company ? null : documentExpiry }
        : { action, reason });
      onSuccess();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };
  return <Dialog open fullWidth maxWidth="sm" onClose={() => !saving && onClose()}>
    <DialogTitle>{company ? 'Company review' : 'Identity review'}</DialogTitle>
    <DialogContent dividers>
      <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
        <Box>
          <Typography fontWeight={700}>{item.companyName || item.fullName}</Typography>
          {company && <Typography>{item.legalName} / {item.jurisdiction} / {item.registration}</Typography>}
          <Typography variant="body2">{company && item.fullName + ' / '}{item.email}</Typography>
        </Box>
        {revoke ? <Alert severity="warning">Revoking hides this badge everywhere. The applicant can request a new review.</Alert> : <>
          <Alert severity="info">{company
            ? 'Check the business in an independent registry. Verify the representative through a published company contact or the exact DNS record below.'
            : 'Contact the applicant at this email to arrange a live check. Compare their face and account name to a valid photo ID. Never request a copy, record the meeting or enter ID numbers.'}</Alert>
          {company && <DomainCheck request={item} />}
          <TextField select label="Decision" value={action} onChange={e => setAction(e.target.value)}>
            <MenuItem value="APPROVED">Approve badge</MenuItem>
            <MenuItem value="CHANGES">Request changes</MenuItem>
            <MenuItem value="DECLINED">Decline request</MenuItem>
          </TextField>
        </>}
        {approve && <>
          {company ? <TextField select label="Representative check" value={method}
            onChange={e => { setMethod(e.target.value); setAuthority(false); }}>
            <MenuItem value="OFFICIAL_CONTACT">Independent business contact</MenuItem>
            {item.domainToken && <MenuItem value="DNS">Domain record and authority check</MenuItem>}
          </TextField> : <TextField type="date" label="Document expiry" InputLabelProps={{ shrink: true }}
            value={documentExpiry} onChange={e => setExpiry(e.target.value)} />}
          <FormControlLabel control={<Checkbox checked={matched} onChange={e => setMatched(e.target.checked)} />}
            label={company ? 'I matched the registered business to the company shown on jobs.' : 'The ID is current and matches the account name.'} />
          <FormControlLabel control={<Checkbox checked={authority} onChange={e => setAuthority(e.target.checked)} />}
            label={company ? method === 'DNS' ? 'I checked the exact TXT record and confirmed representative authority.'
              : 'I confirmed authority through an independent business contact.' : 'I matched the person to the photo in a live meeting.'} />
        </>}
        {action && !approve && <TextField label="Reason and next step for the applicant" multiline minRows={3}
          value={reason} onChange={e => setReason(e.target.value)} inputProps={{ maxLength: 500 }}
          helperText="Keep document numbers and other sensitive details out of this message." />}
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </DialogContent>
    <DialogActions><Button onClick={onClose} disabled={saving}>Cancel</Button>
      <Button variant="contained" color={revoke || action === 'DECLINED' ? 'error' : 'primary'}
        onClick={save} disabled={!valid || saving}>{saving ? 'Saving...' : revoke ? 'Revoke badge' : 'Save decision'}</Button>
    </DialogActions>
  </Dialog>;
}

export default function VerificationReviewsPage() {
  const [status, setStatus] = useState('PENDING');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [saved, setSaved] = useState(false);
  const { items, loading, pagination, error, reload } = useDirectory('/badges/reviews', { status, q });
  const appeals = useAuth().role === 'BADGE_REVIEWER';
  const Layout = appeals ? PortalLayout : SuperAdminLayout;
  const layoutProps = appeals ? { portalLabel: 'Appeals', homePath: '/appeals', avatarFallback: 'R',
    navItems: [{ label: 'Appeals', path: '/appeals' }] } : {};
  return <Layout {...layoutProps}>
    <Stack spacing={2} maxWidth={960}>
      <Stack direction={{ xs:'column', sm:'row' }} alignItems={{ sm:'center' }} justifyContent="space-between" spacing={1}>
        <Typography variant="h4" component="h1">{appeals ? 'Appeal reviews' : 'Verification reviews'}</Typography>
        {!appeals && <AppealReviewers />}
      </Stack>
      <Typography color="text.secondary">Check company credentials and optional candidate identities. Review the oldest requests first.</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField fullWidth size="small" label="Search name, company or email" value={q} onChange={e => setQ(e.target.value)} />
        {!appeals && <TextField select size="small" sx={{ minWidth: 210 }} label="Status" value={status} onChange={e => setStatus(e.target.value)}>
          {Object.entries(labels).map(([key,label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
        </TextField>}
        <Button onClick={reload}>Refresh</Button>
      </Stack>
      {saved && <Alert severity="success" onClose={() => setSaved(false)}>Decision saved.</Alert>}
      {loading ? <LinearProgress aria-label="Loading reviews" /> : error ? <Alert severity="error">{error}</Alert> :
        !items.length ? <Alert severity="info">No requests match this view.</Alert> : items.map(item =>
          <Card key={item.id} variant="outlined"><CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} alignItems={{ sm: 'center' }}>
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Stack spacing={1} direction="row" alignItems="center" flexWrap="wrap" useFlexGap>
                  <Chip size="small" label={item.companyName ? 'Company' : 'Identity'} />
                  <Typography variant="caption">Requested {dateLabel(item.submittedAt)}</Typography>
                  {item.appeal && <Chip size="small" color="warning" label="Second review" />}
                  <VerifiedBadge badge={item.badge} />
                </Stack>
                <Typography variant="h6" mt={1}>{item.companyName || item.fullName}</Typography>
                <Typography variant="body2" color="text.secondary">{item.email}</Typography>
                {item.reason && <Typography variant="body2" mt={1}>{item.reason}</Typography>}
              </Box>
              {['PENDING','APPROVED'].includes(status) && (item.canReview
                ? <Button variant="outlined" onClick={() => { setSelected(item); setSaved(false); }}>{item.badge ? 'Revoke' : 'Review'}</Button>
                : <Typography variant="body2">Another reviewer is required</Typography>)}
            </Stack>
          </CardContent></Card>)}
      <DataPagination {...pagination} />
      {selected && <ReviewDialog item={selected} onClose={() => setSelected(null)}
        onSuccess={() => { setSelected(null); setSaved(true); reload(); }} />}
    </Stack>
  </Layout>;
}
