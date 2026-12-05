import React, { useEffect, useState } from 'react';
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
} from '@mui/material';
import { Timer, Send, CheckCircleOutline, ArrowBack } from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import CandidateLayout from '../../components/CandidateLayout';
import { PageHeader, StatusBadge } from '../../components/ui';
import { getAssessmentForCandidate, submitAssessment } from '../../api/candidatePortalApi';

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
  const [secondsLeft, setSecondsLeft] = useState(1800);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await getAssessmentForCandidate(roundId);
        setAssessment(res.data);
        setSecondsLeft((res.data.durationMinutes || 30) * 60);
        if (res.data.codingChallenge?.defaultLanguage) {
          setLanguage(res.data.codingChallenge.defaultLanguage);
        }
        if (res.data.codingChallenge?.starterCode) {
          setCode(res.data.codingChallenge.starterCode);
        }
      } catch (err) {
        setError(err.response?.data || 'Failed to load assessment.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [roundId]);

  useEffect(() => {
    if (!assessment || assessment.alreadySubmitted || result) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [assessment, result]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    const found = LANGUAGES.find((l) => l.value === newLang);
    if (found && (!code || LANGUAGES.some((l) => l.starter === code))) {
      setCode(found.starter);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await submitAssessment(roundId, {
        mcqAnswers,
        codeSubmission: code,
        codingLanguage: language,
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CandidateLayout>
      <PageHeader
        title={assessment?.title || 'Technical Assessment'}
        subtitle={assessment ? `${assessment.roundName} · Answer MCQs and complete the coding challenge` : ''}
        backAction={
          <Button size="small" startIcon={<ArrowBack />} onClick={() => navigate('/candidate/dashboard')}>
            Back to Portal
          </Button>
        }
        actions={
          assessment && !assessment.alreadySubmitted && !result && (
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
            <Typography variant="body1" sx={{ mb: 2 }}>
              MCQ Score: <b>{result.mcqScore}%</b> ({result.correctCount} / {result.totalMcqs} correct)
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Your code solution and MCQ score have been recorded for this round.
            </Typography>
            <Button variant="contained" onClick={() => navigate('/candidate/dashboard')}>
              Return to Portal
            </Button>
          </CardContent>
        </Card>
      ) : assessment?.alreadySubmitted ? (
        <Alert severity="info">
          You have already submitted this assessment. Check your Candidate Portal for results.
        </Alert>
      ) : assessment && (
        <Grid container spacing={3}>
          {/* Left: MCQ Section */}
          <Grid item xs={12} lg={6}>
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    Multiple Choice Questions ({assessment.mcqs?.length || 0})
                  </Typography>
                  <Timer fontSize="small" color="action" />
                </Box>

                {(!assessment.mcqs || assessment.mcqs.length === 0) ? (
                  <Typography variant="body2" color="text.secondary">
                    No MCQs configured for this round. Complete the coding challenge on the right.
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

          {/* Right: Built-in Code Writer */}
          <Grid item xs={12} lg={6}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 2 }}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    {assessment.codingChallenge?.title || 'Coding Workspace'}
                  </Typography>
                  <TextField
                    select
                    size="small"
                    label="Language"
                    value={language}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    sx={{ width: 170 }}
                  >
                    {LANGUAGES.map((l) => (
                      <MenuItem key={l.value} value={l.value}>{l.label}</MenuItem>
                    ))}
                  </TextField>
                </Box>

                {assessment.codingChallenge?.prompt && (
                  <Alert severity="info" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
                    {assessment.codingChallenge.prompt}
                  </Alert>
                )}

                <Box
                  component="textarea"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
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
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}
    </CandidateLayout>
  );
}

export default CandidateAssessmentPage;
