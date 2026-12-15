import React, { useEffect, useState, useCallback } from 'react';
import {
  Box, Typography, Accordion, AccordionSummary, AccordionDetails,
  TextField, Chip, Stack, Button, CircularProgress, Alert, Dialog,
  DialogTitle, DialogContent, DialogActions, Divider, LinearProgress,
  ToggleButton, ToggleButtonGroup, MenuItem, Grid, Card, CardContent, CardHeader,
} from '@mui/material';
import {
  ExpandMore, CheckCircle, Send, ArrowBack, Add, Timer, PersonOutline,
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import InterviewerLayout from '../../components/InterviewerLayout';
import { PageLoader } from '../../components/ui';
import { getSession, evaluateQuestion, submitSession, addCustomQuestion } from '../../api/sessionApi';
import { getCandidateProfile } from '../../api/resumeApi';

const DIFFICULTY_COLORS = { EASY: 'success', MEDIUM: 'warning', HARD: 'error' };
const DIFFICULTY_LEVELS = ['EASY', 'MEDIUM', 'HARD'];

const VERDICT_LABELS = {
  GOOD: { label: 'Good', color: 'success' },
  AVERAGE: { label: 'Average', color: 'warning' },
  POOR: { label: 'Poor', color: 'error' },
};

function VerdictSelector({ value, onChange, disabled }) {
  return (
    <ToggleButtonGroup
      value={value || null}
      exclusive
      onChange={(_, v) => { if (v !== null) onChange(v); }}
      size="small"
      disabled={disabled}
    >
      {Object.entries(VERDICT_LABELS).map(([key, { label, color }]) => (
        <ToggleButton
          key={key}
          value={key}
          color={color}
          sx={{ minWidth: 80, fontWeight: value === key ? 700 : 400 }}
        >
          {label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

function InterviewSessionPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Per-question local eval state: { [questionId]: { notes: '', verdict: null } }
  const [evalState, setEvalState] = useState({});

  // Custom question dialog
  const [customDialog, setCustomDialog] = useState(false);
  const [customForm, setCustomForm] = useState({ questionText: '', difficultyLevel: 'MEDIUM' });
  const [addingCustom, setAddingCustom] = useState(false);

  // Candidate Quick Brief sidebar + live interview stopwatch
  const [candidateProfile, setCandidateProfile] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [groupBy, setGroupBy] = useState('section'); // 'section' | 'difficulty'

  const fetchSession = useCallback(async () => {
    try {
      const res = await getSession(sessionId);
      const s = res.data;
      setSession(s);

      if (s?.candidateId) {
        getCandidateProfile(s.candidateId)
          .then((pRes) => setCandidateProfile(pRes.data))
          .catch(() => {});
      }

      // Seed eval state from server-side data (notes/verdict already persisted)
      setEvalState((prev) => {
        const next = { ...prev };
        s.questions?.forEach((q) => {
          if (!next[q.id]) {
            next[q.id] = { notes: q.notes || '', verdict: q.verdict || null };
          }
        });
        return next;
      });
    } catch {
      setError('Failed to load session.');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => { fetchSession(); }, [fetchSession]);

  const isCompleted = session?.status === 'COMPLETED';

  useEffect(() => {
    if (!session || isCompleted) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [session, isCompleted]);

  const formatElapsed = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleEvalSave = async (questionId) => {
    if (isCompleted) return;
    const ev = evalState[questionId];
    if (!ev?.verdict) return; // verdict is required
    setSaving(true);
    try {
      await evaluateQuestion(sessionId, questionId, {
        notes: ev.notes,
        verdict: ev.verdict,
      });
    } catch {
      // non-blocking save — errors surfaced on submit if needed
    } finally {
      setSaving(false);
    }
  };

  const handleVerdictChange = async (questionId, verdict) => {
    if (isCompleted) return;
    setEvalState((prev) => ({ ...prev, [questionId]: { ...prev[questionId], verdict } }));
    setSaving(true);
    try {
      await evaluateQuestion(sessionId, questionId, {
        notes: evalState[questionId]?.notes || '',
        verdict,
      });
    } catch {
      // non-blocking
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomQuestion = async () => {
    if (!customForm.questionText.trim()) return;
    setAddingCustom(true);
    try {
      await addCustomQuestion(sessionId, {
        questionText: customForm.questionText.trim(),
        difficultyLevel: customForm.difficultyLevel,
      });
      setCustomForm({ questionText: '', difficultyLevel: 'MEDIUM' });
      setCustomDialog(false);
      await fetchSession();
    } catch (err) {
      setError(err.response?.data || 'Failed to add question.');
    } finally {
      setAddingCustom(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await submitSession(sessionId);
      setSession(res.data);
      setSubmitted(true);
      setConfirmOpen(false);
    } catch (err) {
      setError(err.response?.data || 'Failed to submit session.');
    } finally {
      setSubmitting(false);
    }
  };

  const groupedByDifficulty = session?.questions?.reduce((acc, q) => {
    const key = q.difficultyLevel || 'MEDIUM';
    acc[key] = acc[key] || [];
    acc[key].push(q);
    return acc;
  }, {}) || {};

  const groupedBySection = session?.questions?.reduce((acc, q) => {
    const key = (q.skill && q.skill.trim()) ? q.skill.trim() : 'General';
    acc[key] = acc[key] || [];
    acc[key].push(q);
    return acc;
  }, {}) || {};

  const sectionEntries = groupBy === 'section'
    ? Object.entries(groupedBySection)
    : ['EASY', 'MEDIUM', 'HARD'].filter((l) => groupedByDifficulty[l]).map((l) => [l, groupedByDifficulty[l]]);

  const evaluatedCount = session?.questions?.filter((q) => evalState[q.id]?.verdict || q.verdict).length || 0;
  const totalCount = session?.questions?.length || 0;
  const verdictValues = Object.values(evalState).map((v) => v?.verdict).filter(Boolean);
  const goodCount = verdictValues.filter((v) => v === 'GOOD').length;
  const avgCount = verdictValues.filter((v) => v === 'AVERAGE').length;
  const poorCount = verdictValues.filter((v) => v === 'POOR').length;
  const estimatedScore = verdictValues.length > 0
    ? Math.round(((goodCount * 3 + avgCount * 2 + poorCount * 1) / (verdictValues.length * 3)) * 100)
    : null;

  if (loading) {
    return (
      <InterviewerLayout>
        <PageLoader variant="detail" message="Loading interview session..." />
      </InterviewerLayout>
    );
  }

  return (
    <InterviewerLayout>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Button
          startIcon={<ArrowBack />}
          size="small"
          onClick={() => navigate('/interviewer/assignments')}
          sx={{ mb: 1 }}
        >
          Back to Assignments
        </Button>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>{session?.candidateFullName}</Typography>
            <Typography variant="body2" color="text.secondary">
              Round: <b>{session?.interviewRoundName}</b>
              {session?.difficultyLevel && (
                <> · <Chip label={session.difficultyLevel} color={DIFFICULTY_COLORS[session.difficultyLevel]} size="small" sx={{ ml: 0.5 }} /></>
              )}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {!isCompleted && (
              <Chip
                icon={<Timer fontSize="small" />}
                label={`Elapsed: ${formatElapsed(elapsedSeconds)}`}
                variant="outlined"
                color="primary"
              />
            )}
            {estimatedScore !== null && !isCompleted && (
              <Chip
                label={`Est. Score: ${estimatedScore}%`}
                color={estimatedScore >= 70 ? 'success' : estimatedScore >= 45 ? 'warning' : 'error'}
                variant="outlined"
              />
            )}
            {isCompleted && session?.sessionScore != null && (
              <Chip label={`Final Score: ${session.sessionScore}%`} color="success" variant="outlined" />
            )}
            <Chip
              label={session?.status?.replace('_', ' ')}
              color={session?.status === 'COMPLETED' ? 'success' : 'warning'}
              icon={session?.status === 'COMPLETED' ? <CheckCircle /> : undefined}
            />
          </Box>
        </Box>

        {/* Evaluation progress */}
        {!isCompleted && (
          <Box sx={{ mt: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" color="text.secondary">Questions Evaluated</Typography>
              <Typography variant="caption" color="text.secondary">{evaluatedCount}/{totalCount}</Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={totalCount > 0 ? Math.round((evaluatedCount / totalCount) * 100) : 0}
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Box>
        )}
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {submitted && (
        <Alert severity="success" sx={{ mb: 2 }}>
          Session submitted. Score: <b>{session?.sessionScore ?? 0}</b> / 100
        </Alert>
      )}

      {saving && <LinearProgress sx={{ mb: 1 }} />}

      <Grid container spacing={3} alignItems="flex-start">
        {/* Left: Interview Questions & Sticky Submit Bar */}
        <Grid item xs={12} lg={8}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Only evaluated questions count toward the final score — unasked questions are skipped without penalty.
            </Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={groupBy}
              onChange={(_, v) => { if (v) setGroupBy(v); }}
            >
              <ToggleButton value="section" sx={{ textTransform: 'none', px: 1.5 }}>
                Section / Topic
              </ToggleButton>
              <ToggleButton value="difficulty" sx={{ textTransform: 'none', px: 1.5 }}>
                Difficulty
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {sectionEntries.map(([sectionName, questionsInSection], sectionIdx) => {
            const sectionEvaluated = questionsInSection.filter((q) => evalState[q.id]?.verdict || q.verdict).length;
            return (
              <Box key={sectionName} sx={{ mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  <Chip
                    label={sectionName}
                    color={groupBy === 'difficulty' ? (DIFFICULTY_COLORS[sectionName] || 'default') : 'primary'}
                    variant={groupBy === 'section' ? 'outlined' : 'filled'}
                    size="small"
                    sx={{ fontWeight: 600 }}
                  />
                  <Typography variant="body2" color="text.secondary">
                    {questionsInSection.length} question{questionsInSection.length > 1 ? 's' : ''} · {sectionEvaluated} evaluated
                  </Typography>
                </Box>

                <Stack spacing={1.5}>
                  {questionsInSection.map((q, idx) => {
                    const ev = evalState[q.id] || {};
                    const isEvaluated = !!ev.verdict;
                    return (
                      <Accordion key={q.id} variant="outlined" defaultExpanded={!isCompleted && sectionIdx === 0}>
                        <AccordionSummary expandIcon={<ExpandMore />}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', pr: 1 }}>
                            <Typography variant="body2" fontWeight={500} sx={{ flex: 1 }}>
                              {idx + 1}. {q.questionText}
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
                              {q.source === 'CUSTOM' && (
                                <Chip label="Custom" size="small" variant="outlined" />
                              )}
                              {groupBy === 'section' && q.difficultyLevel && (
                                <Chip label={q.difficultyLevel} size="small" color={DIFFICULTY_COLORS[q.difficultyLevel]} variant="outlined" />
                              )}
                              {groupBy === 'difficulty' && q.skill && (
                                <Chip label={q.skill} size="small" variant="outlined" color="info" />
                              )}
                              {isEvaluated && (
                                <Chip
                                  label={VERDICT_LABELS[ev.verdict]?.label}
                                  color={VERDICT_LABELS[ev.verdict]?.color}
                                  size="small"
                                />
                              )}
                            </Box>
                          </Box>
                        </AccordionSummary>

                        <AccordionDetails>
                          <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 1 }}>
                            VERDICT
                          </Typography>
                          <Box sx={{ mb: 2 }}>
                            <VerdictSelector
                              value={ev.verdict}
                              onChange={(v) => handleVerdictChange(q.id, v)}
                              disabled={isCompleted}
                            />
                            {!isCompleted && !ev.verdict && (
                              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.5 }}>
                                Select a verdict to record this evaluation
                              </Typography>
                            )}
                          </Box>

                          <Divider sx={{ my: 1.5 }} />

                          <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 1 }}>
                            NOTES
                          </Typography>
                          <TextField
                            multiline
                            rows={2}
                            fullWidth
                            size="small"
                            placeholder="Add your observations about the candidate's answer..."
                            value={ev.notes || ''}
                            onChange={(e) =>
                              setEvalState((prev) => ({
                                ...prev,
                                [q.id]: { ...prev[q.id], notes: e.target.value },
                              }))
                            }
                            onBlur={() => handleEvalSave(q.id)}
                            disabled={isCompleted}
                          />
                        </AccordionDetails>
                      </Accordion>
                    );
                  })}
                </Stack>
              </Box>
            );
          })}

          {/* Sticky Bottom Action Bar */}
          {!isCompleted && (
            <Card
              elevation={4}
              sx={{
                position: 'sticky',
                bottom: 16,
                mt: 2,
                zIndex: 20,
                border: '1px solid #e4e4e7',
              }}
            >
              <CardContent
                sx={{
                  py: 1.5,
                  px: 2.5,
                  '&:last-child': { pb: 1.5 },
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1.5,
                }}
              >
                <Button
                  variant="outlined"
                  startIcon={<Add />}
                  onClick={() => setCustomDialog(true)}
                >
                  Add Custom Question
                </Button>

                {totalCount > 0 && (
                  <Button
                    variant="contained"
                    size="large"
                    color="success"
                    startIcon={<Send />}
                    onClick={() => setConfirmOpen(true)}
                  >
                    Submit Interview ({evaluatedCount}/{totalCount})
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </Grid>

        {/* Right: Sticky Candidate Quick Brief & Live Scorecard */}
        <Grid item xs={12} lg={4}>
          <Stack spacing={2} sx={{ position: { lg: 'sticky' }, top: { lg: 80 } }}>
            <Card variant="outlined">
              <CardHeader
                avatar={<PersonOutline color="primary" fontSize="small" />}
                title="Live Scorecard"
                titleTypographyProps={{ variant: 'subtitle2', fontWeight: 700 }}
              />
              <Divider />
              <CardContent>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip label={`Good: ${goodCount}`} color="success" size="small" variant="outlined" />
                  <Chip label={`Average: ${avgCount}`} color="warning" size="small" variant="outlined" />
                  <Chip label={`Poor: ${poorCount}`} color="error" size="small" variant="outlined" />
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                  Evaluated {evaluatedCount} of {totalCount} questions
                  {estimatedScore !== null ? ` · Current avg: ${estimatedScore}%` : ''}
                </Typography>
              </CardContent>
            </Card>

            {candidateProfile && (
              <Card variant="outlined">
                <CardHeader
                  title="Candidate Quick Brief"
                  titleTypographyProps={{ variant: 'subtitle2', fontWeight: 700 }}
                  action={
                    candidateProfile.jdMatchScore != null && (
                      <Chip
                        label={`ATS: ${candidateProfile.jdMatchScore}%`}
                        size="small"
                        color={candidateProfile.jdMatchScore >= 70 ? 'success' : candidateProfile.jdMatchScore >= 40 ? 'warning' : 'error'}
                      />
                    )
                  }
                />
                <Divider />
                <CardContent>
                  <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
                    PRIMARY SKILLS
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1.5 }}>
                    {candidateProfile.primarySkills?.length > 0 ? (
                      candidateProfile.primarySkills.map((sk) => (
                        <Chip key={sk} label={sk} size="small" color="primary" variant="outlined" />
                      ))
                    ) : (
                      <Typography variant="caption" color="text.secondary">None listed</Typography>
                    )}
                  </Box>

                  {candidateProfile.projects?.length > 0 && (
                    <>
                      <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
                        KEY PROJECTS
                      </Typography>
                      <Stack spacing={1}>
                        {candidateProfile.projects.slice(0, 3).map((p, idx) => (
                          <Box key={p.id || idx} sx={{ p: 1, borderRadius: 1.5, bgcolor: 'grey.50', border: '1px solid #e4e4e7' }}>
                            <Typography variant="caption" fontWeight={700} sx={{ display: 'block' }}>
                              {p.projectName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.35 }}>
                              {p.description}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </Stack>
        </Grid>
      </Grid>

      {/* Confirm Submit dialog */}
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Submit Interview Session?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Once submitted, you cannot add questions or change evaluations. The candidate's score will be calculated automatically.
          </Typography>
          <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 2 }}>
            <Typography variant="body2">
              Evaluated: <b>{evaluatedCount}/{totalCount}</b> questions
            </Typography>
            {evaluatedCount < totalCount && (
              <Typography variant="caption" color="text.secondary">
                Unevaluated questions will not contribute to the score.
              </Typography>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="success"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? <CircularProgress size={18} color="inherit" /> : 'Confirm Submit'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Custom Question dialog */}
      <Dialog open={customDialog} onClose={() => !addingCustom && setCustomDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Custom Question</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Question Text"
              multiline
              rows={3}
              fullWidth
              value={customForm.questionText}
              onChange={(e) => setCustomForm((p) => ({ ...p, questionText: e.target.value }))}
              placeholder="Type your question here..."
            />
            <TextField
              select
              label="Difficulty Level"
              fullWidth
              value={customForm.difficultyLevel}
              onChange={(e) => setCustomForm((p) => ({ ...p, difficultyLevel: e.target.value }))}
            >
              {DIFFICULTY_LEVELS.map((d) => (
                <MenuItem key={d} value={d}>{d}</MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCustomDialog(false)} disabled={addingCustom}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleAddCustomQuestion}
            disabled={addingCustom || !customForm.questionText.trim()}
          >
            {addingCustom ? <CircularProgress size={18} color="inherit" /> : 'Add Question'}
          </Button>
        </DialogActions>
      </Dialog>
    </InterviewerLayout>
  );
}

export default InterviewSessionPage;
