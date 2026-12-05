import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Button, Card, CardContent, Chip, Stack,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, CircularProgress, Alert, Breadcrumbs,
  Link, Divider,
} from '@mui/material';
import { Add, MeetingRoom } from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { useParams, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { getRounds, createRound, recordBulkRoundScores } from '../../api/roundApi';
import { getCandidates } from '../../api/candidateApi';
import { saveRoundAssessment, getRoundAssessment } from '../../api/candidatePortalApi';

const ROUND_TYPE_COLORS = {
  TECHNICAL: 'primary',
  HR: 'secondary',
  ASSESSMENT: 'info',
  GD: 'warning',
  CUSTOM: 'default',
};

const ROUND_TYPES = ['TECHNICAL', 'HR', 'ASSESSMENT', 'GD', 'CUSTOM'];

function AdminRoundsPage() {
  const { hiringDriveId } = useParams();
  const navigate = useNavigate();

  const [rounds, setRounds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scoreRound, setScoreRound] = useState(null);
  const [driveCandidates, setDriveCandidates] = useState([]);
  const [scoreInputs, setScoreInputs] = useState({});
  const [savingScores, setSavingScores] = useState(false);
  const [scoreSuccess, setScoreSuccess] = useState('');

  // MCQ & Coding Test Builder state
  const [testRound, setTestRound] = useState(null);
  const [testTitle, setTestTitle] = useState('Technical Screening Test');
  const [testDuration, setTestDuration] = useState(30);
  const [mcqs, setMcqs] = useState([
    { id: 'q1', question: '', options: ['', '', '', ''], correctOptionIndex: 0 },
  ]);
  const [codingPrompt, setCodingPrompt] = useState('');
  const [savingTest, setSavingTest] = useState(false);

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm({
    defaultValues: { roundType: 'TECHNICAL' },
  });

  const fetchRounds = async () => {
    try {
      setLoading(true);
      const res = await getRounds(hiringDriveId);
      setRounds(res.data);
    } catch {
      setError('Failed to load rounds.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRounds(); }, [hiringDriveId]);

  const handleCreate = async (data) => {
    setSubmitting(true);
    try {
      await createRound(hiringDriveId, {
        ...data,
        roundOrder: data.roundOrder ? parseInt(data.roundOrder, 10) : rounds.length + 1,
        cutoffScore: data.cutoffScore ? parseFloat(data.cutoffScore) : 0,
      });
      reset({ roundType: 'TECHNICAL' });
      setCreateOpen(false);
      fetchRounds();
    } catch (err) {
      setError(err.response?.data || 'Failed to create round.');
    } finally {
      setSubmitting(false);
    }
  };

  const openBulkScoreDialog = async (round) => {
    setScoreRound(round);
    setScoreInputs({});
    try {
      const res = await getCandidates(hiringDriveId);
      setDriveCandidates(res.data);
    } catch {
      setError('Failed to load candidates for scoring.');
    }
  };

  const handleSaveBulkScores = async () => {
    const entries = Object.entries(scoreInputs)
      .filter(([, val]) => val !== '' && !Number.isNaN(Number(val)))
      .map(([candidateId, val]) => ({ candidateId, score: Number(val) }));
    if (entries.length === 0) return;
    setSavingScores(true);
    try {
      await recordBulkRoundScores(hiringDriveId, scoreRound.id, entries);
      setScoreSuccess(`Recorded ${entries.length} score(s) for ${scoreRound.name}.`);
      setScoreRound(null);
    } catch (err) {
      setError(err.response?.data || 'Failed to save bulk scores.');
    } finally {
      setSavingScores(false);
    }
  };

  const openTestBuilder = async (round) => {
    setTestRound(round);
    setTestTitle(`${round.name} Assessment`);
    setTestDuration(30);
    setMcqs([{ id: 'q1', question: '', options: ['', '', '', ''], correctOptionIndex: 0 }]);
    setCodingPrompt('');
    try {
      const res = await getRoundAssessment(hiringDriveId, round.id);
      if (res.data) {
        setTestTitle(res.data.title || `${round.name} Assessment`);
        setTestDuration(res.data.durationMinutes || 30);
        if (res.data.mcqs?.length > 0) setMcqs(res.data.mcqs);
        if (res.data.codingChallenge?.prompt) setCodingPrompt(res.data.codingChallenge.prompt);
      }
    } catch {
      // No existing assessment yet — use defaults
    }
  };

  const handleSaveTest = async () => {
    setSavingTest(true);
    try {
      const validMcqs = mcqs.filter((q) => q.question.trim());
      await saveRoundAssessment(hiringDriveId, testRound.id, {
        title: testTitle,
        durationMinutes: Number(testDuration) || 30,
        mcqs: validMcqs,
        codingChallenge: codingPrompt.trim()
          ? { title: 'Coding Challenge', prompt: codingPrompt.trim(), defaultLanguage: 'java' }
          : null,
      });
      setScoreSuccess(`Saved MCQ & Coding assessment for ${testRound.name}.`);
      setTestRound(null);
    } catch (err) {
      setError(err.response?.data || 'Failed to save assessment.');
    } finally {
      setSavingTest(false);
    }
  };

  return (
    <AdminLayout>
      <Breadcrumbs sx={{ mb: 2 }}>
        <Link component="button" variant="body2" underline="hover" onClick={() => navigate('/admin/hiring-drives')}>
          Hiring Drives
        </Link>
        <Typography variant="body2" color="text.primary">Interview Rounds</Typography>
      </Breadcrumbs>

      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h5">Interview Rounds</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
          Add Round
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {scoreSuccess && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setScoreSuccess('')}>{scoreSuccess}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}><CircularProgress /></Box>
      ) : rounds.length === 0 ? (
        <Box sx={{ textAlign: 'center', mt: 8 }}>
          <MeetingRoom sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography color="text.secondary">No rounds configured yet.</Typography>
          <Typography variant="body2" color="text.secondary">
            Add at least one round (TECHNICAL, HR) before generating questions.
          </Typography>
        </Box>
      ) : (
        <Stack spacing={2} sx={{ maxWidth: 600 }}>
          {rounds.map((round, index) => (
            <Card key={round.id} variant="outlined">
              <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box
                    sx={{
                      width: 36, height: 36, borderRadius: '50%',
                      bgcolor: 'primary.light', color: 'white',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, fontSize: 14,
                    }}
                  >
                    {index + 1}
                  </Box>
                  <Box>
                    <Typography fontWeight={600}>{round.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Order #{round.roundOrder || index + 1} · Cutoff: {round.cutoffScore ?? 0}%
                    </Typography>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {(round.roundType === 'ASSESSMENT' || round.roundType === 'GD') && (
                    <Button size="small" variant="outlined" onClick={() => openBulkScoreDialog(round)}>
                      Record Scores
                    </Button>
                  )}
                  {round.roundType === 'ASSESSMENT' && (
                    <Button size="small" variant="contained" onClick={() => openTestBuilder(round)}>
                      MCQ &amp; Code Test
                    </Button>
                  )}
                  <Chip
                    label={round.roundType}
                    color={ROUND_TYPE_COLORS[round.roundType] || 'default'}
                    size="small"
                  />
                </Box>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {/* Create Round Dialog */}
      <Dialog open={createOpen} onClose={() => { setCreateOpen(false); reset({ roundType: 'TECHNICAL' }); }} maxWidth="xs" fullWidth>
        <DialogTitle>Add Interview Round</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Round Name"
              fullWidth
              placeholder="e.g. Technical Round 1"
              {...register('name', { required: 'Round name is required' })}
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
            />
            <TextField
              select
              label="Round Type"
              fullWidth
              value={watch('roundType')}
              onChange={(e) => setValue('roundType', e.target.value)}
            >
              {ROUND_TYPES.map((t) => (
                <MenuItem key={t} value={t}>{t}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Round Order"
              type="number"
              fullWidth
              defaultValue={rounds.length + 1}
              {...register('roundOrder')}
            />
            <TextField
              label="Cutoff Score (%)"
              type="number"
              fullWidth
              defaultValue={0}
              {...register('cutoffScore')}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setCreateOpen(false); reset({ roundType: 'TECHNICAL' }); }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(handleCreate)} disabled={submitting}>
            {submitting ? <CircularProgress size={18} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Score Dialog for ASSESSMENT / GD rounds */}
      <Dialog open={Boolean(scoreRound)} onClose={() => setScoreRound(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Record Scores — {scoreRound?.name} ({scoreRound?.roundType})</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            {driveCandidates.map((c) => (
              <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={500} noWrap>{c.fullName}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>{c.email}</Typography>
                </Box>
                <TextField
                  size="small"
                  type="number"
                  label="Score (0-100)"
                  inputProps={{ min: 0, max: 100 }}
                  value={scoreInputs[c.id] ?? ''}
                  onChange={(e) => setScoreInputs((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  sx={{ width: 140 }}
                />
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setScoreRound(null)}>Cancel</Button>
          <Button variant="contained" disabled={savingScores} onClick={handleSaveBulkScores}>
            {savingScores ? 'Saving...' : 'Save Scores'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* MCQ & Coding Assessment Builder Dialog */}
      <Dialog open={Boolean(testRound)} onClose={() => setTestRound(null)} maxWidth="md" fullWidth>
        <DialogTitle>Configure MCQ &amp; Coding Test — {testRound?.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Assessment Title"
                fullWidth
                size="small"
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
              />
              <TextField
                label="Duration (minutes)"
                type="number"
                size="small"
                value={testDuration}
                onChange={(e) => setTestDuration(e.target.value)}
                sx={{ width: 180 }}
              />
            </Stack>

            <Divider />
            <Typography variant="subtitle2">MCQ Questions</Typography>
            {mcqs.map((q, qIdx) => (
              <Box key={q.id} sx={{ p: 2, border: '1px solid #e4e4e7', borderRadius: 2 }}>
                <TextField
                  label={`Question ${qIdx + 1}`}
                  fullWidth
                  size="small"
                  value={q.question}
                  onChange={(e) => {
                    const copy = [...mcqs];
                    copy[qIdx] = { ...copy[qIdx], question: e.target.value };
                    setMcqs(copy);
                  }}
                  sx={{ mb: 1.5 }}
                />
                <Stack spacing={1}>
                  {q.options.map((opt, oIdx) => (
                    <TextField
                      key={oIdx}
                      label={`Option ${oIdx + 1}${q.correctOptionIndex === oIdx ? ' (Correct)' : ''}`}
                      size="small"
                      fullWidth
                      value={opt}
                      onChange={(e) => {
                        const copy = [...mcqs];
                        const opts = [...copy[qIdx].options];
                        opts[oIdx] = e.target.value;
                        copy[qIdx] = { ...copy[qIdx], options: opts };
                        setMcqs(copy);
                      }}
                    />
                  ))}
                  <TextField
                    select
                    label="Correct Option"
                    size="small"
                    value={q.correctOptionIndex}
                    onChange={(e) => {
                      const copy = [...mcqs];
                      copy[qIdx] = { ...copy[qIdx], correctOptionIndex: Number(e.target.value) };
                      setMcqs(copy);
                    }}
                    sx={{ width: 200 }}
                  >
                    {[0, 1, 2, 3].map((idx) => (
                      <MenuItem key={idx} value={idx}>Option {idx + 1}</MenuItem>
                    ))}
                  </TextField>
                </Stack>
              </Box>
            ))}
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                setMcqs((prev) => [
                  ...prev,
                  { id: `q${prev.length + 1}`, question: '', options: ['', '', '', ''], correctOptionIndex: 0 },
                ])
              }
            >
              + Add MCQ Question
            </Button>

            <Divider />
            <TextField
              label="Coding Challenge Prompt (optional)"
              multiline
              rows={3}
              fullWidth
              placeholder="e.g. Write a function to find the first non-repeating character in a string..."
              value={codingPrompt}
              onChange={(e) => setCodingPrompt(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setTestRound(null)}>Cancel</Button>
          <Button variant="contained" disabled={savingTest} onClick={handleSaveTest}>
            {savingTest ? 'Saving...' : 'Save Assessment'}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}

export default AdminRoundsPage;
