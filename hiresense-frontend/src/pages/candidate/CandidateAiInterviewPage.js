import { friendlyError } from '../../utils/friendlyError';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress,
  Divider, FormControlLabel, IconButton, LinearProgress, MenuItem, Stack, Switch,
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

const SpeechRec = typeof window !== 'undefined'
  ? (window.SpeechRecognition || window.webkitSpeechRecognition)
  : null;

const FEMALE_VOICE_HINTS = [
  'aria', 'jenny', 'sonia', 'ava', 'emma', 'libby', 'natasha', 'clara', 'neerja',
  'heera', 'zira', 'samantha', 'karen', 'victoria', 'allison', 'moira', 'tessa',
  'serena', 'hazel', 'susan', 'linda', 'google uk english female', 'google us english', 'female',
];

const MALE_VOICE_HINTS = [
  'david', 'mark', 'george', 'ryan', 'guy', 'christopher', 'eric', 'steffan',
  'daniel', 'alex', 'fred', 'ravi', 'prabhat', 'male',
];

function scoreVoiceForSmoothFemale(v) {
  const name = (v?.name || '').toLowerCase();
  const lang = (v?.lang || '').toLowerCase();
  let score = 0;
  if (lang.startsWith('en')) score += 40;
  if (lang === 'en-us' || lang === 'en-gb' || lang === 'en-in') score += 15;
  if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 100;
  if (name.includes('google')) score += 35;
  if (FEMALE_VOICE_HINTS.some((h) => name.includes(h))) score += 80;
  if (MALE_VOICE_HINTS.some((h) => name.includes(h))) score -= 90;
  return score;
}

function pickPreferredFemaleVoice(voices) {
  if (!voices || voices.length === 0) return null;
  const english = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));
  const pool = english.length > 0 ? english : voices;
  return [...pool].sort((a, b) => scoreVoiceForSmoothFemale(b) - scoreVoiceForSmoothFemale(a))[0];
}

function CandidateAiInterviewPage() {
  const { roundId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');

  const recognitionRef = useRef(null);
  const listeningRef = useRef(false);
  const restartTimerRef = useRef(null);
  const bottomRef = useRef(null);
  const lastSpokenTurnIdRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined;
    const syncVoices = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      if (voices.length === 0) return;
      const englishVoices = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));
      const sorted = [...(englishVoices.length > 0 ? englishVoices : voices)]
        .sort((a, b) => scoreVoiceForSmoothFemale(b) - scoreVoiceForSmoothFemale(a));
      setAvailableVoices(sorted);
      setSelectedVoiceURI((prev) => {
        if (prev && sorted.some((v) => v.voiceURI === prev)) return prev;
        const preferred = pickPreferredFemaleVoice(sorted);
        return preferred ? preferred.voiceURI : '';
      });
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, []);

  const speakText = useCallback((text) => {
    if (!voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis || !text) return;
    try {
      window.speechSynthesis.cancel();
      const cleaned = String(text).replace(/\*\*|__|`|#/g, '').replace(/\s+/g, ' ').trim();
      if (!cleaned) return;
      const voices = window.speechSynthesis.getVoices() || availableVoices;
      const chosenVoice =
        voices.find((v) => v.voiceURI === selectedVoiceURI) ||
        pickPreferredFemaleVoice(voices);
      const chunks = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
      const segments = chunks.length > 0 ? chunks : [cleaned];
      segments.forEach((segment) => {
        const utter = new SpeechSynthesisUtterance(segment);
        if (chosenVoice) {
          utter.voice = chosenVoice;
          utter.lang = chosenVoice.lang;
        }
        utter.rate = 0.96;
        utter.pitch = 1.03;
        utter.volume = 1.0;
        window.speechSynthesis.speak(utter);
      });
    } catch {
      // ignore speech synthesis errors
    }
  }, [voiceEnabled, availableVoices, selectedVoiceURI]);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await startOrResumeAiInterview(roundId);
      setSession(res.data);
    } catch (err) {
      setError(friendlyError(err, 'Unable to start AI interview.'));
    } finally {
      setLoading(false);
    }
  }, [roundId]);

  useEffect(() => {
    loadSession();
    return () => {
      listeningRef.current = false;
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
      }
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

  const mergeFinalTranscript = (prev, next) => {
    const cleanPrev = (prev || '').trim();
    const cleanNext = (next || '').trim();
    if (!cleanNext) return prev;
    if (!cleanPrev) return cleanNext;
    if (cleanPrev.toLowerCase().endsWith(cleanNext.toLowerCase())) {
      return cleanPrev;
    }
    return `${cleanPrev} ${cleanNext}`;
  };

  const startRecognitionSession = useCallback(() => {
    if (!SpeechRec || !listeningRef.current) return;
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.continuous = false;
    rec.interimResults = true;
    let committedThisUtterance = false;

    rec.onresult = (event) => {
      const lastResult = event.results[event.results.length - 1];
      const text = (lastResult?.[0]?.transcript || '').trim();
      if (!text) return;

      if (lastResult.isFinal) {
        if (!committedThisUtterance) {
          committedThisUtterance = true;
          setInterimTranscript('');
          setAnswer((prev) => mergeFinalTranscript(prev, text));
        }
      } else {
        setInterimTranscript(text);
      }
    };

    rec.onerror = (e) => {
      if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed' || e?.error === 'audio-capture') {
        listeningRef.current = false;
        setListening(false);
        setInterimTranscript('');
      }
    };

    rec.onend = () => {
      setInterimTranscript('');
      if (listeningRef.current) {
        restartTimerRef.current = setTimeout(() => {
          startRecognitionSession();
        }, 150);
      } else {
        setListening(false);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      listeningRef.current = false;
      setListening(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    setListening(false);
    setInterimTranscript('');
  }, []);

  const toggleMic = () => {
    if (!SpeechRec) return;
    if (listening) {
      stopListening();
      return;
    }
    listeningRef.current = true;
    setListening(true);
    setInterimTranscript('');
    startRecognitionSession();
  };

  const handleSubmitAnswer = async () => {
    if (!session?.id || !answer.trim()) return;
    if (listening) {
      stopListening();
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await submitAiInterviewAnswer(session.id, answer.trim());
      setSession(res.data);
      setAnswer('');
    } catch (err) {
      setError(friendlyError(err, 'Failed to submit answer.'));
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
      setError(friendlyError(err, 'We could not finish your interview. Please try again.'));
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
              Back to applications
            </Button>
            <Typography variant="h5" fontWeight={700}>
              {session?.roundName || 'AI Technical Interview'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {session?.hiringDriveTitle || 'Answer each question in your own words'}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <FormControlLabel
              control={<Switch size="small" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} />}
              label={<Typography variant="caption">AI Voice</Typography>}
            />
            {voiceEnabled && availableVoices.length > 0 && (
              <TextField
                select
                size="small"
                value={selectedVoiceURI}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                sx={{ minWidth: 165, '& .MuiInputBase-input': { py: 0.5, fontSize: '0.75rem' } }}
              >
                {availableVoices.slice(0, 12).map((v) => (
                  <MenuItem key={v.voiceURI} value={v.voiceURI} sx={{ fontSize: '0.78rem' }}>
                    {v.name.replace(/Microsoft |Google |Online \(Natural\) - /g, '')}
                  </MenuItem>
                ))}
              </TextField>
            )}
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

        {error && <Alert severity="error" sx={{ mb: 2 }} action={!session ? <Button onClick={loadSession}>Try again</Button> : undefined} onClose={session ? () => setError('') : undefined}>{error}</Alert>}

        {loading ? (
          <PageLoader variant="detail" message="Opening your interview..." />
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
                    <Chip
                      label={session.overallScore == null ? 'Needs review' : 'Score: ' + session.overallScore + '%'}
                      color={session.overallScore == null ? 'warning' : 'success'}
                      sx={{ fontWeight: 700 }}
                    />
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
                    {listening && (
                      <Typography variant="caption" color="primary" sx={{ display: 'block', px: 0.5 }}>
                        {interimTranscript ? `Hearing: "${interimTranscript}"` : 'Microphone active — listening...'}
                      </Typography>
                    )}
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
