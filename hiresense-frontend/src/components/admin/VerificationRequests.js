import React, { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, Stack, Typography } from '@mui/material';
import { VerifiedUserOutlined } from '@mui/icons-material';
import api from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../utils/friendlyError';

const docs = { EDUCATION:'Education certificate', EMPLOYMENT_HISTORY:'Proof of employment',
  IDENTITY_KYC:'Proof of identity', ADDRESS_VERIFICATION:'Proof of address' };

export default function VerificationRequests({ drive, onSaved }) {
  const { hasPermission } = useAuth();
  const [open,setOpen] = useState(false);
  const [types,setTypes] = useState([]);
  const [includeRejected,setIncludeRejected] = useState(false);
  const [preview,setPreview] = useState(null);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const path = '/hiring-drives/' + drive + '/verification';
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setPreview(null);
    setError('');
    api.get(path,{ params:{includeRejected},signal:ctrl.signal,timeout:15000 })
      .then(({data}) => { if (!ctrl.signal.aborted) setPreview(data); })
      .catch(err => { if (!ctrl.signal.aborted) setError(friendlyError(err,'Could not count eligible applicants.')); });
    return () => ctrl.abort();
  },[path,open,includeRejected,attempt]);
  const submit = async () => {
    setSaving(true);
    try {
      const {data} = await api.post(path,{includeRejected,types,expected:preview.eligible});
      setOpen(false);
      onSaved('Document requests added to ' + data.opened + ' candidate accounts.');
    } catch (err) {
      setPreview(null);
      setError(friendlyError(err,'Could not confirm these requests. Check the count before trying again.'));
    } finally { setSaving(false); }
  };
  if (!hasPermission('BGV_MANAGE')) return null;
  return <>
    <Button startIcon={<VerifiedUserOutlined />} variant="outlined" onClick={() => {
      setPreview(null); setTypes([]); setIncludeRejected(false); setOpen(true);
    }}>Request documents</Button>
    <Dialog open={open} onClose={() => !saving && setOpen(false)} fullWidth maxWidth="sm">
      <DialogTitle>Request documents across this drive</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.25}>
          <Typography>Includes all pages, regardless of search or filters. Existing checklists stay unchanged. Candidates see requests in Offers &amp; documents. No emails will be sent.</Typography>
          <FormControlLabel control={<Checkbox checked={includeRejected} disabled={saving}
            onChange={e=> { setPreview(null); setIncludeRejected(e.target.checked); }} />} label="Include rejected applicants too" />
          {error ? <Alert severity="error" action={<Button onClick={() => setAttempt(n=>n+1)}>Retry</Button>}>{error}</Alert>
            : !preview ? <LinearProgress aria-label="Counting candidates" /> :
              <Alert severity="info">{preview.eligible} new requests &middot; {preview.existing} already started</Alert>}
          <Typography fontWeight={600}>Choose only documents needed from everyone</Typography>
          {Object.entries(docs).map(([key,label]) => <FormControlLabel key={key} label={label} control={
            <Checkbox disabled={saving} checked={types.includes(key)} onChange={e => setTypes(e.target.checked ? [...types,key] : types.filter(k=>k!==key))} />} />)}
          {saving && <LinearProgress aria-label="Creating document requests" />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={()=>setOpen(false)}>Cancel</Button>
        <Button variant="contained" disabled={!preview?.eligible || !types.length || saving} onClick={submit}>
          {saving ? 'Creating...' : 'Confirm ' + (preview?.eligible || 0) + ' requests'}
        </Button>
      </DialogActions>
    </Dialog>
  </>;
}
