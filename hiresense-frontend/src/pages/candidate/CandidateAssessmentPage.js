import { friendlyError } from '../../utils/friendlyError';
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
  Alert,
  Stack,
} from '@mui/material';
import { Timer, Send, CheckCircleOutline, ArrowBack } from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import CandidateLayout from '../../components/CandidateLayout';
import { PageHeader, StatusBadge, PageLoader } from '../../components/ui';
import { getAssessmentForCandidate, submitAssessment } from '../../api/candidatePortalApi';

import CodingWorkspace, { selectedAnswers } from './CodingWorkspace';

function CandidateAssessmentPage() {
  const { roundId } = useParams();
  const navigate = useNavigate();

  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mcqAnswers, setMcqAnswers] = useState({});
  const [drafts, setDrafts] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(1800);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const deadline = useRef(0);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await getAssessmentForCandidate(roundId);
        setAssessment(res.data);
        const initialSeconds = res.data.remainingSeconds != null
          ? res.data.remainingSeconds
          : (res.data.durationMinutes || 30) * 60;
        deadline.current = Date.now() + initialSeconds * 1000;
        autoSubmittedRef.current = false;
        setSecondsLeft(initialSeconds);
        setDrafts({});
      } catch (err) {
        setError(friendlyError(err, 'We could not open this test. Try again or return to Applications.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [roundId, loadAttempt]);

  const handleSubmit = useCallback(async () => {
    if (submitting || result) return;
    setSubmitting(true);
    setError('');
    try {
      const problems = assessment.codingChallenges?.length ? assessment.codingChallenges :
        assessment.codingChallenge ? [assessment.codingChallenge] : [];
      const res = await submitAssessment(roundId, {
        mcqAnswers,
        ...(problems.length ? selectedAnswers(problems, drafts) : {}),
      });
      setResult(res.data);
    } catch (err) {
      setError(friendlyError(err, 'We could not confirm your submission. Keep this page open and try again.'));
    } finally {
      setSubmitting(false);
    }
  }, [assessment, drafts, mcqAnswers, result, roundId, submitting]);

  useEffect(() => {
    if (!assessment || assessment.alreadySubmitted || result || assessment.windowStatus !== 'OPEN') return;
    // Keep time against the server's remaining duration, even while editing or in a background tab.
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (!remaining) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [assessment, result]);

  useEffect(() => {
    if (secondsLeft !== 0 || assessment?.windowStatus !== 'OPEN' || assessment.alreadySubmitted ||
        result || submitting || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    handleSubmit();
  }, [secondsLeft, assessment, result, submitting, handleSubmit]);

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
  const isOpenWindow = assessment?.windowStatus === 'OPEN';
  const answeredCount = Object.keys(mcqAnswers).length;
  const totalMcqs = assessment?.mcqs?.length || 0;

  return (
    <CandidateLayout>
      <PageHeader
        title={assessment?.title || 'Assessment'}
        subtitle={
          assessment
            ? `${assessment.roundName} · ${showCoding ? 'Complete the coding questions' : 'Choose an answer for each question'}`
            : ''
        }
        backAction={
          <Button size="small" startIcon={<ArrowBack />} onClick={() => navigate('/candidate/dashboard')}>
            Back to applications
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

      {error && <Alert severity="error" sx={{ mb: 2 }} action={!assessment ?
        <Button onClick={() => setLoadAttempt(n => n + 1)}>Try again</Button> : undefined}>{error}</Alert>}

      {loading ? (
        <PageLoader variant="detail" message="Loading assessment questions..." />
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
              Back to applications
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
                      No questions are available yet. Contact the hiring team for help.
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
                <CodingWorkspace roundId={roundId} problems={codingList} drafts={drafts} setDrafts={setDrafts} />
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
