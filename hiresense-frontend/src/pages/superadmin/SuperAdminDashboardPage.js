import React, { useEffect, useState, useMemo } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  TextField,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  Switch,
} from '@mui/material';
import { Add, CardGiftcard } from '@mui/icons-material';
import SuperAdminLayout from '../../components/SuperAdminLayout';
import {
  PageHeader,
  StatusBadge,
  DonutChartCard,
  BarChartCard,
  PageLoader,
  DataPagination,
  usePagination,
} from '../../components/ui';
import {
  getSuperAdminDashboard,
  createSubscriptionPack,
  toggleSubscriptionPack,
  assignPackToCompany,
} from '../../api/billingApi';
import { tokens } from '../../theme/theme';

function KpiCard({ label, value, helper }) {
  return (
    <Card>
      <CardContent sx={{ p: 2.5 }}>
        <Typography variant="caption" sx={{ color: tokens.textSecondary, fontWeight: 500 }}>
          {label}
        </Typography>
        <Typography variant="h4" sx={{ mt: 0.5, fontVariantNumeric: 'tabular-nums' }}>
          {value}
        </Typography>
        {helper && (
          <Typography variant="caption" sx={{ color: tokens.textSecondary, mt: 0.5, display: 'block' }}>
            {helper}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

function SuperAdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters
  const [companyFilter, setCompanyFilter] = useState('');
  const [invoiceCompanyFilter, setInvoiceCompanyFilter] = useState('ALL');

  // Create Pack modal
  const [packOpen, setPackOpen] = useState(false);
  const [packForm, setPackForm] = useState({ name: '', description: '', credits: 10, priceInr: 4999 });
  const [savingPack, setSavingPack] = useState(false);

  // Assign Pack modal
  const [assignCompany, setAssignCompany] = useState(null);
  const [selectedPackId, setSelectedPackId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await getSuperAdminDashboard();
      setData(res.data);
      if (res.data.packs?.length > 0 && !selectedPackId) {
        setSelectedPackId(res.data.packs[0].id);
      }
    } catch {
      setError('Failed to load Super Admin platform dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreatePack = async () => {
    if (!packForm.name.trim()) return;
    setSavingPack(true);
    try {
      await createSubscriptionPack({
        name: packForm.name.trim(),
        description: packForm.description,
        credits: Number(packForm.credits),
        priceInr: Number(packForm.priceInr),
      });
      setSuccess(`Created subscription pack "${packForm.name}".`);
      setPackOpen(false);
      setPackForm({ name: '', description: '', credits: 10, priceInr: 4999 });
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data || 'Failed to create subscription pack.');
    } finally {
      setSavingPack(false);
    }
  };

  const handleTogglePack = async (packId) => {
    try {
      await toggleSubscriptionPack(packId);
      await loadDashboard();
    } catch {
      setError('Failed to update pack status.');
    }
  };

  const handleAssignPack = async () => {
    if (!assignCompany || !selectedPackId) return;
    setAssigning(true);
    try {
      const res = await assignPackToCompany(assignCompany.companyId, selectedPackId);
      setSuccess(
        `Assigned pack to ${assignCompany.companyName}. Invoice ${res.data.invoiceNumber} created.`
      );
      setAssignCompany(null);
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data || 'Failed to assign pack.');
    } finally {
      setAssigning(false);
    }
  };

  const revenueChartData = useMemo(() => {
    if (!data?.revenueByPack) return [];
    return Object.entries(data.revenueByPack).map(([label, value]) => ({ label, value }));
  }, [data]);

  const driveStatusChartData = useMemo(() => {
    if (!data?.drivesByStatus) return [];
    return Object.entries(data.drivesByStatus).map(([label, value]) => ({ label, value }));
  }, [data]);

  const filteredCompanies = useMemo(() => {
    if (!data?.companyUsage) return [];
    const q = companyFilter.trim().toLowerCase();
    return data.companyUsage.filter(
      (c) => !q || c.companyName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
    );
  }, [data, companyFilter]);

  const filteredInvoices = useMemo(() => {
    if (!data?.recentInvoices) return [];
    return data.recentInvoices.filter(
      (inv) => invoiceCompanyFilter === 'ALL' || inv.companyName === invoiceCompanyFilter
    );
  }, [data, invoiceCompanyFilter]);

  const companiesPg = usePagination(filteredCompanies, 10);
  const invoicesPg = usePagination(filteredInvoices, 10);

  return (
    <SuperAdminLayout>
      <PageHeader
        title="Platform Overview & Billing"
        subtitle="Monitor multi-tenant organizations, subscription packs, drive credit usage, and platform revenue."
        actions={
          <Button variant="contained" startIcon={<Add />} onClick={() => setPackOpen(true)}>
            Create Subscription Pack
          </Button>
        }
      />

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {loading ? (
        <PageLoader variant="dashboard" message="Loading platform analytics..." />
      ) : data && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* KPIs */}
          <Grid container spacing={2}>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Total Platform Revenue"
                value={`₹${data.totalRevenueInr.toLocaleString('en-IN')}`}
                helper={`${data.recentInvoices.length} paid invoice(s)`}
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Organizations"
                value={data.totalCompanies}
                helper={`${data.totalDrives} total hiring drives`}
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Credits Issued vs Used"
                value={`${data.totalCreditsIssued} / ${data.totalCreditsUsed}`}
                helper="Purchased vs consumed across tenants"
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Total Candidates"
                value={data.totalCandidates}
                helper="Across all tenant drives"
              />
            </Grid>
          </Grid>

          {/* Charts */}
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <BarChartCard
                title="Revenue by Subscription Pack"
                subtitle="Total paid INR across packs"
                data={revenueChartData}
                formatValue={(v) => `₹${v.toLocaleString('en-IN')}`}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <DonutChartCard
                title="Platform Drives by Status"
                subtitle="Distribution across all organizations"
                data={driveStatusChartData}
                centerLabel="Drives"
              />
            </Grid>
          </Grid>

          {/* Subscription Packs Manager */}
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
                Subscription Packs
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Pack Name</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell align="center">Credits</TableCell>
                      <TableCell align="right">Price (INR)</TableCell>
                      <TableCell align="center">Active</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.packs.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                        <TableCell>{p.description}</TableCell>
                        <TableCell align="center">{p.credits}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          ₹{p.priceInr.toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell align="center">
                          <Switch size="small" checked={p.active} onChange={() => handleTogglePack(p.id)} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>

          {/* Company Credits & Usage Table */}
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 2 }}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Organization Credits &amp; Usage
                </Typography>
                <TextField
                  size="small"
                  placeholder="Filter organizations..."
                  value={companyFilter}
                  onChange={(e) => setCompanyFilter(e.target.value)}
                  sx={{ width: 240 }}
                />
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Organization</TableCell>
                      <TableCell align="center">Credit Balance</TableCell>
                      <TableCell align="center">Drives</TableCell>
                      <TableCell align="center">Candidates</TableCell>
                      <TableCell align="right">Total Spend</TableCell>
                      <TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {companiesPg.pagedItems.map((c) => (
                      <TableRow key={c.companyId}>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>{c.companyName}</Typography>
                          <Typography variant="caption" color="text.secondary">{c.email}</Typography>
                        </TableCell>
                        <TableCell align="center">
                          <StatusBadge
                            label={`${c.creditBalance} credits`}
                            variant={c.creditBalance > 0 ? 'success' : 'error'}
                          />
                        </TableCell>
                        <TableCell align="center">{c.totalDrives}</TableCell>
                        <TableCell align="center">{c.totalCandidates}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          ₹{c.totalSpentInr.toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<CardGiftcard fontSize="small" />}
                            onClick={() => setAssignCompany(c)}
                          >
                            Assign Pack
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <DataPagination
                  count={companiesPg.totalCount}
                  page={companiesPg.page}
                  rowsPerPage={companiesPg.rowsPerPage}
                  onPageChange={companiesPg.setPage}
                  onRowsPerPageChange={companiesPg.setRowsPerPage}
                />
              </TableContainer>
            </CardContent>
          </Card>

          {/* Platform Invoices */}
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 2 }}>
                <Typography variant="subtitle1" fontWeight={600}>
                  Recent Platform Invoices
                </Typography>
                <TextField
                  select
                  size="small"
                  label="Company"
                  value={invoiceCompanyFilter}
                  onChange={(e) => setInvoiceCompanyFilter(e.target.value)}
                  sx={{ width: 220 }}
                >
                  <MenuItem value="ALL">All Organizations</MenuItem>
                  {data.companyUsage.map((c) => (
                    <MenuItem key={c.companyId} value={c.companyName}>{c.companyName}</MenuItem>
                  ))}
                </TextField>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Invoice #</TableCell>
                      <TableCell>Organization</TableCell>
                      <TableCell>Pack</TableCell>
                      <TableCell align="center">Credits</TableCell>
                      <TableCell align="right">Amount</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {invoicesPg.pagedItems.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell sx={{ fontWeight: 600 }}>{inv.invoiceNumber}</TableCell>
                        <TableCell>{inv.companyName}</TableCell>
                        <TableCell>{inv.packName}</TableCell>
                        <TableCell align="center">+{inv.creditsAdded}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          ₹{inv.amountInr.toLocaleString('en-IN')}
                        </TableCell>
                        <TableCell>
                          <StatusBadge label={inv.status} variant={inv.status === 'PAID' ? 'success' : 'warning'} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <DataPagination
                  count={invoicesPg.totalCount}
                  page={invoicesPg.page}
                  rowsPerPage={invoicesPg.rowsPerPage}
                  onPageChange={invoicesPg.setPage}
                  onRowsPerPageChange={invoicesPg.setRowsPerPage}
                />
              </TableContainer>
            </CardContent>
          </Card>
        </Box>
      )}

      {/* Create Pack Dialog */}
      <Dialog open={packOpen} onClose={() => setPackOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Create Subscription Pack</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Pack Name"
              fullWidth
              size="small"
              value={packForm.name}
              onChange={(e) => setPackForm((p) => ({ ...p, name: e.target.value }))}
            />
            <TextField
              label="Description"
              fullWidth
              size="small"
              multiline
              rows={2}
              value={packForm.description}
              onChange={(e) => setPackForm((p) => ({ ...p, description: e.target.value }))}
            />
            <TextField
              label="Drive Credits Included"
              type="number"
              fullWidth
              size="small"
              value={packForm.credits}
              onChange={(e) => setPackForm((p) => ({ ...p, credits: e.target.value }))}
            />
            <TextField
              label="Price (INR)"
              type="number"
              fullWidth
              size="small"
              value={packForm.priceInr}
              onChange={(e) => setPackForm((p) => ({ ...p, priceInr: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setPackOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={savingPack} onClick={handleCreatePack}>
            {savingPack ? 'Creating...' : 'Create Pack'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Assign Pack to Company Dialog */}
      <Dialog open={Boolean(assignCompany)} onClose={() => setAssignCompany(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Assign Pack to {assignCompany?.companyName}</DialogTitle>
        <DialogContent>
          <TextField
            select
            fullWidth
            size="small"
            label="Subscription Pack"
            value={selectedPackId}
            onChange={(e) => setSelectedPackId(e.target.value)}
            sx={{ mt: 1 }}
          >
            {data?.packs?.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name} — {p.credits} credits (₹{p.priceInr.toLocaleString('en-IN')})
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setAssignCompany(null)}>Cancel</Button>
          <Button variant="contained" disabled={assigning} onClick={handleAssignPack}>
            {assigning ? 'Assigning...' : 'Assign & Generate Invoice'}
          </Button>
        </DialogActions>
      </Dialog>
    </SuperAdminLayout>
  );
}

export default SuperAdminDashboardPage;
