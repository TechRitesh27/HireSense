import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Radio,
  RadioGroup,
  FormControlLabel,
  TextField,
  MenuItem,
  CircularProgress,
  Alert,
  Stack,
  Tabs,
  Tab,
} from '@mui/material';
import { Timer, Send, CheckCircleOutline, ArrowBack, PlayArrow } from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import CandidateLayout from '../../components/CandidateLayout';
import { PageHeader, StatusBadge } from '../../components/ui';
import { getAssessmentForCandidate, submitAssessment, runCandidateCode } from '../../api/candidatePortalApi';

const LANGUAGES = [
  { value: 'java', label: 'Java', starter: 'public class Solution {\n    public static void main(String[] args) {\n        // Write your code here\n    }\n}' },
  { value: 'python', label: 'Python 3', starter: 'def solve():\n    # Write your code here\n    pass\n' },
  { value: 'javascript', label: 'JavaScript (Node)', starter: 'function solve() {\n  // Write your code here\n}\n' },
  { value: 'cpp', label: 'C++', starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your code here\n    return 0;\n}\n' },
];

function CandidateAssessmentPage() {
  const { roundId } = useParams();
  const navigate = useNavigate();

  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mcqAnswers, setMcqAnswers] = useState({});
  const [language, setLanguage] = useState('java');
  const [code, setCode] = useState(LANGUAGES[0].starter);
  const [codeByProblem, setCodeByProblem] = useState({});
  const [activeProblemIdx, setActiveProblemIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(1800);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [stdinInput, setStdinInput] = useState('');
  const [runningCode, setRunningCode] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await getAssessmentForCandidate(roundId);
        setAssessment(res.data);
        const initialSeconds = res.data.remainingSeconds != null
          ? res.data.remainingSeconds
          : (res.data.durationMinutes || 30) * 60;
        setSecondsLeft(initialSeconds);
        const list = res.data.codingChallenges?.length > 0
          ? res.data.codingChallenges
          : res.data.codingChallenge
          ? [res.data.codingChallenge]
          : [];
        const defaultLang = list[0]?.defaultLanguage || 'java';
        setLanguage(defaultLang);
        const foundLang = LANGUAGES.find((l) => l.value === defaultLang) || LANGUAGES[0];
        const initialMap = {};
        list.forEach((cc, idx) => {
          const key = cc.id || cc.title || `Problem ${idx + 1}`;
          initialMap[key] = cc.starterCode || foundLang.starter;
        });
        setCodeByProblem(initialMap);
        if (list[0]?.starterCode) {
          setCode(list[0].starterCode);
        } else {
          setCode(foundLang.starter);
        }
      } catch (err) {
        setError(err.response?.data?.message || err.response?.data || 'Failed to load assessment.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [roundId]);

  const handleSubmit = useCallback(async () => {
    if (submitting || result) return;
    setSubmitting(true);
    setError('');
    try {
      const hasCoding = assessment?.roundType !== 'ASSESSMENT'
        && ((assessment?.codingChallenges?.length > 0) || Boolean(assessment?.codingChallenge));
      const res = await submitAssessment(roundId, {
        mcqAnswers,
        codeSubmission: hasCoding ? code : null,
        codeSubmissions: hasCoding ? codeByProblem : null,
        codingLanguage: hasCoding ? language : null,
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }, [assessment, code, codeByProblem, language, mcqAnswers, result, roundId, submitting]);

  useEffect(() => {
    if (!assessment || assessment.alreadySubmitted || result || assessment.windowStatus !== 'OPEN') return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            handleSubmit();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [assessment, handleSubmit, result]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const codingList = assessment?.roundType === 'ASSESSMENT'
    ? []
    : assessment?.codingChallenges?.length > 0
    ? assessment.codingChallenges
    : assessment?.codingChallenge
    ? [assessment.codingChallenge]
    : [];
  const showCoding = codingList.length > 0;
  const activeChallenge = codingList[activeProblemIdx] || codingList[0] || null;
  const activeKey = activeChallenge ? (activeChallenge.id || activeChallenge.title || `Problem ${activeProblemIdx + 1}`) : 'default';
  const activeCodeValue = codeByProblem[activeKey] ?? code;
  const isOpenWindow = assessment?.windowStatus === 'OPEN';
  const answeredCount = Object.keys(mcqAnswers).length;
  const totalMcqs = assessment?.mcqs?.length || 0;

  const isStarterTemplate = (val) =>
    !val || !val.trim() || LANGUAGES.some((l) => l.starter.trim() === val.trim());

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    setRunResult(null);
    const found = LANGUAGES.find((l) => l.value === newLang);
    if (!found) return;
    if (isStarterTemplate(activeCodeValue)) {
      setCode(found.starter);
    }
    setCodeByProblem((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (isStarterTemplate(next[k])) {
          next[k] = found.starter;
        }
      });
      if (isStarterTemplate(next[activeKey])) {
        next[activeKey] = found.starter;
      }
      return next;
    });
  };

  const handleRunCode = async () => {
    setRunningCode(true);
    setRunResult(null);
    try {
      const res = await runCandidateCode(roundId, {
        language,
        code: activeCodeValue,
        stdin: stdinInput,
      });
      setRunResult(res.data);
    } catch (err) {
      setRunResult({
        success: false,
        output: '',
        error: err.response?.data?.message || err.response?.data || 'Failed to execute code.',
      });
    } finally {
      setRunningCode(false);
    }
  };

  return (
    <CandidateLayout>
      <PageHeader
        title={assessment?.title || 'Assessment'}
        subtitle={
          assessment
            ? `${assessment.roundName} · ${showCoding ? 'Answer MCQs and complete the coding challenge' : 'Answer all Multiple Choice Questions within the time limit'}`
            : ''
        }
        backAction={
          <Button size="small" startIcon={<ArrowBack />} onClick={() => navigate('/candidate/dashboard')}>
            Back to Portal
          </Button>
        }
        actions={
          assessment && isOpenWindow && !assessment.alreadySubmitted && !result && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <StatusBadge
                label={`Time Left: ${formatTime(secondsLeft)}`}
                variant={secondsLeft < 300 ? 'error' : 'info'}
              />
              <Button
                variant="contained"
                startIcon={<Send fontSize="small" />}
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? 'Submitting...' : 'Submit Assessment'}
              </Button>
            </Box>
          )
        }
      />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}><CircularProgress /></Box>
      ) : result ? (
        <Card>
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <CheckCircleOutline sx={{ fontSize: 48, color: 'success.main', mb: 1.5 }} />
            <Typography variant="h5" fontWeight={700} gutterBottom>
              Assessment Submitted!
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              {result.message || 'Your responses have been recorded. Results will be reviewed and shared by the hiring team.'}
            </Typography>
            <Button variant="contained" onClick={() => navigate('/candidate/dashboard')}>
              Return to Portal
            </Button>
          </CardContent>
        </Card>
      ) : assessment?.alreadySubmitted ? (
        <Alert severity="info">
          You have already submitted this assessment. Results will be shared by the hiring team after review.
        </Alert>
      ) : assessment?.windowStatus === 'UPCOMING' ? (
        <Alert severity="info">
          This assessment is scheduled for{' '}
          <b>{String(assessment.scheduledAt).replace('T', ' ').slice(0, 16)}</b>
          {assessment.windowEndAt ? ` to ${String(assessment.windowEndAt).replace('T', ' ').slice(0, 16)}` : ''}.
          Please return during the scheduled time slot.
        </Alert>
      ) : assessment?.windowStatus === 'CLOSED' ? (
        <Alert severity="warning">
          The scheduled time slot for this assessment ({String(assessment.scheduledAt).replace('T', ' ').slice(0, 16)} – {String(assessment.windowEndAt).replace('T', ' ').slice(0, 16)}) has ended.
        </Alert>
      ) : assessment && (
        <Box sx={{ pb: 10 }}>
          <Grid container spacing={3}>
            {/* MCQ Section (hidden when a CODING round has 0 MCQs) */}
            {(totalMcqs > 0 || !showCoding) && (
            <Grid item xs={12} lg={showCoding ? 6 : 12}>
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Typography variant="subtitle1" fontWeight={600}>
                      Multiple Choice Questions ({totalMcqs})
                    </Typography>
                    <Timer fontSize="small" color="action" />
                  </Box>

                  {totalMcqs === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No MCQs configured for this round.
                    </Typography>
                  ) : (
                    <Stack spacing={2.5}>
                      {assessment.mcqs.map((q, idx) => (
                        <Box key={q.id || idx} sx={{ p: 2, borderRadius: 2, border: '1px solid #e4e4e7' }}>
                          <Typography variant="body2" fontWeight={600} sx={{ mb: 1 }}>
                            {idx + 1}. {q.question}
                          </Typography>
                          <RadioGroup
                            value={mcqAnswers[q.id] ?? ''}
                            onChange={(e) =>
                              setMcqAnswers((prev) => ({ ...prev, [q.id]: parseInt(e.target.value, 10) }))
                            }
                          >
                            {(q.options || []).map((opt, oIdx) => (
                              <FormControlLabel
                                key={oIdx}
                                value={oIdx}
                                control={<Radio size="small" />}
                                label={<Typography variant="body2">{opt}</Typography>}
                              />
                            ))}
                          </RadioGroup>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </CardContent>
              </Card>
            </Grid>
            )}

            {/* Coding Workspace (only shown for CODING rounds with coding challenge(s)) */}
            {showCoding && (
              <Grid item xs={12} lg={totalMcqs > 0 ? 6 : 12}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2.5 }}>
                    {codingList.length > 1 && (
                      <Tabs
                        value={activeProblemIdx}
                        onChange={(_, v) => setActiveProblemIdx(v)}
                        variant="scrollable"
                        scrollButtons="auto"
                        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
                      >
                        {codingList.map((cc, idx) => (
                          <Tab key={cc.id || idx} label={`Problem ${idx + 1}: ${cc.title || 'Challenge'}`} />
                        ))}
                      </Tabs>
                    )}

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1.5, flexWrap: 'wrap' }}>
                      <Typography variant="subtitle1" fontWeight={600}>
                        {activeChallenge?.title || 'Coding Workspace'}
                      </Typography>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <TextField
                          select
                          size="small"
                          label="Language"
                          value={language}
                          onChange={(e) => handleLanguageChange(e.target.value)}
                          sx={{ width: 165 }}
                        >
                          {LANGUAGES.map((l) => (
                            <MenuItem key={l.value} value={l.value}>{l.label}</MenuItem>
                          ))}
                        </TextField>
                        <Button
                          variant="outlined"
                          color="success"
                          size="small"
                          startIcon={runningCode ? <CircularProgress size={14} color="inherit" /> : <PlayArrow fontSize="small" />}
                          disabled={runningCode}
                          onClick={handleRunCode}
                          sx={{ height: 40, whiteSpace: 'nowrap' }}
                        >
                          {runningCode ? 'Running...' : 'Run Code'}
                        </Button>
                      </Stack>
                    </Box>

                    {activeChallenge?.prompt && (
                      <Alert severity="info" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
                        {activeChallenge.prompt}
                      </Alert>
                    )}

                    <Box
                      component="textarea"
                      value={activeCodeValue}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCode(val);
                        setCodeByProblem((prev) => ({ ...prev, [activeKey]: val }));
                      }}
                      spellCheck={false}
                      sx={{
                        width: '100%',
                        minHeight: 380,
                        p: 2,
                        borderRadius: '8px',
                        border: '1px solid #27272a',
                        bgcolor: '#09090b',
                        color: '#fafafa',
                        fontFamily: '"JetBrains Mono", "Fira Code", Consolas, monospace',
                        fontSize: '0.85rem',
                        lineHeight: 1.6,
                        resize: 'vertical',
                        outline: 'none',
                      }}
                    />

                    <TextField
                      label="Custom Input (stdin — optional)"
                      size="small"
                      fullWidth
                      multiline
                      rows={2}
                      value={stdinInput}
                      onChange={(e) => setStdinInput(e.target.value)}
                      placeholder="Enter test input to pass to your program..."
                      sx={{ mt: 2 }}
                    />

                    {runResult && (
                      <Box
                        sx={{
                          mt: 1.5,
                          p: 1.5,
                          borderRadius: '8px',
                          border: `1px solid ${runResult.success ? '#86efac' : '#fca5a5'}`,
                          bgcolor: runResult.success ? '#f0fdf4' : '#fef2f2',
                        }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                          <Typography variant="caption" fontWeight={700} color={runResult.success ? 'success.main' : 'error.main'}>
                            {runResult.success ? 'Execution Succeeded' : 'Compilation / Runtime Error'}
                            {runResult.durationMs != null ? ` (${runResult.durationMs} ms)` : ''}
                          </Typography>
                        </Box>
                        {runResult.output && (
                          <Box
                            component="pre"
                            sx={{ m: 0, fontFamily: 'monospace', fontSize: 12, whiteSpace: 'pre-wrap', color: '#18181b' }}
                          >
                            {runResult.output}
                          </Box>
                        )}
                        {runResult.error && (
                          <Box
                            component="pre"
                            sx={{ m: 0, mt: runResult.output ? 1 : 0, fontFamily: 'monospace', fontSize: 12, whiteSpace: 'pre-wrap', color: '#b91c1c' }}
                          >
                            {runResult.error}
                          </Box>
                        )}
                        {!runResult.output && !runResult.error && (
                          <Typography variant="caption" color="text.secondary">
                            (Program exited with no output)
                          </Typography>
                        )}
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            )}
          </Grid>

          {/* Sticky Bottom Submit Bar */}
          <Card
            elevation={4}
            sx={{
              position: 'sticky',
              bottom: 16,
              mt: 3,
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
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1.5,
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <StatusBadge
                  label={`Time Left: ${formatTime(secondsLeft)}`}
                  variant={secondsLeft < 300 ? 'error' : 'info'}
                />
                {totalMcqs > 0 && (
                  <Typography variant="body2" color="text.secondary">
                    Answered: <b>{answeredCount}</b> / {totalMcqs}
                  </Typography>
                )}
              </Stack>
              <Button
                variant="contained"
                size="large"
                startIcon={<Send fontSize="small" />}
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? 'Submitting...' : 'Submit Assessment'}
              </Button>
            </CardContent>
          </Card>
        </Box>
      )}
    </CandidateLayout>
  );
}

export default CandidateAssessmentPage;
