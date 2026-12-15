import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress,
  Divider, FormControlLabel, IconButton, LinearProgress, Stack, Switch,
  TextField, Tooltip, Typography,
} from '@mui/material';
import {
  ArrowBack, AutoAwesome, CheckCircle, Mic, MicOff, Send, Stop,
} from '@mui/icons-material';
import { useNavigate, useParams } from 'react-router-dom';
import CandidateLayout from '../../components/CandidateLayout';
import { PageLoader } from '../../components/ui';
import {
  startOrResumeAiInterview,
  submitAiInterviewAnswer,
  finishAiInterviewEarly,
} from '../../api/aiInterviewApi';

function CandidateAiInterviewPage() {
  const { roundId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);

  const recognitionRef = useRef(null);
  const baseAnswerRef = useRef('');
  const bottomRef = useRef(null);
  const lastSpokenTurnIdRef = useRef(null);

  const SpeechRec = typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : null;

  const speakText = useCallback((text) => {
    if (!voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis errors
    }
  }, [voiceEnabled]);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await startOrResumeAiInterview(roundId);
      setSession(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Unable to start AI interview.');
    } finally {
      setLoading(false);
    }
  }, [roundId]);

  useEffect(() => {
    loadSession();
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [loadSession]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (!session?.turns?.length) return;
    const pendingTurn = session.turns.find((t) => !t.candidateAnswer);
    const prevTurn = [...session.turns].reverse().find((t) => t.aiReply);
    const speakTargetId = pendingTurn?.id || (session.status === 'COMPLETED' ? 'done' : null);
    if (speakTargetId && lastSpokenTurnIdRef.current !== speakTargetId) {
      lastSpokenTurnIdRef.current = speakTargetId;
      const toSpeak = [
        prevTurn?.aiReply,
        pendingTurn ? (pendingTurn.followup ? `Follow-up question: ${pendingTurn.questionText}` : pendingTurn.questionText) : 'Thank you for completing your AI interview!',
      ].filter(Boolean).join(' ');
      speakText(toSpeak);
    }
  }, [session, speakText]);

  const toggleMic = () => {
    if (!SpeechRec) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    baseAnswerRef.current = answer.trim();
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (event) => {
      const finalSegments = [];
      let interimSegment = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = (res[0]?.transcript || '').trim();
        if (!text) continue;
        if (res.isFinal) {
          const prev = finalSegments[finalSegments.length - 1];
          if (!prev) {
            finalSegments.push(text);
          } else if (text.toLowerCase() === prev.toLowerCase()) {
            // Skip exact duplicate final segment emitted by some browsers
          } else if (text.toLowerCase().startsWith(prev.toLowerCase())) {
            // Replace cumulative final segment if browser emitted an expanded version
            finalSegments[finalSegments.length - 1] = text;
          } else {
            finalSegments.push(text);
          }
        } else {
          interimSegment = text;
        }
      }
      const combined = [baseAnswerRef.current, ...finalSegments, interimSegment]
        .filter(Boolean)
        .join(' ');
      setAnswer(combined);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleSubmitAnswer = async () => {
    if (!session?.id || !answer.trim()) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await submitAiInterviewAnswer(session.id, answer.trim());
      setSession(res.data);
      setAnswer('');
      baseAnswerRef.current = '';
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to submit answer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinishEarly = async () => {
    if (!session?.id) return;
    setSubmitting(true);
    try {
      const res = await finishAiInterviewEarly(session.id);
      setSession(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not finish interview.');
    } finally {
      setSubmitting(false);
    }
  };

  const isCompleted = session?.status === 'COMPLETED';
  const progressPct = session
    ? isCompleted
      ? 100
      : Math.min(95, Math.round(((session.currentQuestionIndex - 1) / Math.max(1, session.totalQuestions)) * 100))
    : 0;

  return (
    <CandidateLayout>
      <Box sx={{ maxWidth: 880, mx: 'auto' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
          <Box>
            <Button size="small" startIcon={<ArrowBack />} onClick={() => navigate('/candidate/dashboard')} sx={{ mb: 0.5 }}>
              Back to Portal
            </Button>
            <Typography variant="h5" fontWeight={700}>
              {session?.roundName || 'AI Technical Interview'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {session?.hiringDriveTitle || 'Autonomous Conversational Interview'}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <FormControlLabel
              control={<Switch size="small" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} />}
              label={<Typography variant="caption">AI Voice</Typography>}
            />
            {session && !isCompleted && (
              <Chip
                label={`Question ${session.currentQuestionIndex} of ${session.totalQuestions}`}
                color="primary"
                variant="outlined"
                size="small"
              />
            )}
            {isCompleted && (
              <Chip icon={<CheckCircle />} label="Completed" color="success" size="small" />
            )}
          </Box>
        </Box>

        {session && (
          <LinearProgress variant="determinate" value={progressPct} sx={{ height: 6, borderRadius: 3, mb: 2.5 }} />
        )}

        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

        {loading ? (
          <PageLoader variant="detail" message="Starting AI interview session..." />
        ) : session ? (
          <Stack spacing={2}>
            {/* Conversation Timeline */}
            <Card variant="outlined">
              <CardContent sx={{ p: 2.5 }}>
                <Stack spacing={2.5}>
                  {(session.turns || []).map((t) => (
                    <Stack key={t.id} spacing={1.5}>
                      {/* AI Question Bubble */}
                      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                          <AutoAwesome sx={{ fontSize: 18 }} />
                        </Avatar>
                        <Box sx={{ flex: 1, p: 1.75, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                            <Typography variant="caption" fontWeight={700} color="primary">
                              AI Interviewer
                            </Typography>
                            {t.skill && <Chip label={t.skill} size="small" variant="outlined" />}
                            {t.followup && <Chip label="Follow-up" size="small" color="info" />}
                          </Box>
                          <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                            {t.questionText}
                          </Typography>
                        </Box>
                      </Box>

                      {/* Candidate Answer Bubble */}
                      {t.candidateAnswer && (
                        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <Box sx={{ maxWidth: '82%', p: 1.75, borderRadius: 2, bgcolor: '#18181b', color: '#ffffff' }}>
                            <Typography variant="caption" sx={{ opacity: 0.75, display: 'block', mb: 0.25 }}>
                              Your Answer
                            </Typography>
                            <Typography variant="body2" sx={{ whiteSpace: 'pre-line', lineHeight: 1.55 }}>
                              {t.candidateAnswer}
                            </Typography>
                          </Box>
                        </Box>
                      )}

                      {/* AI Reply Bubble */}
                      {t.aiReply && (
                        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', pl: 3 }}>
                          <Box sx={{ flex: 1, p: 1.5, borderRadius: 2, bgcolor: '#eff6ff', border: '1px solid #bfdbfe' }}>
                            <Typography variant="caption" fontWeight={700} color="info.main" sx={{ display: 'block', mb: 0.25 }}>
                              AI Feedback &amp; Transition
                            </Typography>
                            <Typography variant="body2">{t.aiReply}</Typography>
                          </Box>
                        </Box>
                      )}
                    </Stack>
                  ))}
                  <div ref={bottomRef} />
                </Stack>
              </CardContent>
            </Card>

            {/* Answer Input or Completion Summary */}
            {isCompleted ? (
              <Card variant="outlined" sx={{ borderColor: 'success.light', bgcolor: '#f0fdf4' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                    <Typography variant="h6" fontWeight={700} color="success.dark">
                      Interview Completed!
                    </Typography>
                    <Chip label={`Score: ${session.overallScore ?? 0}%`} color="success" sx={{ fontWeight: 700 }} />
                  </Box>
                  <Divider sx={{ mb: 1.5 }} />
                  <Typography variant="body2" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
                    {session.aiSummary}
                  </Typography>
                  <Button variant="contained" onClick={() => navigate('/candidate/dashboard')}>
                    Return to Candidate Portal
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card variant="outlined">
                <CardContent sx={{ p: 2 }}>
                  <Stack spacing={1.5}>
                    <TextField
                      fullWidth
                      multiline
                      minRows={3}
                      placeholder={listening ? 'Listening... speak your answer clearly.' : 'Type your answer here or click the microphone to speak...'}
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      disabled={submitting}
                    />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                        {SpeechRec && (
                          <Tooltip title={listening ? 'Stop Microphone' : 'Speak Answer (Voice-to-Text)'}>
                            <IconButton color={listening ? 'error' : 'primary'} onClick={toggleMic} disabled={submitting}>
                              {listening ? <MicOff /> : <Mic />}
                            </IconButton>
                          </Tooltip>
                        )}
                        <Button
                          size="small"
                          color="error"
                          startIcon={<Stop fontSize="small" />}
                          disabled={submitting}
                          onClick={handleFinishEarly}
                        >
                          End Interview
                        </Button>
                      </Box>
                      <Button
                        variant="contained"
                        endIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <Send />}
                        disabled={submitting || !answer.trim()}
                        onClick={handleSubmitAnswer}
                      >
                        {submitting ? 'AI Evaluating...' : 'Submit Answer'}
                      </Button>
                    </Box>
                  </Stack>
                </CardContent>
              </Card>
            )}
          </Stack>
        ) : null}
      </Box>
    </CandidateLayout>
  );
}

export default CandidateAiInterviewPage;
