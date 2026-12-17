import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Card, CardContent, CardHeader, Checkbox,
  Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControlLabel, Grid, IconButton, MenuItem, Stack, Tab, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField,
  Tooltip, Typography,
} from '@mui/material';
import { Add, DeleteOutline, Edit, PersonAdd, Refresh, Security } from '@mui/icons-material';
import AdminLayout from '../../components/AdminLayout';
import { ConfirmActionDialog, PageLoader, DataPagination, usePagination } from '../../components/ui';
import {
  getPermissionCatalog,
  getRbacRoles,
  createRbacRole,
  updateRbacRole,
  deleteRbacRole,
  getRbacMembers,
  inviteRbacMember,
  assignRbacMemberRole,
  getActivityLogs,
} from '../../api/rbacApi';

function AdminTeamRolesPage() {
  const [tab, setTab] = useState('members'); // 'members' | 'roles' | 'activity'
  const [catalog, setCatalog] = useState([]);
  const [roles, setRoles] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberFilter, setMemberFilter] = useState('ALL');
  const [logs, setLogs] = useState([]);
  const [logCategory, setLogCategory] = useState('ALL');
  const filteredMembers = useMemo(() => {
    if (memberFilter === 'INTERVIEWERS') {
      return members.filter((m) => m.baseRole === 'INTERVIEWER');
    }
    if (memberFilter === 'ADMINS') {
      return members.filter((m) => m.baseRole !== 'INTERVIEWER');
    }
    return members;
  }, [members, memberFilter]);

  const membersPg = usePagination(filteredMembers, 10);
  const logsPg = usePagination(logs, 15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState(null);

  // Role Dialog
  const [roleDialog, setRoleDialog] = useState({ open: false, editing: null });
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [rolePerms, setRolePerms] = useState([]);

  // Invite Member Dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ fullName: '', email: '', companyRoleId: '', jobTitle: '' });

  // Assign Role Dialog
  const [assignDialog, setAssignDialog] = useState({ open: false, member: null, companyRoleId: '', jobTitle: '' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, roleRes, memRes] = await Promise.all([
        getPermissionCatalog(),
        getRbacRoles(),
        getRbacMembers(),
      ]);
      setCatalog(catRes.data || []);
      setRoles(roleRes.data || []);
      setMembers(memRes.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load team and roles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const groupedCatalog = useMemo(() => {
    const groups = {};
    catalog.forEach((p) => {
      groups[p.category] = groups[p.category] || [];
      groups[p.category].push(p);
    });
    return groups;
  }, [catalog]);

  const openNewRole = () => {
    setRoleDialog({ open: true, editing: null });
    setRoleName('');
    setRoleDesc('');
    setRolePerms([]);
  };

  const openEditRole = (role) => {
    setRoleDialog({ open: true, editing: role });
    setRoleName(role.name || '');
    setRoleDesc(role.description || '');
    setRolePerms(role.permissions || []);
  };

  const togglePerm = (key) => {
    setRolePerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  };

  const handleSaveRole = async () => {
    if (!roleName.trim()) {
      setError('Role name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (roleDialog.editing) {
        await updateRbacRole(roleDialog.editing.id, {
          name: roleName.trim(),
          description: roleDesc,
          permissions: rolePerms,
        });
        setSuccess(`Updated role "${roleName.trim()}".`);
      } else {
        await createRbacRole({
          name: roleName.trim(),
          description: roleDesc,
          permissions: rolePerms,
        });
        setSuccess(`Created role "${roleName.trim()}".`);
      }
      setRoleDialog({ open: false, editing: null });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to save role.');
    } finally {
      setSaving(false);
    }
  };

  const loadLogs = useCallback(async (cat = logCategory) => {
    try {
      const res = await getActivityLogs(cat);
      setLogs(res.data || []);
    } catch {
      setLogs([]);
    }
  }, [logCategory]);

  useEffect(() => {
    if (tab === 'activity') {
      loadLogs(logCategory);
    }
  }, [tab, logCategory, loadLogs]);

  const handleDeleteRole = async () => {
    if (!deleteRoleTarget) return;
    setSaving(true);
    setError('');
    try {
      await deleteRbacRole(deleteRoleTarget.id);
      setSuccess(`Deleted role "${deleteRoleTarget.name}".`);
      setDeleteRoleTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete role.');
    } finally {
      setSaving(false);
    }
  };

  const handleInviteMember = async () => {
    if (!inviteForm.fullName.trim() || !inviteForm.email.trim()) {
      setError('Full name and email are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const isInterviewer = inviteForm.companyRoleId === '__INTERVIEWER__';
      await inviteRbacMember({
        fullName: inviteForm.fullName.trim(),
        email: inviteForm.email.trim(),
        companyRoleId: isInterviewer ? null : (inviteForm.companyRoleId || null),
        baseRole: isInterviewer ? 'INTERVIEWER' : null,
        jobTitle: inviteForm.jobTitle.trim() || null,
      });
      setSuccess(`Invitation sent to ${inviteForm.email.trim()}.`);
      setInviteOpen(false);
      setInviteForm({ fullName: '', email: '', companyRoleId: '', jobTitle: '' });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to invite member.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMemberRole = async () => {
    if (!assignDialog.member) return;
    setSaving(true);
    setError('');
    try {
      const isInterviewer = assignDialog.companyRoleId === '__INTERVIEWER__';
      await assignRbacMemberRole(assignDialog.member.id, {
        companyRoleId: isInterviewer ? null : (assignDialog.companyRoleId || null),
        baseRole: isInterviewer ? 'INTERVIEWER' : null,
        jobTitle: assignDialog.jobTitle,
      });
      setSuccess(`Updated role for ${assignDialog.member.fullName}.`);
      setAssignDialog({ open: false, member: null, companyRoleId: '', jobTitle: '' });
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to assign role.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <Box sx={{ mb: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Team &amp; Roles (RBAC)</Typography>
          <Typography variant="body2" color="text.secondary">
            Create custom roles with granular permissions, designate authorized document signatories (e.g. CEO, HR Head), and invite members.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<Security />} onClick={openNewRole}>
            Create Role
          </Button>
          <Button variant="contained" startIcon={<PersonAdd />} onClick={() => setInviteOpen(true)}>
            Invite Member
          </Button>
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="members" label={`Members & Interviewers (${members.length})`} />
        <Tab value="roles" label={`Roles & Permissions (${roles.length})`} />
        <Tab value="activity" label="Activity & Audit Logs" />
      </Tabs>

      {loading ? (
        <PageLoader variant="table" message="Loading team & permissions..." />
      ) : tab === 'members' ? (
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {[
              { value: 'ALL', label: `All (${members.length})` },
              { value: 'ADMINS', label: `Admins & Custom Roles (${members.filter((m) => m.baseRole !== 'INTERVIEWER').length})` },
              { value: 'INTERVIEWERS', label: `Interviewers (${members.filter((m) => m.baseRole === 'INTERVIEWER').length})` },
            ].map((opt) => (
              <Chip
                key={opt.value}
                label={opt.label}
                clickable
                size="small"
                color={memberFilter === opt.value ? 'primary' : 'default'}
                variant={memberFilter === opt.value ? 'filled' : 'outlined'}
                onClick={() => setMemberFilter(opt.value)}
              />
            ))}
          </Stack>
          <TableContainer component={Card} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Member</TableCell>
                <TableCell>Job Title</TableCell>
                <TableCell>Assigned Role</TableCell>
                <TableCell>Document Signatory</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {membersPg.pagedItems.map((m) => {
                const canSign = (m.permissions || []).includes('DOCUMENTS_SIGN');
                return (
                  <TableRow key={m.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                        <Avatar sx={{ width: 28, height: 28, fontSize: 12 }}>
                          {m.fullName?.[0]?.toUpperCase() || '?'}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={600}>{m.fullName}</Typography>
                          <Typography variant="caption" color="text.secondary">{m.email}</Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{m.jobTitle || '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={m.customRoleName || m.baseRole}
                        size="small"
                        color={m.customRoleName ? 'primary' : 'default'}
                        variant={m.customRoleName ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell>
                      {canSign ? (
                        <Chip label="Authorized Signer" size="small" color="success" variant="outlined" />
                      ) : (
                        <Typography variant="caption" color="text.secondary">No</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={m.accountStatus === 'ACTIVE' ? 'Active' : 'Invited'}
                        size="small"
                        color={m.accountStatus === 'ACTIVE' ? 'success' : 'warning'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Edit fontSize="small" />}
                        onClick={() => setAssignDialog({
                          open: true,
                          member: m,
                          companyRoleId: m.customRoleId || (m.baseRole === 'INTERVIEWER' ? '__INTERVIEWER__' : ''),
                          jobTitle: m.jobTitle || '',
                        })}
                      >
                        Assign Role
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <DataPagination
            count={membersPg.totalCount}
            page={membersPg.page}
            rowsPerPage={membersPg.rowsPerPage}
            onPageChange={membersPg.setPage}
            onRowsPerPageChange={membersPg.setRowsPerPage}
          />
        </TableContainer>
        </Stack>
      ) : tab === 'roles' ? (
        <Grid container spacing={2.5}>
          {roles.length === 0 ? (
            <Grid item xs={12}>
              <Alert severity="info">
                No custom roles created yet. Click <b>Create Role</b> (e.g., &ldquo;CEO / Executive Signatory&rdquo;, &ldquo;HR Manager&rdquo;, &ldquo;BGV Specialist&rdquo;) to define granular access.
              </Alert>
            </Grid>
          ) : (
            roles.map((r) => (
              <Grid item xs={12} md={6} key={r.id}>
                <Card variant="outlined" sx={{ height: '100%' }}>
                  <CardHeader
                    title={r.name}
                    subheader={r.description || `${(r.permissions || []).length} permission(s)`}
                    titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                    action={
                      <Box>
                        <Tooltip title="Edit Role">
                          <IconButton size="small" onClick={() => openEditRole(r)}>
                            <Edit fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Role">
                          <IconButton size="small" color="error" onClick={() => setDeleteRoleTarget(r)}>
                            <DeleteOutline fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    }
                  />
                  <Divider />
                  <CardContent>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                      {(r.permissions || []).map((p) => (
                        <Chip key={p} label={p} size="small" variant="outlined" color={p === 'DOCUMENTS_SIGN' ? 'success' : 'default'} />
                      ))}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))
          )}
        </Grid>
      ) : (
        <Stack spacing={2}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <TextField
              select
              label="Category"
              size="small"
              value={logCategory}
              onChange={(e) => setLogCategory(e.target.value)}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="ALL">All Activities</MenuItem>
              <MenuItem value="AUTH">Logins &amp; Auth</MenuItem>
              <MenuItem value="RBAC">Roles &amp; Team Access</MenuItem>
              <MenuItem value="DOCUMENTS">Documents &amp; E-Sign</MenuItem>
              <MenuItem value="BGV">Background Verification</MenuItem>
            </TextField>
            <Button size="small" variant="outlined" startIcon={<Refresh />} onClick={() => loadLogs(logCategory)}>
              Refresh Logs
            </Button>
          </Box>
          <TableContainer component={Card} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Actor</TableCell>
                  <TableCell>Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                      <Typography variant="body2" color="text.secondary">No activity recorded yet.</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  logsPg.pagedItems.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Typography variant="caption" color="text.secondary">
                          {l.createdAt ? String(l.createdAt).replace('T', ' ').slice(0, 19) : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell><Chip label={l.category} size="small" variant="outlined" /></TableCell>
                      <TableCell><Typography variant="caption" fontWeight={600}>{l.action}</Typography></TableCell>
                      <TableCell>
                        <Typography variant="body2">{l.actorName || 'System'}</Typography>
                        <Typography variant="caption" color="text.secondary">{l.actorEmail || ''}</Typography>
                      </TableCell>
                      <TableCell><Typography variant="body2">{l.details}</Typography></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataPagination
              count={logsPg.totalCount}
              page={logsPg.page}
              rowsPerPage={logsPg.rowsPerPage}
              onPageChange={logsPg.setPage}
              onRowsPerPageChange={logsPg.setRowsPerPage}
              rowsPerPageOptions={[15, 30, 50]}
            />
          </TableContainer>
        </Stack>
      )}

      <ConfirmActionDialog
        open={Boolean(deleteRoleTarget)}
        title="Delete Custom Role"
        severity="error"
        confirmColor="error"
        confirmLabel="Delete Role"
        loading={saving}
        message={`Are you sure you want to delete "${deleteRoleTarget?.name}"? Members currently assigned to this role will revert to default role permissions.`}
        onConfirm={handleDeleteRole}
        onClose={() => setDeleteRoleTarget(null)}
      />

      {/* Create / Edit Role Dialog */}
      <Dialog open={roleDialog.open} onClose={() => !saving && setRoleDialog({ open: false, editing: null })} maxWidth="md" fullWidth>
        <DialogTitle>{roleDialog.editing ? 'Edit Role & Permissions' : 'Create Custom Role'}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Role Name *"
                  size="small"
                  fullWidth
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="e.g. CEO / Executive Signatory"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Description"
                  size="small"
                  fullWidth
                  value={roleDesc}
                  onChange={(e) => setRoleDesc(e.target.value)}
                  placeholder="e.g. Reviews & signs offer letters"
                />
              </Grid>
            </Grid>

            <Divider />
            <Typography variant="subtitle2" fontWeight={700}>Permission Matrix</Typography>

            <Grid container spacing={2}>
              {Object.entries(groupedCatalog).map(([category, perms]) => (
                <Grid item xs={12} md={6} key={category}>
                  <Card variant="outlined" sx={{ p: 1.5, height: '100%' }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: 1 }}>
                      {category.toUpperCase()}
                    </Typography>
                    <Stack spacing={0.5}>
                      {perms.map((p) => (
                        <FormControlLabel
                          key={p.key}
                          control={
                            <Checkbox
                              size="small"
                              checked={rolePerms.includes(p.key)}
                              onChange={() => togglePerm(p.key)}
                            />
                          }
                          label={
                            <Box>
                              <Typography variant="body2" fontWeight={500}>{p.key}</Typography>
                              <Typography variant="caption" color="text.secondary">{p.description}</Typography>
                            </Box>
                          }
                        />
                      ))}
                    </Stack>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRoleDialog({ open: false, editing: null })} disabled={saving}>Cancel</Button>
          <Button variant="contained" disabled={saving} onClick={handleSaveRole}>
            {saving ? 'Saving...' : 'Save Role'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Invite Member Dialog */}
      <Dialog open={inviteOpen} onClose={() => !saving && setInviteOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Invite Organization Member</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Full Name *"
              size="small"
              fullWidth
              value={inviteForm.fullName}
              onChange={(e) => setInviteForm((p) => ({ ...p, fullName: e.target.value }))}
            />
            <TextField
              label="Work Email *"
              size="small"
              fullWidth
              value={inviteForm.email}
              onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
            />
            <TextField
              label="Job Title / Designation"
              size="small"
              fullWidth
              value={inviteForm.jobTitle}
              onChange={(e) => setInviteForm((p) => ({ ...p, jobTitle: e.target.value }))}
              placeholder="e.g. Chief Executive Officer, Head of HR"
            />
            <TextField
              select
              label="Role"
              size="small"
              fullWidth
              value={inviteForm.companyRoleId}
              onChange={(e) => setInviteForm((p) => ({ ...p, companyRoleId: e.target.value }))}
              helperText="Choose Interviewer, Full Company Admin, or a custom role"
            >
              <MenuItem value="">Full Company Admin</MenuItem>
              <MenuItem value="__INTERVIEWER__">Interviewer (Interview Portal)</MenuItem>
              {roles.map((r) => (
                <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setInviteOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" startIcon={<Add />} disabled={saving} onClick={handleInviteMember}>
            {saving ? 'Inviting...' : 'Send Invite'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Assign Role to Existing Member Dialog */}
      <Dialog open={assignDialog.open} onClose={() => !saving && setAssignDialog({ open: false, member: null, companyRoleId: '', jobTitle: '' })} maxWidth="xs" fullWidth>
        <DialogTitle>Assign Role — {assignDialog.member?.fullName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Job Title / Designation"
              size="small"
              fullWidth
              value={assignDialog.jobTitle}
              onChange={(e) => setAssignDialog((p) => ({ ...p, jobTitle: e.target.value }))}
              placeholder="e.g. CEO, VP Engineering"
            />
            <TextField
              select
              label="Role"
              size="small"
              fullWidth
              value={assignDialog.companyRoleId}
              onChange={(e) => setAssignDialog((p) => ({ ...p, companyRoleId: e.target.value }))}
            >
              <MenuItem value="">Full Company Admin</MenuItem>
              <MenuItem value="__INTERVIEWER__">Interviewer (Interview Portal)</MenuItem>
              {roles.map((r) => (
                <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAssignDialog({ open: false, member: null, companyRoleId: '', jobTitle: '' })} disabled={saving}>
            Cancel
          </Button>
          <Button variant="contained" disabled={saving} onClick={handleSaveMemberRole}>
            {saving ? 'Saving...' : 'Save Assignment'}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}

export default AdminTeamRolesPage;
