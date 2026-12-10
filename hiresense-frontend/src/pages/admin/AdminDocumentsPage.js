import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CardHeader, Checkbox, Chip,
  CircularProgress, Divider, FormControlLabel, Grid, MenuItem, Stack,
  Switch, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import { Add, Save, Send, Visibility } from '@mui/icons-material';
import AdminLayout from '../../components/AdminLayout';
import CanvaDocumentEditor, { buildDefaultCanvasFromBody, extractDynamicFieldsFromCanvas } from '../../components/admin/CanvaDocumentEditor';
import { SignaturePad } from '../../components/ui';
import { getHiringDrives } from '../../api/hiringDriveApi';
import { getCandidates } from '../../api/candidateApi';
import {
  getDocumentTemplates,
  createDocumentTemplate,
  updateDocumentTemplate,
  deleteDocumentTemplate,
  bulkCreateCandidateDocuments,
} from '../../api/documentApi';

const DOC_TYPES = [
  { value: 'OFFER_LETTER', label: 'Offer Letter' },
  { value: 'JOINING_LETTER', label: 'Joining Letter' },
  { value: 'INTERNSHIP_LETTER', label: 'Internship Letter' },
  { value: 'NDA', label: 'NDA / Confidentiality' },
  { value: 'CUSTOM', label: 'Custom Document' },
];

function extractBodyTextFromCanvas(layout) {
  if (!layout?.pages?.length) return '';
  return layout.pages
    .flatMap((p) => p.elements || [])
    .filter((el) => el.type === 'text' || el.type === 'heading')
    .map((el) => el.text || '')
    .filter(Boolean)
    .join('\n\n');
}

function AdminDocumentsPage() {
  const [tab, setTab] = useState('templates'); // 'templates' | 'bulk'
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Template + Canva Canvas state
  const [selectedTpl, setSelectedTpl] = useState(null);
  const [tplName, setTplName] = useState('');
  const [tplType, setTplType] = useState('OFFER_LETTER');
  const [tplDesc, setTplDesc] = useState('');
  const [canvasLayout, setCanvasLayout] = useState({ pages: [{ id: 'page-1', elements: [] }] });
  const [previewMode, setPreviewMode] = useState(false);

  // Sample / Shared Terms
  const [terms, setTerms] = useState({
    roleTitle: 'Associate Software Engineer',
    compensationCtc: 'INR 8,50,000 per annum',
    joiningDate: '15 Jan 2027',
    workLocation: 'Pune (Hybrid)',
    reportingManager: 'Engineering Manager',
    probationMonths: '6',
    offerExpiryDate: '25 Dec 2026',
  });

  // Bulk Issue state
  const [drives, setDrives] = useState([]);
  const [selectedDriveId, setSelectedDriveId] = useState('');
  const [driveCandidates, setDriveCandidates] = useState([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState([]);
  const [bulkTitle, setBulkTitle] = useState('');
  const [signAndSend, setSignAndSend] = useState(true);
  const [signerName, setSignerName] = useState('');
  const [signerTitle, setSignerTitle] = useState('HR / Talent Lead');
  const [signatureData, setSignatureData] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const loadTemplateIntoBuilder = useCallback((tpl) => {
    setSelectedTpl(tpl);
    setTplName(tpl.name || '');
    setTplType(tpl.docType || 'OFFER_LETTER');
    setTplDesc(tpl.description || '');
    setBulkTitle(tpl.name || 'Offer Letter');

    if (tpl.layoutJson) {
      try {
        const parsed = JSON.parse(tpl.layoutJson);
        if (parsed?.pages?.length) {
          setCanvasLayout(parsed);
          return;
        }
      } catch {
        // fallback to building canvas from bodyText
      }
    }
    setCanvasLayout(buildDefaultCanvasFromBody(tpl.name, tpl.bodyText || '', tpl.logoData || ''));
  }, []);

  const fetchInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [tplRes, driveRes] = await Promise.all([
        getDocumentTemplates(),
        getHiringDrives().catch(() => ({ data: [] })),
      ]);
      const tpls = tplRes.data || [];
      setTemplates(tpls);
      if (tpls.length > 0 && !selectedTpl) {
        loadTemplateIntoBuilder(tpls[0]);
      }
      const dList = driveRes.data || [];
      setDrives(dList);
      if (dList.length > 0 && !selectedDriveId) {
        setSelectedDriveId(dList[0].id);
      }
    } catch {
      setError('Failed to load document templates.');
    } finally {
      setLoading(false);
    }
  }, [loadTemplateIntoBuilder, selectedDriveId, selectedTpl]);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  useEffect(() => {
    if (!selectedDriveId) {
      setDriveCandidates([]);
      return;
    }
    setLoadingCandidates(true);
    getCandidates(selectedDriveId)
      .then((res) => {
        const list = res.data || [];
        setDriveCandidates(list);
        setSelectedCandidateIds(list.filter((c) => c.status === 'SELECTED').map((c) => c.id));
      })
      .catch(() => setDriveCandidates([]))
      .finally(() => setLoadingCandidates(false));
  }, [selectedDriveId]);

  const extractedBody = useMemo(() => extractBodyTextFromCanvas(canvasLayout), [canvasLayout]);

  const handleSaveNewTemplate = async () => {
    if (!tplName.trim()) {
      setError('Template name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await createDocumentTemplate({
        docType: tplType,
        name: selectedTpl?.system ? `${tplName.trim()} (Custom)` : tplName.trim(),
        description: tplDesc,
        bodyText: extractedBody || 'Document',
        layoutJson: JSON.stringify(canvasLayout),
      });
      setSuccess('Saved as reusable company template.');
      const listRes = await getDocumentTemplates();
      setTemplates(listRes.data || []);
      loadTemplateIntoBuilder(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to save template.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTemplate = async () => {
    if (!selectedTpl || selectedTpl.system) return;
    setSaving(true);
    setError('');
    try {
      const res = await updateDocumentTemplate(selectedTpl.id, {
        docType: tplType,
        name: tplName.trim(),
        description: tplDesc,
        bodyText: extractedBody || 'Document',
        layoutJson: JSON.stringify(canvasLayout),
      });
      setSuccess('Template updated.');
      const listRes = await getDocumentTemplates();
      setTemplates(listRes.data || []);
      loadTemplateIntoBuilder(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to update template.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!selectedTpl || selectedTpl.system) return;
    setSaving(true);
    try {
      await deleteDocumentTemplate(selectedTpl.id);
      setSuccess('Template deleted.');
      const listRes = await getDocumentTemplates();
      const tpls = listRes.data || [];
      setTemplates(tpls);
      if (tpls.length > 0) loadTemplateIntoBuilder(tpls[0]);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to delete template.');
    } finally {
      setSaving(false);
    }
  };

  const handleBulkSubmit = async () => {
    if (!selectedDriveId || selectedCandidateIds.length === 0) {
      setError('Select a hiring drive and at least one candidate.');
      return;
    }
    if (signAndSend && !signatureData) {
      setError('Please draw or type your company signature before sending in bulk.');
      return;
    }
    setBulkSubmitting(true);
    setError('');
    try {
      const res = await bulkCreateCandidateDocuments(selectedDriveId, {
        candidateIds: selectedCandidateIds,
        templateId: selectedTpl?.id || null,
        docType: tplType,
        title: bulkTitle || tplName || 'Offer Letter',
        bodyText: extractedBody || 'Document',
        layoutJson: JSON.stringify(canvasLayout),
        terms,
        signAndSend,
        signerName,
        signerTitle,
        signatureData: signAndSend ? signatureData : null,
      });
      setSuccess(
        `Created ${res.data?.createdCount ?? 0} document(s)` +
        (signAndSend ? ` and signed & sent ${res.data?.sentCount ?? 0} to candidates.` : ' as drafts.')
      );
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Bulk generation failed.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  return (
    <AdminLayout>
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Document Studio</Typography>
          <Typography variant="body2" color="text.secondary">
            Design multi-page offer &amp; joining letters on an interactive A4 canvas, add images &amp; fields, preview, and issue in bulk.
          </Typography>
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="templates" label="Canvas Template Editor" />
        <Tab value="bulk" label="Bulk Issue Offers & Letters" />
      </Tabs>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
      ) : tab === 'templates' ? (
        <Stack spacing={2}>
          {/* Top Studio Bar: Template Picker, Name, Type, Preview & Save */}
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <TextField
                  select
                  label="Load Template"
                  size="small"
                  value={selectedTpl?.id || ''}
                  onChange={(e) => {
                    const found = templates.find((t) => t.id === e.target.value);
                    if (found) loadTemplateIntoBuilder(found);
                  }}
                  sx={{ minWidth: 230 }}
                >
                  {templates.map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name} ({t.system ? 'Predefined' : 'Saved'})
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  label="Template Name"
                  size="small"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  sx={{ minWidth: 200 }}
                />

                <TextField
                  select
                  label="Type"
                  size="small"
                  value={tplType}
                  onChange={(e) => setTplType(e.target.value)}
                  sx={{ minWidth: 160 }}
                >
                  {DOC_TYPES.map((dt) => <MenuItem key={dt.value} value={dt.value}>{dt.label}</MenuItem>)}
                </TextField>

                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Add />}
                  onClick={() => loadTemplateIntoBuilder({
                    id: null,
                    name: 'Blank A4 Document',
                    docType: 'OFFER_LETTER',
                    description: '',
                    bodyText: 'Dear {{candidateName}},\n\nWrite your letter content here.',
                    system: false,
                  })}
                >
                  Blank
                </Button>

                <FormControlLabel
                  control={<Switch size="small" checked={previewMode} onChange={(e) => setPreviewMode(e.target.checked)} />}
                  label={<Typography variant="caption" fontWeight={600}>Preview</Typography>}
                />

                <Box sx={{ ml: 'auto', display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {selectedTpl && !selectedTpl.system && selectedTpl.id && (
                    <>
                      <Button variant="contained" size="small" startIcon={<Save />} disabled={saving} onClick={handleUpdateTemplate}>
                        Save
                      </Button>
                      <Button variant="outlined" color="error" size="small" disabled={saving} onClick={handleDeleteTemplate}>
                        Delete
                      </Button>
                    </>
                  )}
                  <Button
                    variant={selectedTpl?.system || !selectedTpl?.id ? 'contained' : 'outlined'}
                    size="small"
                    startIcon={<Save />}
                    disabled={saving}
                    onClick={handleSaveNewTemplate}
                  >
                    {selectedTpl?.system ? 'Save as My Template' : 'Save Copy'}
                  </Button>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<Visibility />}
                    onClick={() => {
                      setBulkTitle(tplName || 'Offer Letter');
                      setTab('bulk');
                    }}
                  >
                    Bulk Issue →
                  </Button>
                </Box>
              </Box>
            </CardContent>
          </Card>

          {/* Canva-like Multi-Page Visual Editor */}
          <CanvaDocumentEditor
            layout={canvasLayout}
            onChange={setCanvasLayout}
            previewMode={previewMode}
            terms={terms}
          />
        </Stack>
      ) : (
        /* ── Tab 2: Bulk Issue Offers & Letters ── */
        <Grid container spacing={3}>
          <Grid item xs={12} md={5}>
            <Card variant="outlined">
              <CardHeader
                title="1. Select Drive & Candidates"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <Divider />
              <CardContent>
                <Stack spacing={2}>
                  <TextField
                    select
                    label="Hiring Drive"
                    size="small"
                    fullWidth
                    value={selectedDriveId}
                    onChange={(e) => setSelectedDriveId(e.target.value)}
                  >
                    {drives.map((d) => (
                      <MenuItem key={d.id} value={d.id}>{d.title}</MenuItem>
                    ))}
                  </TextField>

                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setSelectedCandidateIds(driveCandidates.filter((c) => c.status === 'SELECTED').map((c) => c.id))}
                    >
                      Select SELECTED
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setSelectedCandidateIds(driveCandidates.map((c) => c.id))}
                    >
                      Select All
                    </Button>
                    <Button size="small" onClick={() => setSelectedCandidateIds([])}>Clear</Button>
                  </Box>

                  {loadingCandidates ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={24} /></Box>
                  ) : driveCandidates.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">No candidates in this drive.</Typography>
                  ) : (
                    <Box sx={{ maxHeight: 360, overflowY: 'auto', border: '1px solid #e4e4e7', borderRadius: 1.5 }}>
                      {driveCandidates.map((c) => {
                        const checked = selectedCandidateIds.includes(c.id);
                        return (
                          <Box
                            key={c.id}
                            onClick={() => setSelectedCandidateIds((prev) =>
                              checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                            )}
                            sx={{
                              px: 1.5,
                              py: 1,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              borderBottom: '1px solid #f4f4f5',
                              cursor: 'pointer',
                              '&:hover': { bgcolor: '#fafafa' },
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Checkbox size="small" checked={checked} />
                              <Box>
                                <Typography variant="body2" fontWeight={600}>{c.fullName}</Typography>
                                <Typography variant="caption" color="text.secondary">{c.email}</Typography>
                              </Box>
                            </Box>
                            <Chip label={c.status} size="small" color={c.status === 'SELECTED' ? 'success' : 'default'} />
                          </Box>
                        );
                      })}
                    </Box>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={7}>
            <Card variant="outlined">
              <CardHeader
                title={`2. Template, Terms & Batch Signature (${selectedCandidateIds.length} selected)`}
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <Divider />
              <CardContent>
                <Stack spacing={2}>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        label="Template"
                        size="small"
                        fullWidth
                        value={selectedTpl?.id || ''}
                        onChange={(e) => {
                          const found = templates.find((t) => t.id === e.target.value);
                          if (found) loadTemplateIntoBuilder(found);
                        }}
                      >
                        {templates.map((t) => (
                          <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField label="Document Title" size="small" fullWidth value={bulkTitle} onChange={(e) => setBulkTitle(e.target.value)} />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField label="Role Title" size="small" fullWidth value={terms.roleTitle} onChange={(e) => setTerms((p) => ({ ...p, roleTitle: e.target.value }))} />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField label="Compensation (CTC / Stipend)" size="small" fullWidth value={terms.compensationCtc} onChange={(e) => setTerms((p) => ({ ...p, compensationCtc: e.target.value }))} />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField label="Joining Date" size="small" fullWidth value={terms.joiningDate} onChange={(e) => setTerms((p) => ({ ...p, joiningDate: e.target.value }))} />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField label="Work Location" size="small" fullWidth value={terms.workLocation} onChange={(e) => setTerms((p) => ({ ...p, workLocation: e.target.value }))} />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField label="Offer Deadline" size="small" fullWidth value={terms.offerExpiryDate} onChange={(e) => setTerms((p) => ({ ...p, offerExpiryDate: e.target.value }))} />
                    </Grid>
                    {extractDynamicFieldsFromCanvas(canvasLayout)
                      .filter((f) => !['roleTitle', 'compensationCtc', 'joiningDate', 'workLocation', 'offerExpiryDate'].includes(f))
                      .map((fieldKey) => (
                        <Grid item xs={12} sm={4} key={fieldKey}>
                          <TextField
                            label={fieldKey}
                            size="small"
                            fullWidth
                            value={terms[fieldKey] || ''}
                            onChange={(e) => setTerms((p) => ({ ...p, [fieldKey]: e.target.value }))}
                            placeholder={`Value for {{${fieldKey}}}`}
                          />
                        </Grid>
                      ))}
                  </Grid>

                  <FormControlLabel
                    control={<Checkbox checked={signAndSend} onChange={(e) => setSignAndSend(e.target.checked)} />}
                    label={<Typography variant="body2" fontWeight={500}>Company-sign and email all selected candidates immediately</Typography>}
                  />

                  {signAndSend && (
                    <Stack spacing={1.5}>
                      <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                          <TextField label="Signatory Name" size="small" fullWidth value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Leave blank for account name" />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                          <TextField label="Signatory Title" size="small" fullWidth value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} />
                        </Grid>
                      </Grid>
                      <SignaturePad value={signatureData} onChange={setSignatureData} defaultTypedName={signerName} />
                    </Stack>
                  )}

                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<Send />}
                    disabled={bulkSubmitting || selectedCandidateIds.length === 0}
                    onClick={handleBulkSubmit}
                  >
                    {bulkSubmitting
                      ? 'Generating...'
                      : signAndSend
                      ? `Sign & Send to ${selectedCandidateIds.length} Candidate(s)`
                      : `Create ${selectedCandidateIds.length} Draft(s)`}
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}
    </AdminLayout>
  );
}

export default AdminDocumentsPage;
