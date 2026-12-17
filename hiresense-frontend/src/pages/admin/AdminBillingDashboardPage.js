import React, { useEffect, useState, useMemo } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  CardActions,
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
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  RadioGroup,
  FormControlLabel,
  Radio,
  Stack,
} from '@mui/material';
import { ReceiptLong, AccountBalanceWallet, Bolt, LockOutlined } from '@mui/icons-material';
import AdminLayout from '../../components/AdminLayout';
import {
  PageHeader,
  StatusBadge,
  EmptyState,
  DonutChartCard,
  BarChartCard,
  PageLoader,
  DataPagination,
  usePagination,
} from '../../components/ui';
import {
  getCompanyBillingDashboard,
  getSubscriptionPacks,
  createTestCheckoutOrder,
  verifyTestCheckoutPayment,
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

function AdminBillingDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [purchasingId, setPurchasingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [tab, setTab] = useState('invoices');
  const [search, setSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('ALL');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState('ALL');

  // Test-mode Payment Gateway Checkout modal state
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('TEST_CARD');
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [dashRes, packsRes] = await Promise.all([
        getCompanyBillingDashboard(),
        getSubscriptionPacks(false),
      ]);
      setDashboard(dashRes.data);
      setPacks(packsRes.data);
    } catch {
      setError('Failed to load billing and analytics dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubscribe = async (pack) => {
    setPurchasingId(pack.id);
    setError('');
    setSuccess('');
    try {
      const res = await createTestCheckoutOrder(pack.id);
      setCheckoutOrder(res.data);
    } catch (err) {
      setError(err.response?.data || 'Failed to initiate test checkout order.');
    } finally {
      setPurchasingId(null);
    }
  };

  const handleCompleteTestPayment = async (simulateSuccess) => {
    if (!checkoutOrder) return;
    setVerifyingPayment(true);
    setError('');
    try {
      const res = await verifyTestCheckoutPayment({
        invoiceId: checkoutOrder.id,
        paymentMethod,
        simulateSuccess,
      });
      setSuccess(
        `Payment verified (${res.data.paymentId})! +${res.data.creditsAdded} credits added. Invoice ${res.data.invoiceNumber} marked PAID.`
      );
      setCheckoutOrder(null);
      await loadData();
    } catch (err) {
      setCheckoutOrder(null);
      setError(err.response?.data || 'Test payment failed.');
      await loadData();
    } finally {
      setVerifyingPayment(false);
    }
  };

  const candidateChartData = useMemo(() => {
    if (!dashboard?.candidatesByStatus) return [];
    return Object.entries(dashboard.candidatesByStatus).map(([label, value]) => ({
      label: label.replace(/_/g, ' '),
      value,
    }));
  }, [dashboard]);

  const driveChartData = useMemo(() => {
    if (!dashboard?.drivesByStatus) return [];
    return Object.entries(dashboard.drivesByStatus).map(([label, value]) => ({
      label,
      value,
    }));
  }, [dashboard]);

  const filteredInvoices = useMemo(() => {
    if (!dashboard?.invoices) return [];
    return dashboard.invoices.filter((inv) => {
      const matchesStatus = invoiceStatusFilter === 'ALL' || inv.status === invoiceStatusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.packName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [dashboard, invoiceStatusFilter, search]);

  const filteredTransactions = useMemo(() => {
    if (!dashboard?.transactions) return [];
    return dashboard.transactions.filter((tx) => {
      const matchesType = txTypeFilter === 'ALL' || tx.type === txTypeFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || tx.description.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [dashboard, txTypeFilter, search]);

  const invoicesPg = usePagination(filteredInvoices, 10);
  const txPg = usePagination(filteredTransactions, 10);

  return (
    <AdminLayout>
      <PageHeader
        title="Billing, Credits & Analytics"
        subtitle="Manage hiring drive credits (1 credit per drive), subscription packs, invoices, and pipeline metrics."
      />

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {loading ? (
        <PageLoader variant="dashboard" message="Loading billing & analytics..." />
      ) : dashboard && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* KPIs */}
          <Grid container spacing={2}>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Available Drive Credits"
                value={dashboard.creditBalance}
                helper={`${dashboard.totalCreditsUsed} used · ${dashboard.totalCreditsPurchased} purchased`}
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Total Spend"
                value={`₹${dashboard.totalSpentInr.toLocaleString('en-IN')}`}
                helper={`${dashboard.invoices.length} invoice(s)`}
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Hiring Drives"
                value={dashboard.totalDrives}
                helper={`${dashboard.activeDrives} currently active`}
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <KpiCard
                label="Candidates & Interviews"
                value={dashboard.totalCandidates}
                helper={`${dashboard.completedSessions} completed sessions`}
              />
            </Grid>
          </Grid>

          {/* Charts */}
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <DonutChartCard
                title="Candidate Pipeline Distribution"
                subtitle="Current lifecycle stage across all hiring drives"
                data={candidateChartData}
                centerLabel="Candidates"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <BarChartCard
                title="Hiring Drives by Status"
                subtitle="Draft, active, and completed drives"
                data={driveChartData}
              />
            </Grid>
          </Grid>

          {/* Subscription Packs */}
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <Bolt fontSize="small" />
              <Typography variant="subtitle1" fontWeight={600}>
                Subscription Packs (1 Credit = 1 Hiring Drive)
              </Typography>
            </Box>
            <Grid container spacing={2}>
              {packs.map((pack) => (
                <Grid item xs={12} sm={4} key={pack.id}>
                  <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                    <CardContent sx={{ flex: 1, p: 2.5 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="subtitle1" fontWeight={700}>{pack.name}</Typography>
                        <StatusBadge label={`${pack.credits} Credits`} variant="info" />
                      </Box>
                      <Typography variant="h5" fontWeight={700} sx={{ mb: 1, fontVariantNumeric: 'tabular-nums' }}>
                        ₹{pack.priceInr.toLocaleString('en-IN')}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {pack.description}
                      </Typography>
                    </CardContent>
                    <CardActions sx={{ px: 2.5, pb: 2.5 }}>
                      <Button
                        fullWidth
                        variant="contained"
                        disabled={purchasingId === pack.id}
                        onClick={() => handleSubscribe(pack)}
                      >
                        {purchasingId === pack.id ? 'Processing...' : `Purchase ${pack.credits} Credits`}
                      </Button>
                    </CardActions>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>

          {/* Invoices & Credit Usage Ledger with Filters */}
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 2,
                  mb: 2,
                  borderBottom: `1px solid ${tokens.border}`,
                }}
              >
                <Tabs value={tab} onChange={(_, v) => setTab(v)}>
                  <Tab value="invoices" icon={<ReceiptLong fontSize="small" />} iconPosition="start" label="Invoices" />
                  <Tab value="ledger" icon={<AccountBalanceWallet fontSize="small" />} iconPosition="start" label="Credit Ledger" />
                </Tabs>

                <Box sx={{ display: 'flex', gap: 1.5, mb: 1, flexWrap: 'wrap' }}>
                  <TextField
                    size="small"
                    placeholder="Search..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    sx={{ width: 200 }}
                  />
                  {tab === 'invoices' ? (
                    <TextField
                      select
                      size="small"
                      label="Status"
                      value={invoiceStatusFilter}
                      onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                      sx={{ width: 140 }}
                    >
                      <MenuItem value="ALL">All</MenuItem>
                      <MenuItem value="PAID">Paid</MenuItem>
                      <MenuItem value="PENDING">Pending</MenuItem>
                      <MenuItem value="VOID">Void</MenuItem>
                    </TextField>
                  ) : (
                    <TextField
                      select
                      size="small"
                      label="Type"
                      value={txTypeFilter}
                      onChange={(e) => setTxTypeFilter(e.target.value)}
                      sx={{ width: 160 }}
                    >
                      <MenuItem value="ALL">All Types</MenuItem>
                      <MenuItem value="PURCHASE">Purchase</MenuItem>
                      <MenuItem value="DRIVE_DEBIT">Drive Debit</MenuItem>
                      <MenuItem value="GRANT">Grant</MenuItem>
                    </TextField>
                  )}
                </Box>
              </Box>

              {tab === 'invoices' ? (
                filteredInvoices.length === 0 ? (
                  <EmptyState title="No invoices found" description="Purchase a subscription pack above to generate your first invoice." />
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Invoice #</TableCell>
                          <TableCell>Pack</TableCell>
                          <TableCell align="center">Credits</TableCell>
                          <TableCell align="right">Amount</TableCell>
                          <TableCell>Status</TableCell>
                          <TableCell>Issued</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {invoicesPg.pagedItems.map((inv) => (
                          <TableRow key={inv.id}>
                            <TableCell sx={{ fontWeight: 600 }}>{inv.invoiceNumber}</TableCell>
                            <TableCell>{inv.packName}</TableCell>
                            <TableCell align="center">+{inv.creditsAdded}</TableCell>
                            <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                              ₹{inv.amountInr.toLocaleString('en-IN')}
                            </TableCell>
                            <TableCell>
                              <StatusBadge label={inv.status} variant={inv.status === 'PAID' ? 'success' : 'warning'} />
                            </TableCell>
                            <TableCell>{new Date(inv.issuedAt).toLocaleDateString()}</TableCell>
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
                )
              ) : filteredTransactions.length === 0 ? (
                <EmptyState title="No credit transactions yet" description="Credit purchases and hiring drive deductions appear here." />
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Type</TableCell>
                        <TableCell>Description</TableCell>
                        <TableCell align="center">Credits</TableCell>
                        <TableCell align="center">Balance After</TableCell>
                        <TableCell>Date</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {txPg.pagedItems.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell>
                            <StatusBadge
                              label={tx.type}
                              variant={tx.creditsDelta > 0 ? 'success' : 'warning'}
                            />
                          </TableCell>
                          <TableCell>{tx.description}</TableCell>
                          <TableCell
                            align="center"
                            sx={{
                              fontWeight: 700,
                              color: tx.creditsDelta > 0 ? 'success.main' : 'error.main',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {tx.creditsDelta > 0 ? `+${tx.creditsDelta}` : tx.creditsDelta}
                          </TableCell>
                          <TableCell align="center" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                            {tx.balanceAfter}
                          </TableCell>
                          <TableCell>{new Date(tx.createdAt).toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <DataPagination
                    count={txPg.totalCount}
                    page={txPg.page}
                    rowsPerPage={txPg.rowsPerPage}
                    onPageChange={txPg.setPage}
                    onRowsPerPageChange={txPg.setRowsPerPage}
                  />
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </Box>
      )}

      {/* Test-Mode Payment Gateway Checkout Modal */}
      <Dialog open={Boolean(checkoutOrder)} onClose={() => !verifyingPayment && setCheckoutOrder(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <LockOutlined fontSize="small" />
          Test-Mode Payment Checkout
        </DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Simulated payment gateway (no real money charged). Order: <b>{checkoutOrder?.paymentOrderId}</b>
          </Alert>
          <Stack spacing={1.5} sx={{ mb: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Pack</Typography>
              <Typography variant="body2" fontWeight={600}>{checkoutOrder?.packName} (+{checkoutOrder?.creditsAdded} credits)</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Invoice #</Typography>
              <Typography variant="body2" fontWeight={600}>{checkoutOrder?.invoiceNumber}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Amount Payable</Typography>
              <Typography variant="subtitle1" fontWeight={700}>
                ₹{checkoutOrder?.amountInr?.toLocaleString('en-IN')}
              </Typography>
            </Box>
          </Stack>

          <Typography variant="caption" fontWeight={600} color="text.secondary">
            SELECT TEST PAYMENT METHOD
          </Typography>
          <RadioGroup value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} sx={{ mt: 0.5 }}>
            <FormControlLabel value="TEST_CARD" control={<Radio size="small" />} label="Test Card (4242 •••• •••• 4242)" />
            <FormControlLabel value="TEST_UPI" control={<Radio size="small" />} label="Test UPI (success@razorpay)" />
            <FormControlLabel value="TEST_NETBANKING" control={<Radio size="small" />} label="Test NetBanking (HDFC / ICICI)" />
          </RadioGroup>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: 'space-between' }}>
          <Button
            variant="outlined"
            color="error"
            size="small"
            disabled={verifyingPayment}
            onClick={() => handleCompleteTestPayment(false)}
          >
            Simulate Failure
          </Button>
          <Button
            variant="contained"
            disabled={verifyingPayment}
            onClick={() => handleCompleteTestPayment(true)}
          >
            {verifyingPayment ? 'Processing...' : 'Pay & Activate Credits'}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}

export default AdminBillingDashboardPage;
