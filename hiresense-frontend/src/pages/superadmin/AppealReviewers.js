import React, { useState } from 'react';
import { Alert, Button, Dialog, DialogTitle, DialogContent, DialogActions, Divider, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import api from '../../api/axiosInstance';
import { friendlyError } from '../../utils/friendlyError';

export default function AppealReviewers() {
  const [open, setOpen] = useState(false);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const path = '/badges/reviewers';
  const refresh = async (change, message) => {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      if (change) {
        await change();
        setNotice(message);
        setConfirm(null);
        setName('');
        setEmail('');
      }
      const response = await api.get(path);
      setStaff(response.data);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  const start = () => { setOpen(true); refresh(); };
  return <>
    <Button variant="outlined" onClick={start}>Manage appeal reviewers</Button>
    <Dialog open={open} maxWidth="sm" fullWidth onClose={() => !busy && setOpen(false)}>
      <DialogTitle>Appeal reviewers</DialogTitle>
      {busy && <LinearProgress />}
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2">Invite an independent staff member with a dedicated work email. They can review pending appeals across the platform. They cannot manage companies or grant other people access.</Typography>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}
          <Stack component="form" spacing={1.5} onSubmit={e => {
            e.preventDefault();
            refresh(() => api.post(path, { name, email }), 'Invitation queued. The activation link expires in 24 hours.');
          }}>
            <TextField label="Reviewer name" value={name} required onChange={e => setName(e.target.value)} />
            <TextField label="Work email" value={email} type="email" required onChange={e => setEmail(e.target.value)} />
            <Button variant="contained" type="submit" disabled={busy || !name.trim() || !email.trim()}>Send invitation</Button>
          </Stack>
          <Divider />
          {staff.map(person => <Stack key={person.id} spacing={0.5} sx={{ overflowWrap: 'anywhere' }}>
            <Typography fontWeight={700}>{person.name}</Typography>
            <Typography variant="body2">{person.email} / {person.status === 'ACTIVE' ? 'Active' : 'Invited'}</Typography>
            {confirm === person.id ? <Stack direction="row">
              <Button color="error" disabled={busy} onClick={() => refresh(() => api.delete(path + '/' + person.id),
                'Reviewer access disabled.')}>Confirm removal</Button>
              <Button onClick={() => setConfirm(null)}>Cancel</Button>
            </Stack> : <Button color="error" sx={{ alignSelf: 'start' }} disabled={busy} onClick={() => setConfirm(person.id)}>Remove access</Button>}
          </Stack>)}
        </Stack>
      </DialogContent>
      <DialogActions><Button disabled={busy} onClick={() => { setConfirm(null); setOpen(false); }}>Close</Button></DialogActions>
    </Dialog>
  </>;
}
