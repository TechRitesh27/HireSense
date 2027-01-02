import React, { useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import AppealReviewers from './AppealReviewers';
import { useAuth } from '../../context/AuthContext';
import { PortalLayout, DataPagination } from '../../components/ui';
import SuperAdminLayout from '../../components/SuperAdminLayout';
import { DomainCheck, labels } from '../../components/VerificationPanel';
import VerifiedBadge, { dateLabel } from '../../components/ui/VerifiedBadge';
import api from '../../api/axiosInstance';
import useDirectory from '../../utils/useDirectory';
import { friendlyError } from '../../utils/friendlyError';

const STATUS_CHIP_COLORS = {
  PENDING: 'info',
  CHANGES: 'warning',
  DECLINED: 'error',
  APPROVED: 'success',
  REVOKED: 'error',
  WITHDRAWN: 'default',
  EXPIRED: 'default',
};

const ACTION_MESSAGES = {
  APPROVED: 'Badge approved.',
  CHANGES: 'Changes requested. The applicant will see your note and can resubmit.',
  DECLINED: 'Request declined. The applicant can review your reason and request another review.',
  REVOKED: 'Badge revoked. It is now hidden everywhere.',
};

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
  const [showValidation, setShowValidation] = useState(false);
  const [saving, setSaving] = useState(false);
  const approve = action === 'APPROVED';
  const trimmedReason = reason.trim();

  const handleActionChange = (nextAction) => {
    setAction(nextAction);
    setError('');
    setShowValidation(false);
  };

  const validate = () => {
    if (!action) return 'Choose a decision before saving.';
    if (approve) {
      if (!company && !documentExpiry) return 'Enter the document expiry date before approving.';
      if (!matched || !authority) return 'Complete both verification checkboxes before approving.';
    } else if (!trimmedReason) {
      return action === 'CHANGES'
        ? 'Enter what changes the applicant needs to make.'
        : action === 'DECLINED'
        ? 'Enter the reason for declining / rejecting this request.'
        : 'Enter the reason for revoking this badge.';
    }
    return '';
  };

  const save = async () => {
    setShowValidation(true);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = approve
        ? { action, method, matched, authority, documentExpiry: company ? null : documentExpiry, reason: null }
        : { action, reason: trimmedReason, method: null, matched: false, authority: false, documentExpiry: null };
      await api.post('/badges/reviews/' + item.id, payload);
      onSuccess(action);
    } catch (e) {
      setError(friendlyError(e, 'Could not save your decision. Refresh the queue and try again.'));
      setSaving(false);
    }
  };

  const reasonLabel = action === 'CHANGES'
    ? 'Changes needed from the applicant'
    : action === 'DECLINED'
    ? 'Reason for declining / rejecting'
    : 'Reason for revoking badge';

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
          <TextField
            select
            required
            label="Decision"
            value={action}
            onChange={e => handleActionChange(e.target.value)}
            error={showValidation && !action}
            helperText={showValidation && !action ? 'Select Approve, Request changes, or Decline / reject.' : ''}
          >
            <MenuItem value="APPROVED">Approve badge</MenuItem>
            <MenuItem value="CHANGES">Request changes</MenuItem>
            <MenuItem value="DECLINED">Decline / reject request</MenuItem>
          </TextField>
        </>}
        {approve && <>
          {company ? <TextField select label="Representative check" value={method}
            onChange={e => { setMethod(e.target.value); setAuthority(false); setError(''); }}>
            <MenuItem value="OFFICIAL_CONTACT">Independent business contact</MenuItem>
            {item.domainToken && <MenuItem value="DNS">Domain record and authority check</MenuItem>}
          </TextField> : <TextField required type="date" label="Document expiry" InputLabelProps={{ shrink: true }}
            value={documentExpiry} onChange={e => { setExpiry(e.target.value); setError(''); }}
            error={showValidation && !documentExpiry} />}
          <FormControlLabel control={<Checkbox checked={matched} onChange={e => { setMatched(e.target.checked); setError(''); }} />}
            label={company ? 'I matched the registered business to the company shown on jobs.' : 'The ID is current and matches the account name.'} />
          <FormControlLabel control={<Checkbox checked={authority} onChange={e => { setAuthority(e.target.checked); setError(''); }} />}
            label={company ? method === 'DNS' ? 'I checked the exact TXT record and confirmed representative authority.'
              : 'I confirmed authority through an independent business contact.' : 'I matched the person to the photo in a live meeting.'} />
        </>}
        {action && !approve && <TextField
          required
          label={reasonLabel}
          multiline
          minRows={3}
          value={reason}
          onChange={e => { setReason(e.target.value); if (error) setError(''); }}
          inputProps={{ maxLength: 500 }}
          error={showValidation && !trimmedReason}
          helperText={`Required (${reason.length}/500). Keep document numbers and sensitive details out of this message.`}
        />}
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </DialogContent>
    <DialogActions><Button onClick={onClose} disabled={saving}>Cancel</Button>
      <Button
        variant="contained"
        color={revoke || action === 'DECLINED' ? 'error' : action === 'CHANGES' ? 'warning' : 'primary'}
        onClick={save}
        disabled={saving}
      >
        {saving ? 'Saving...' : revoke ? 'Revoke badge' : action === 'CHANGES' ? 'Request changes' : action === 'DECLINED' ? 'Decline request' : 'Save decision'}
      </Button>
    </DialogActions>
  </Dialog>;
}

export default function VerificationReviewsPage() {
  const [status, setStatus] = useState('PENDING');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [savedMessage, setSavedMessage] = useState('');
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
      {savedMessage && <Alert severity="success" onClose={() => setSavedMessage('')}>{savedMessage}</Alert>}
      {loading ? <LinearProgress aria-label="Loading reviews" /> : error ? <Alert severity="error">{error}</Alert> :
        !items.length ? <Alert severity="info">No requests match this view.</Alert> : items.map(item =>
          <Card key={item.id} variant="outlined"><CardContent>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} alignItems={{ sm: 'center' }}>
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Stack spacing={1} direction="row" alignItems="center" flexWrap="wrap" useFlexGap>
                  <Chip size="small" label={item.companyName ? 'Company' : 'Identity'} />
                  <Chip
                    size="small"
                    variant="outlined"
                    color={STATUS_CHIP_COLORS[item.status] || 'default'}
                    label={labels[item.status] || item.status}
                  />
                  <Typography variant="caption">Requested {dateLabel(item.submittedAt)}</Typography>
                  {item.appeal && <Chip size="small" color="warning" label="Second review" />}
                  <VerifiedBadge badge={item.badge} />
                </Stack>
                <Typography variant="h6" mt={1}>{item.companyName || item.fullName}</Typography>
                <Typography variant="body2" color="text.secondary">{item.email}</Typography>
                {item.reason && (
                  <Typography variant="body2" color="text.secondary" mt={1}>
                    <strong>Note:</strong> {item.reason}
                  </Typography>
                )}
              </Box>
              {['PENDING','APPROVED'].includes(status) && (item.canReview
                ? <Button variant="outlined" onClick={() => { setSelected(item); setSavedMessage(''); }}>{item.badge ? 'Revoke' : 'Review'}</Button>
                : <Typography variant="body2" color="text.secondary">{item.appeal ? 'Another reviewer is required (appeal)' : 'Another reviewer is required'}</Typography>)}
              {status === 'CHANGES' && (
                <Typography variant="caption" color="text.secondary">Waiting for applicant to resubmit</Typography>
              )}
            </Stack>
          </CardContent></Card>)}
      <DataPagination {...pagination} />
      {selected && <ReviewDialog item={selected} onClose={() => setSelected(null)}
        onSuccess={(decidedAction) => {
          setSelected(null);
          setSavedMessage(ACTION_MESSAGES[decidedAction] || 'Decision saved.');
          reload();
        }} />}
    </Stack>
  </Layout>;
}
