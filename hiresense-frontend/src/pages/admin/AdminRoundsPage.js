import { newProblem, TestEditor, AnswerReview } from '../../components/admin/CodingAssessment';
import { friendlyError } from '../../utils/friendlyError';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Typography, Button, Card, CardContent, Chip, Stack, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, CircularProgress,
  Link, Divider, FormControlLabel, Checkbox, Grid,
  Select, InputLabel, FormControl, OutlinedInput, Avatar, ListItemAvatar, ListItemText,
} from '@mui/material';
import { Add, MeetingRoom, Email, Videocam, LocationOn, Edit, DeleteOutline, AutoAwesome, Code, PersonAddAlt } from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { DriveNavHeader, ConfirmActionDialog, PageLoader } from '../../components/ui';
import { ToastBridge } from '../../context/ToastContext';
import { getRounds, createRound, updateRound, deleteRound, recordBulkRoundScores, inviteCandidatesToRound } from '../../api/roundApi';
import { getCandidates } from '../../api/candidateApi';
import { getInterviewers } from '../../api/userApi';
import { getAssignmentsForDrive, bulkAssignRoundInterviewers } from '../../api/assignmentApi';
import { saveRoundAssessment, getRoundAssessment, generateRoundAssessment, getRoundSubmissions } from '../../api/candidatePortalApi';

const ROUND_TYPE_COLORS = {
  TECHNICAL: 'primary',
  HR: 'secondary',
  ASSESSMENT: 'info',
  CODING: 'success',
  GD: 'warning',
  AI_INTERVIEW: 'primary',
  CUSTOM: 'default',
};

const ROUND_TYPES = ['TECHNICAL', 'HR', 'ASSESSMENT', 'CODING', 'GD', 'AI_INTERVIEW', 'CUSTOM'];

const DEFAULT_CAPABILITIES = {
  TECHNICAL: { requiresInterviewer: true, requiresQuestionScreen: true, requiresCodingScreen: false, isGroupRound: false, aiConducted: false },
  HR: { requiresInterviewer: true, requiresQuestionScreen: false, requiresCodingScreen: false, isGroupRound: false, aiConducted: false },
  ASSESSMENT: { requiresInterviewer: false, requiresQuestionScreen: true, requiresCodingScreen: false, isGroupRound: false, aiConducted: false },
  CODING: { requiresInterviewer: false, requiresQuestionScreen: false, requiresCodingScreen: true, isGroupRound: false, aiConducted: false },
  GD: { requiresInterviewer: true, requiresQuestionScreen: false, requiresCodingScreen: false, isGroupRound: true, aiConducted: false },
  AI_INTERVIEW: { requiresInterviewer: false, requiresQuestionScreen: false, requiresCodingScreen: false, isGroupRound: false, aiConducted: true },
  CUSTOM: { requiresInterviewer: true, requiresQuestionScreen: false, requiresCodingScreen: false, isGroupRound: false, aiConducted: false },
};

function AdminRoundsPage() {
  const { hiringDriveId } = useParams();
  const navigate = useNavigate();
  const [inviteTarget, setInviteTarget] = useState(null);
  const [loadingTest, setLoadingTest] = useState(false);
  const [testError, setTestError] = useState('');

  const [rounds, setRounds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingScores, setLoadingScores] = useState(false);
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
  const [codingChallenges, setCodingChallenges] = useState([
    { id: 'c1', title: '', prompt: '', defaultLanguage: 'java' },
  ]);
  const [savingTest, setSavingTest] = useState(false);
  const [invitingRoundId, setInvitingRoundId] = useState(null);
  const [editingRoundId, setEditingRoundId] = useState(null);
  const [deleteRoundTarget, setDeleteRoundTarget] = useState(null);

  // AI Question Generator & Submission Viewer state
  const [aiTopics, setAiTopics] = useState('OOP, DSA, OS, DBMS, Networking');
  const [aiDifficulty, setAiDifficulty] = useState('MEDIUM');
  const [aiMcqCount, setAiMcqCount] = useState(5);
  const [aiCodingCount, setAiCodingCount] = useState(2);
  const [aiIncludeCoding, setAiIncludeCoding] = useState(false);
  const [aiCodingLang, setAiCodingLang] = useState('java');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [roundSubmissions, setRoundSubmissions] = useState({});
  const [viewSubmission, setViewSubmission] = useState(null);
  const [newlyCreatedRound, setNewlyCreatedRound] = useState(null);

  // Bulk Assign Interviewers state
  const [assignRound, setAssignRound] = useState(null);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [interviewers, setInterviewers] = useState([]);
  const [selectedInterviewerIds, setSelectedInterviewerIds] = useState([]);
  const [assignScope, setAssignScope] = useState('UNASSIGNED'); // 'UNASSIGNED' | 'SELECTED'
  const [assignMode, setAssignMode] = useState('ROUND_ROBIN'); // 'ROUND_ROBIN' | 'ALL_TO_EACH'
  const [selectedCandidateIds, setSelectedCandidateIds] = useState([]);
  const [alreadyAssignedIds, setAlreadyAssignedIds] = useState(new Set());

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm({
    defaultValues: {
      roundType: 'TECHNICAL',
      deliveryMode: 'ONLINE',
      isElimination: false,
      ...DEFAULT_CAPABILITIES.TECHNICAL,
      meetingLink: '',
      venueAddress: '',
      scheduledAt: '',
      instructions: '',
    },
  });

  const watchedRoundType = watch('roundType');
  const watchedDeliveryMode = watch('deliveryMode');

  const handleRoundTypeChange = (newType) => {
    setValue('roundType', newType);
    const defaults = DEFAULT_CAPABILITIES[newType] || DEFAULT_CAPABILITIES.CUSTOM;
    setValue('requiresInterviewer', defaults.requiresInterviewer);
    setValue('requiresQuestionScreen', defaults.requiresQuestionScreen);
    setValue('requiresCodingScreen', defaults.requiresCodingScreen);
    setValue('isGroupRound', defaults.isGroupRound);
  };

  const fetchRounds = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getRounds(hiringDriveId);
      setRounds(res.data);
    } catch {
      setError('Failed to load rounds.');
    } finally {
      setLoading(false);
    }
  }, [hiringDriveId]);

  useEffect(() => { fetchRounds(); }, [fetchRounds]);

  const openCreateDialog = () => {
    setEditingRoundId(null);
    reset({
      name: '',
      roundType: 'TECHNICAL',
      deliveryMode: 'ONLINE',
      roundOrder: rounds.length + 1,
      cutoffScore: 0,
      isElimination: false,
      ...DEFAULT_CAPABILITIES.TECHNICAL,
      meetingLink: '',
      venueAddress: '',
      scheduledAt: '',
      instructions: '',
      aiQuestionCount: 5,
      aiDifficulty: 'MEDIUM',
      aiTopics: '',
      aiQuestionStyle: '',
      aiUseResumeSkills: true,
    });
    setCreateOpen(true);
  };

  const openEditDialog = (round) => {
    setEditingRoundId(round.id);
    reset({
      name: round.name || '',
      roundType: round.roundType || 'TECHNICAL',
      deliveryMode: round.deliveryMode || 'ONLINE',
      roundOrder: round.roundOrder || 1,
      cutoffScore: round.cutoffScore ?? 0,
      requiresInterviewer: Boolean(round.requiresInterviewer),
      requiresQuestionScreen: Boolean(round.requiresQuestionScreen),
      requiresCodingScreen: Boolean(round.requiresCodingScreen),
      isGroupRound: Boolean(round.isGroupRound ?? round.groupRound),
      isElimination: (round.isElimination ?? round.elimination) !== undefined ? Boolean(round.isElimination ?? round.elimination) : true,
      meetingLink: round.meetingLink || '',
      venueAddress: round.venueAddress || '',
      scheduledAt: round.scheduledAt ? String(round.scheduledAt).slice(0, 16) : '',
      instructions: round.instructions || '',
      aiQuestionCount: round.aiQuestionCount ?? 5,
      aiDifficulty: round.aiDifficulty || 'MEDIUM',
      aiTopics: round.aiTopics || '',
      aiQuestionStyle: round.aiQuestionStyle || '',
      aiUseResumeSkills: round.aiUseResumeSkills !== undefined ? Boolean(round.aiUseResumeSkills) : true,
    });
    setCreateOpen(true);
  };

  const handleDeleteRound = async () => {
    if (!deleteRoundTarget) return;
    setError('');
    setScoreSuccess('');
    setSubmitting(true);
    try {
      await deleteRound(hiringDriveId, deleteRoundTarget.id);
      setScoreSuccess(`Deleted round "${deleteRoundTarget.name}".`);
      setDeleteRoundTarget(null);
      fetchRounds();
    } catch (err) {
      setError(err.response?.data || 'Cannot delete this round.');
      setDeleteRoundTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = async (data) => {
    if (data.deliveryMode === 'OFFLINE' && !data.venueAddress?.trim()) {
      setError('Venue address is required for offline rounds.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...data,
        roundOrder: data.roundOrder ? parseInt(data.roundOrder, 10) : rounds.length + 1,
        cutoffScore: data.cutoffScore ? parseFloat(data.cutoffScore) : 0,
        scheduledAt: data.scheduledAt ? data.scheduledAt : null,
      };
      if (editingRoundId) {
        await updateRound(hiringDriveId, editingRoundId, payload);
        setScoreSuccess(`Updated round "${data.name}".`);
      } else {
        const createdRes = await createRound(hiringDriveId, payload);
        const created = createdRes.data;
        if (['ASSESSMENT', 'CODING'].includes(created.roundType)) {
          setNewlyCreatedRound(null);
          openTestBuilder(created);
        } else {
          setNewlyCreatedRound(created);
        }
        setScoreSuccess(`Created round "${data.name}". Follow the next steps below to finish setup.`);
      }
      setEditingRoundId(null);
      setCreateOpen(false);
      fetchRounds();
    } catch (err) {
      setError(err.response?.data || 'Failed to save round.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInviteCandidates = async (round) => {
    if (['ASSESSMENT', 'CODING'].includes(round.roundType)) {
      setInvitingRoundId(round.id);
      try {
        await getRoundAssessment(hiringDriveId, round.id);
      } catch (err) {
        if (err.response?.status === 404) {
          openTestBuilder(round);
          setTestError('Add questions before inviting candidates.');
        } else {
          setError('Could not verify this assessment. Please try again.');
        }
        return;
      } finally {
        setInvitingRoundId(null);
      }
    }
    setInviteTarget({ round, save: false });
  };

  const sendInvitations = async (round, saved = false) => {
    setInvitingRoundId(round.id);
    setError('');
    setScoreSuccess('');
    try {
      const res = await inviteCandidatesToRound(hiringDriveId, round.id);
      setScoreSuccess((saved ? 'Assessment saved. ' : '') + `Queued ${res.data?.invitedCount ?? 0} invitation email(s) for "${round.name}".`);
    } catch (err) {
      setError((saved ? 'Assessment saved. ' : '') + (err.response?.data?.message || 'Unable to confirm invitations.'));
    } finally {
      setInvitingRoundId(null);
      setInviteTarget(null);
    }
  };

  const openBulkScoreDialog = async (round) => {
    setLoadingScores(true);
    setScoreRound(round);
    setDriveCandidates([]);
    setScoreInputs({});
    setRoundSubmissions({});
    try {
      const [candRes, subRes] = await Promise.all([
        getCandidates(hiringDriveId),
        getRoundSubmissions(hiringDriveId, round.id),
      ]);
      setDriveCandidates(candRes.data);
      const subMap = {};
      for (const s of subRes.data || []) {
        subMap[s.candidateId] = s;
      }
      setRoundSubmissions(subMap);
    } catch {
      setScoreRound(null);
      setError('We could not load scores and answers. Reopen this round to try again.');
    } finally {
      setLoadingScores(false);
    }
  };

  const handleSaveBulkScores = async (review = false) => {
    const entries = Object.entries(scoreInputs)
      .filter(([, val]) => val !== '' && !Number.isNaN(Number(val)))
      .map(([candidateId, val]) => ({ candidateId, score: Number(val) }));
    if (!entries.length || entries.some(({ score }) => score < 0 || score > 100)) {
      setError('Enter one or more scores between 0 and 100.');
      return;
    }
    setSavingScores(true);
    try {
      await recordBulkRoundScores(hiringDriveId, scoreRound.id, entries);
      setScoreSuccess(`Recorded ${entries.length} score(s) for ${scoreRound.name}.`);
      setScoreRound(null);
      if (review) navigate('/admin/hiring-drives/' + hiringDriveId + '/rankings?round=' + scoreRound.id);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save scores. For AI rounds, score only completed interviews.');
    } finally {
      setSavingScores(false);
    }
  };

  const openTestBuilder = async (round) => {
    const isCodingRound = round.roundType === 'CODING';
    const isAssessmentRound = round.roundType === 'ASSESSMENT';
    setTestError('');
    setLoadingTest(true);
    setTestRound(round);
    setAiTopics(round.aiTopics || 'OOP, DSA, OS, DBMS, Networking');
    setAiDifficulty(round.aiDifficulty || 'MEDIUM');
    setTestTitle(`${round.name} ${isCodingRound ? 'Coding Test' : 'Assessment'}`);
    setTestDuration(isCodingRound ? 50 : 30);
    setMcqs(isCodingRound ? [] : [{ id: 'q1', question: '', options: ['', '', '', ''], correctOptionIndex: 0 }]);
    setCodingChallenges(isAssessmentRound ? [] : [{ ...newProblem(), defaultLanguage: aiCodingLang || 'java' }]);
    setAiIncludeCoding(isCodingRound);
    setAiMcqCount(isCodingRound ? 0 : 5);
    setAiCodingCount(isCodingRound ? 2 : 1);
    try {
      const res = await getRoundAssessment(hiringDriveId, round.id);
      if (res.data) {
        setTestTitle(res.data.title || `${round.name} Assessment`);
        setTestDuration(res.data.durationMinutes || 30);
        if (res.data.mcqs?.length > 0) setMcqs(res.data.mcqs);
        if (!isAssessmentRound) {
          if (res.data.codingChallenges?.length > 0) {
            setCodingChallenges(res.data.codingChallenges);
          } else if (res.data.codingChallenge?.prompt) {
            setCodingChallenges([res.data.codingChallenge]);
          }
        }
      }
    } catch (err) {
      if (err.response?.status !== 404) {
        setTestRound(null);
        setError('Unable to load the existing assessment. Please try again.');
      }
    } finally {
      setLoadingTest(false);
    }
  };

  const handleGenerateAiAssessment = async () => {
    if (!testRound) return;
    const isAssessmentRound = testRound.roundType === 'ASSESSMENT';
    const isCodingRound = testRound.roundType === 'CODING';
    const effectiveIncludeCoding = isAssessmentRound ? false : (isCodingRound ? true : aiIncludeCoding);
    const parsedMcq = Number(aiMcqCount);
    const effectiveMcqCount = isCodingRound ? 0 : (Number.isNaN(parsedMcq) ? 5 : parsedMcq);
    const parsedCoding = Number(aiCodingCount);
    const effectiveCodingCount = effectiveIncludeCoding ? (Number.isNaN(parsedCoding) || parsedCoding < 1 ? 2 : parsedCoding) : 0;

    setTestError('');
    setGeneratingAi(true);
    setError('');
    try {
      const res = await generateRoundAssessment(hiringDriveId, testRound.id, {
        topics: aiTopics,
        difficulty: aiDifficulty,
        mcqCount: effectiveMcqCount,
        includeCoding: effectiveIncludeCoding,
        codingCount: effectiveCodingCount,
        codingLanguage: aiCodingLang,
      });
      const data = res.data;
      if (!testTitle.trim() && data.title) setTestTitle(data.title);
      if (data.durationMinutes) setTestDuration(data.durationMinutes);
      setMcqs(isCodingRound ? [] : (data.mcqs || []));
      if (!isAssessmentRound) {
        if (data.codingChallenges?.length > 0) {
          setCodingChallenges(data.codingChallenges);
        } else if (data.codingChallenge?.prompt) {
          setCodingChallenges([data.codingChallenge]);
        }
      } else {
        setCodingChallenges([]);
      }
      const fromBank = data.title?.endsWith('(question bank)');
      const counts = (data.mcqs?.length || 0) + ' multiple-choice and ' + (data.codingChallenges?.length || 0) + ' coding questions.';
      setScoreSuccess((fromBank ? 'Using the local question bank. ' : '') + counts + ' Check topic fit and answer keys before saving.');
    } catch (err) {
      setError(err.response?.data || 'Failed to generate assessment questions.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSaveTest = async (invite = false, confirmed = false) => {
    setTestError('');
    const isAssessmentRound = testRound?.roundType === 'ASSESSMENT';
    try {
      const validMcqs = mcqs.filter((q) => q.question.trim());
      const validCoding = isAssessmentRound
        ? []
        : codingChallenges
            .filter((c) => c.prompt?.trim() || c.title?.trim())
            .map((c, idx) => ({
              ...c,
              id: c.id || `c${idx + 1}`,
              title: c.title?.trim() || `Coding Problem #${idx + 1}`,
              prompt: c.prompt?.trim() || '',
              defaultLanguage: c.defaultLanguage || aiCodingLang || 'java',
            }));
      if (!testTitle.trim() || !Number.isInteger(+testDuration) || +testDuration < 5) {
        setTestError('Enter a title and a duration of at least 5 whole minutes.');
        return;
      }
      if ((!validMcqs.length && !validCoding.length) || (testRound.roundType === 'CODING' && !validCoding.length)) {
        setTestError('Add or generate at least one question before saving.');
        return;
      }
      if (validMcqs.some(q => q.options.length !== 4 || q.options.some(o => !o.trim()) ||
          new Set(q.options.map(o => o.trim())).size !== 4 || ![0, 1, 2, 3].includes(q.correctOptionIndex))) {
        setTestError('Each question needs four different options and one correct answer.');
        return;
      }
      if (validCoding.some(c => !c.prompt)) {
        setTestError('Enter a problem statement for each coding challenge.');
        return;
      }
      if (invite && !confirmed) {
        setInviteTarget({ round: testRound, save: true });
        return;
      }
      setSavingTest(true);
      await saveRoundAssessment(hiringDriveId, testRound.id, {
        title: testTitle,
        durationMinutes: Number(testDuration) || 30,
        mcqs: validMcqs.map((q, i) => ({ ...q, id: validMcqs.findIndex(other => other.id === q.id) === i && q.id ? q.id : `mcq-${i}-${Date.now()}` })),
        codingChallenges: validCoding,
        codingChallenge: validCoding[0] || null,
      });
      setTestRound(null);
      setNewlyCreatedRound(null);
      if (invite) await sendInvitations(testRound, true);
      else setScoreSuccess('Assessment saved for ' + testRound.name + '.');
    } catch (err) {
      setInviteTarget(null);
      setTestError(friendlyError(err, 'Could not save this assessment.'));
    } finally {
      setSavingTest(false);
    }
  };

  const openBulkAssignDialog = async (round) => {
    setAssignRound(round);
    setAssignLoading(true);
    setSelectedInterviewerIds([]);
    setSelectedCandidateIds([]);
    setAssignScope('UNASSIGNED');
    setAssignMode('ROUND_ROBIN');
    try {
      const [ivRes, candRes, assignRes] = await Promise.all([
        getInterviewers(),
        getCandidates(hiringDriveId),
        getAssignmentsForDrive(hiringDriveId),
      ]);
      setInterviewers(ivRes.data || []);
      const eligible = (candRes.data || []).filter(
        (c) => c.status !== 'REJECTED' && c.status !== 'SELECTED'
      );
      setDriveCandidates(eligible);
      const assignedSet = new Set(
        (assignRes.data || [])
          .filter((a) => String(a.interviewRoundId) === String(round.id))
          .map((a) => a.candidateId)
      );
      setAlreadyAssignedIds(assignedSet);
    } catch {
      setError('Failed to load interviewers or candidates for this round.');
    } finally {
      setAssignLoading(false);
    }
  };

  const handleConfirmBulkAssign = async () => {
    if (!assignRound || selectedInterviewerIds.length === 0) return;
    setAssignSubmitting(true);
    setError('');
    try {
      const res = await bulkAssignRoundInterviewers(hiringDriveId, assignRound.id, {
        interviewerIds: selectedInterviewerIds,
        candidateIds: assignScope === 'SELECTED' ? selectedCandidateIds : [],
        mode: assignMode,
      });
      const { assignedCandidates = 0, assignmentsCreated = 0, skippedAlreadyAssigned = 0 } = res.data || {};
      setScoreSuccess(
        `Assigned ${assignedCandidates} candidate(s) (${assignmentsCreated} assignment(s)) for "${assignRound.name}"` +
        (skippedAlreadyAssigned > 0 ? ` · ${skippedAlreadyAssigned} already assigned skipped.` : '.')
      );
      setAssignRound(null);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to assign interviewers.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  return (
    <AdminLayout>
      <DriveNavHeader hiringDriveId={hiringDriveId} activeTab="rounds" />

      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h5">Interview Rounds</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={openCreateDialog}>
          Add Round
        </Button>
      </Box>

      <ToastBridge
        error={error}
        success={scoreSuccess}
        onClearError={() => setError('')}
        onClearSuccess={() => setScoreSuccess('')}
      />

      {newlyCreatedRound && (
        <Alert
          severity="info"
          onClose={() => setNewlyCreatedRound(null)}
          sx={{ mb: 2.5, maxWidth: 820 }}
        >
          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
            Round &ldquo;{newlyCreatedRound.name}&rdquo; ({newlyCreatedRound.roundType}) created — Complete these next steps:
          </Typography>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            {(newlyCreatedRound.roundType === 'ASSESSMENT' || newlyCreatedRound.roundType === 'CODING' || newlyCreatedRound.requiresCodingScreen)
              ? '1. Configure & save test questions so candidates see the Start Test button.  2. Use "Save and invite" to email eligible candidates.'
              : newlyCreatedRound.requiresInterviewer
              ? '1. Assign interviewers to candidates on the Candidates page.  2. Click "Send Invites" to notify candidates of the schedule.'
              : 'Click "Send Invites" to notify eligible candidates of the schedule and instructions.'}
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {(newlyCreatedRound.roundType === 'ASSESSMENT' || newlyCreatedRound.roundType === 'CODING' || newlyCreatedRound.requiresCodingScreen) && (
              <Button
                size="small"
                variant="contained"
                onClick={() => openTestBuilder(newlyCreatedRound)}
              >
                {newlyCreatedRound.roundType === 'CODING' ? '1. Configure Coding Test' : '1. Generate / Add Questions'}
              </Button>
            )}
            <Button
              size="small"
              variant="outlined"
              startIcon={<Email fontSize="small" />}
              disabled={invitingRoundId === newlyCreatedRound.id}
              onClick={() => handleInviteCandidates(newlyCreatedRound)}
            >
              {invitingRoundId === newlyCreatedRound.id ? 'Sending...' : 'Send Invites & Notifications'}
            </Button>
            {newlyCreatedRound.requiresInterviewer && (
              <Button
                size="small"
                variant="contained"
                startIcon={<PersonAddAlt fontSize="small" />}
                onClick={() => openBulkAssignDialog(newlyCreatedRound)}
              >
                Assign Interviewers
              </Button>
            )}
          </Stack>
        </Alert>
      )}

      {loading ? (
        <PageLoader variant="list" message="Loading interview rounds..." />
      ) : rounds.length === 0 ? (
        <Box sx={{ textAlign: 'center', mt: 8 }}>
          <MeetingRoom sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography color="text.secondary">No rounds configured yet.</Typography>
          <Typography variant="body2" color="text.secondary">
            Add a round to set up an assessment or schedule an interview.
          </Typography>
        </Box>
      ) : (
        <Stack spacing={2}>
          {rounds.map((round, index) => (
            <Card key={round.id} variant="outlined">
              <CardContent sx={{ py: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                    <Box
                      sx={{
                        width: 36, height: 36, borderRadius: '50%',
                        bgcolor: 'primary.light', color: 'white',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: 700, fontSize: 14, flexShrink: 0, mt: 0.25,
                      }}
                    >
                      {index + 1}
                    </Box>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography fontWeight={600}>{round.name}</Typography>
                        <Chip
                          label={round.roundType}
                          color={ROUND_TYPE_COLORS[round.roundType] || 'default'}
                          size="small"
                        />
                        <Chip
                          icon={round.deliveryMode === 'OFFLINE' ? <LocationOn fontSize="small" /> : <Videocam fontSize="small" />}
                          label={round.deliveryMode || 'ONLINE'}
                          size="small"
                          variant="outlined"
                          color={round.deliveryMode === 'OFFLINE' ? 'warning' : 'info'}
                        />
                        {(round.isGroupRound ?? round.groupRound) && (
                          <Chip label="Group Round" size="small" variant="outlined" color="secondary" />
                        )}
                        <Chip
                          label={(round.isElimination ?? round.elimination) !== false ? 'Elimination' : 'Normal'}
                          size="small"
                          variant="outlined"
                          color={(round.isElimination ?? round.elimination) !== false ? 'error' : 'default'}
                        />
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                        Order #{round.roundOrder || index + 1} · Cutoff: {round.cutoffScore ?? 0}%
                        {round.scheduledAt ? ` · Scheduled: ${String(round.scheduledAt).replace('T', ' ').slice(0, 16)}` : ''}
                      </Typography>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                        {(round.aiConducted || round.roundType === 'AI_INTERVIEW') && (
                          <Chip icon={<AutoAwesome fontSize="small" />} label={`AI Interviewer (${round.aiQuestionCount || 5} Qs · ${round.aiDifficulty || 'MEDIUM'})`} size="small" color="primary" variant="outlined" />
                        )}
                        {round.requiresInterviewer && <Chip label="Interviewer Required" size="small" variant="outlined" />}
                        {round.requiresQuestionScreen && <Chip label="Question Screen" size="small" variant="outlined" />}
                        {round.requiresCodingScreen && <Chip label="Coding Screen" size="small" variant="outlined" />}
                      </Stack>
                      {round.deliveryMode === 'OFFLINE' && round.venueAddress && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                          Venue: <b>{round.venueAddress}</b>
                        </Typography>
                      )}
                      {round.deliveryMode !== 'OFFLINE' && round.meetingLink && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                          Call Link: <Link href={round.meetingLink} target="_blank" rel="noopener noreferrer">{round.meetingLink}</Link>
                        </Typography>
                      )}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Button size="small" variant="outlined"
                      onClick={() => navigate('/admin/hiring-drives/' + hiringDriveId + '/rankings?round=' + round.id)}>
                      Review results
                    </Button>
                    {round.requiresInterviewer && (
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<PersonAddAlt fontSize="small" />}
                        onClick={() => openBulkAssignDialog(round)}
                      >
                        Assign Interviewers
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Email fontSize="small" />}
                      disabled={invitingRoundId === round.id}
                      onClick={() => handleInviteCandidates(round)}
                    >
                      {invitingRoundId === round.id ? 'Inviting...' : 'Send Invites'}
                    </Button>
                    {(round.roundType === 'ASSESSMENT' || round.roundType === 'CODING' || round.roundType === 'GD' || round.roundType === 'CUSTOM' || round.aiConducted || round.roundType === 'AI_INTERVIEW') && (
                      <Button size="small" variant="outlined" onClick={() => openBulkScoreDialog(round)}>
                        Record Scores
                      </Button>
                    )}
                    {(round.roundType === 'ASSESSMENT' || round.roundType === 'CODING' || round.requiresCodingScreen) && (
                      <Button size="small" variant="contained" onClick={() => openTestBuilder(round)}>
                        {round.roundType === 'CODING' ? 'Configure Coding Test' : round.roundType === 'ASSESSMENT' ? 'Configure MCQ Test' : 'MCQ & Code Test'}
                      </Button>
                    )}
                    <Button size="small" variant="outlined" startIcon={<Edit fontSize="small" />} onClick={() => openEditDialog(round)}>
                      Edit
                    </Button>
                    <Button size="small" variant="outlined" color="error" startIcon={<DeleteOutline fontSize="small" />} onClick={() => setDeleteRoundTarget(round)}>
                      Delete
                    </Button>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {/* Create / Edit Round Dialog */}
      <Dialog open={createOpen} onClose={() => { setCreateOpen(false); setEditingRoundId(null); }} maxWidth="sm" fullWidth>
        <DialogTitle>{editingRoundId ? 'Edit Round' : 'Add Interview / Conduction Round'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Round Name"
              fullWidth
              placeholder="e.g. Coding Round 1, Group Discussion, HR"
              {...register('name', { required: 'Round name is required' })}
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
            />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  label="Round Type"
                  fullWidth
                  value={watchedRoundType}
                  onChange={(e) => handleRoundTypeChange(e.target.value)}
                >
                  {ROUND_TYPES.map((t) => (
                    <MenuItem key={t} value={t}>{t}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  label="Delivery Mode"
                  fullWidth
                  value={watchedDeliveryMode}
                  onChange={(e) => setValue('deliveryMode', e.target.value)}
                >
                  <MenuItem value="ONLINE">ONLINE (Remote / Portal)</MenuItem>
                  <MenuItem value="OFFLINE">OFFLINE (In-Person Venue)</MenuItem>
                </TextField>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField
                  label="Round Order"
                  type="number"
                  fullWidth
                  defaultValue={rounds.length + 1}
                  {...register('roundOrder')}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  label="Passing Score (%)"
                  type="number"
                  fullWidth
                  defaultValue={0}
                  {...register('cutoffScore')}
                />
              </Grid>
            </Grid>

            <Box sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e4e4e7' }}>
              <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                ROUND FORMAT &amp; OPTIONS
              </Typography>
              <Grid container>
                <Grid item xs={12} sm={6}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(watch('requiresInterviewer'))}
                        onChange={(e) => setValue('requiresInterviewer', e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2">Interviewer Conducts This Round</Typography>}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(watch('requiresQuestionScreen'))}
                        onChange={(e) => setValue('requiresQuestionScreen', e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2">Show Interview Questions</Typography>}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(watch('requiresCodingScreen'))}
                        onChange={(e) => setValue('requiresCodingScreen', e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2">Show Coding Editor</Typography>}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(watch('isGroupRound'))}
                        onChange={(e) => setValue('isGroupRound', e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2">Group Round (GD / Panel)</Typography>}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(watch('aiConducted')) || watch('roundType') === 'AI_INTERVIEW'}
                        onChange={(e) => {
                          setValue('aiConducted', e.target.checked);
                          if (e.target.checked) setValue('requiresInterviewer', false);
                        }}
                      />
                    }
                    label={<Typography variant="body2">Autonomous AI Interviewer (AI asks questions, evaluates answers &amp; replies)</Typography>}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={Boolean(watch('isElimination'))}
                        onChange={(e) => setValue('isElimination', e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2">Flag this as an elimination round. Review rejections before confirming.</Typography>}
                  />
                </Grid>
              </Grid>
            </Box>

            {(Boolean(watch('aiConducted')) || watch('roundType') === 'AI_INTERVIEW') && (
              <Box sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #bfdbfe', bgcolor: '#eff6ff' }}>
                <Typography variant="caption" fontWeight={700} color="primary" sx={{ display: 'block', mb: 1 }}>
                  AI INTERVIEWER SETTINGS
                </Typography>
                <Grid container spacing={1.5}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      label="Core Questions"
                      type="number"
                      size="small"
                      fullWidth
                      defaultValue={5}
                      inputProps={{ min: 2, max: 15 }}
                      {...register('aiQuestionCount')}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      select
                      label="Difficulty"
                      size="small"
                      fullWidth
                      value={watch('aiDifficulty') || 'MEDIUM'}
                      onChange={(e) => setValue('aiDifficulty', e.target.value)}
                    >
                      <MenuItem value="EASY">EASY</MenuItem>
                      <MenuItem value="MEDIUM">MEDIUM</MenuItem>
                      <MenuItem value="HARD">HARD</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      label="Focus Topics (Optional, comma-separated)"
                      size="small"
                      fullWidth
                      placeholder="e.g. Java, Spring Boot, SQL, System Design"
                      {...register('aiTopics')}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      label="Question Type & Guidance (Optional)"
                      size="small"
                      fullWidth
                      multiline
                      minRows={2}
                      placeholder="Describe clearly what kind of questions AI should ask — e.g. Ask practical debugging and API design scenarios based on their resume projects, avoid textbook definitions, include SQL query optimization."
                      {...register('aiQuestionStyle')}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={watch('aiUseResumeSkills') ?? true}
                          onChange={(e) => setValue('aiUseResumeSkills', e.target.checked)}
                        />
                      }
                      label="Consider candidate's technical resume skills & projects during interview"
                    />
                  </Grid>
                </Grid>
              </Box>
            )}

            {watchedDeliveryMode === 'OFFLINE' ? (
              <TextField
                label="Venue Address (Required for Offline)"
                fullWidth
                required
                placeholder="e.g. HireFlow Tech Park, 3rd Floor, Room 302, Pune"
                {...register('venueAddress')}
              />
            ) : (
              <TextField
                label={watch('isGroupRound') ? 'Group Call / GD Room Link (Optional)' : 'Meeting / Video Call Link (Optional)'}
                fullWidth
                placeholder="https://meet.google.com/... or https://zoom.us/..."
                {...register('meetingLink')}
              />
            )}

            <TextField
              label="Scheduled Date & Time (Optional)"
              type="datetime-local"
              fullWidth
              InputLabelProps={{ shrink: true }}
              {...register('scheduledAt')}
            />

            <TextField
              label="Candidate Instructions (Optional)"
              fullWidth
              multiline
              rows={2}
              placeholder="e.g. Bring a photo ID / Join 10 minutes before start / Keep camera on"
              {...register('instructions')}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setCreateOpen(false); setEditingRoundId(null); }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(handleCreate)} disabled={submitting}>
            {submitting ? <CircularProgress size={18} /> : editingRoundId ? 'Save Changes' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Score Dialog for ASSESSMENT / GD rounds */}
      <Dialog open={Boolean(scoreRound)} onClose={() => setScoreRound(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Record Scores — {scoreRound?.name} ({scoreRound?.roundType})</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            {loadingScores ? <PageLoader variant="list" message="Loading scores and answers..." /> : driveCandidates.map((c) => {
              const sub = roundSubmissions[c.id];
              return (
              <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" fontWeight={500} noWrap>{c.fullName}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {c.email}
                    {sub && scoreRound?.roundType !== 'CODING' ? ` · MCQ: ${sub.mcqScore ?? 0}%` : ''}
                  </Typography>
                </Box>
                {(sub?.reviewable || sub?.codeSubmission) && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Code fontSize="small" />}
                    onClick={() => setViewSubmission({ candidate: c, sub })}
                  >
                    Answers
                  </Button>
                )}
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
              );
            })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setScoreRound(null)}>Cancel</Button>
          <Button variant="outlined" disabled={savingScores} onClick={() => handleSaveBulkScores()}>Save only</Button>
          <Button variant="contained" disabled={savingScores} onClick={() => handleSaveBulkScores(true)}>
            {savingScores ? 'Saving...' : 'Save and review'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmActionDialog
        open={Boolean(inviteTarget)}
        title={inviteTarget?.save ? 'Save and send invitations?' : 'Send round invitations?'}
        message={'Email candidates currently in ' + inviteTarget?.round.name +
          ' who have an email address and are awaiting a score. Sending again can create duplicate invitations.'}
        confirmLabel={inviteTarget?.save ? 'Save and invite' : 'Send invitations'}
        confirmColor="primary"
        loading={savingTest || Boolean(invitingRoundId)}
        onClose={() => setInviteTarget(null)}
        onConfirm={() => inviteTarget.save ? handleSaveTest(true, true) : sendInvitations(inviteTarget.round)}
      />

      {/* MCQ & Coding Assessment Builder Dialog */}
      <Dialog open={Boolean(testRound)} onClose={() => !savingTest && !generatingAi && !loadingTest && setTestRound(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          {testRound?.roundType === 'CODING'
            ? 'Configure Coding Test'
            : testRound?.roundType === 'ASSESSMENT'
            ? 'Configure MCQ Test'
            : 'Configure MCQ & Coding Test'}{' '}
          — {testRound?.name}
        </DialogTitle>
        <DialogContent>
          {loadingTest && <PageLoader variant="detail" message="Loading assessment..." />}
          <Stack spacing={2} sx={{ mt: 1, display: loadingTest ? 'none' : 'flex' }}>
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

            <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'grey.50', border: '1px solid #e4e4e7' }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <AutoAwesome fontSize="small" color="primary" />
                <Typography variant="subtitle2">Auto-Generate Questions (Optional)</Typography>
              </Stack>
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Topics (comma-separated)"
                    size="small"
                    fullWidth
                    value={aiTopics}
                    onChange={(e) => setAiTopics(e.target.value)}
                    placeholder="OOP, DSA, OS, DBMS, Networking"
                  />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <TextField
                    select
                    label="Difficulty"
                    size="small"
                    fullWidth
                    value={aiDifficulty}
                    onChange={(e) => setAiDifficulty(e.target.value)}
                  >
                    <MenuItem value="EASY">EASY</MenuItem>
                    <MenuItem value="MEDIUM">MEDIUM</MenuItem>
                    <MenuItem value="HARD">HARD</MenuItem>
                  </TextField>
                </Grid>
                {testRound?.roundType !== 'CODING' && (
                  <Grid item xs={6} sm={3}>
                    <TextField
                      label="MCQ Count"
                      type="number"
                      size="small"
                      fullWidth
                      inputProps={{ min: 0, max: 30 }}
                      value={aiMcqCount}
                      onChange={(e) => setAiMcqCount(e.target.value)}
                    />
                  </Grid>
                )}
                {testRound?.roundType !== 'ASSESSMENT' && (
                  <Grid item xs={12} sm={5}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={testRound?.roundType === 'CODING' ? true : aiIncludeCoding}
                          disabled={testRound?.roundType === 'CODING'}
                          onChange={(e) => setAiIncludeCoding(e.target.checked)}
                        />
                      }
                      label={<Typography variant="body2">Include Coding Challenge</Typography>}
                    />
                  </Grid>
                )}
                {testRound?.roundType !== 'ASSESSMENT' && (testRound?.roundType === 'CODING' || aiIncludeCoding) && (
                  <>
                    <Grid item xs={6} sm={3}>
                      <TextField
                        label="Coding Questions"
                        type="number"
                        size="small"
                        fullWidth
                        inputProps={{ min: 1, max: 5 }}
                        value={aiCodingCount}
                        onChange={(e) => setAiCodingCount(e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={6} sm={3}>
                      <TextField
                        select
                        label="Language"
                        size="small"
                        fullWidth
                        value={aiCodingLang}
                        onChange={(e) => setAiCodingLang(e.target.value)}
                      >
                        <MenuItem value="java">Java</MenuItem>
                        <MenuItem value="python">Python</MenuItem>
                        <MenuItem value="javascript">JavaScript</MenuItem>
                        <MenuItem value="cpp">C++</MenuItem>
                      </TextField>
                    </Grid>
                  </>
                )}
                <Grid item xs={12} sm={4} sx={{ display: 'flex', alignItems: 'center' }}>
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<AutoAwesome fontSize="small" />}
                    disabled={generatingAi}
                    onClick={handleGenerateAiAssessment}
                  >
                    {generatingAi ? 'Generating...' : 'Generate Questions'}
                  </Button>
                </Grid>
              </Grid>
            </Box>

            {testRound?.roundType !== 'CODING' && (
              <>
                <Divider />
                <Typography variant="subtitle2">MCQ Questions</Typography>
                {mcqs.map((q, qIdx) => (
                  <Box key={q.id} sx={{ p: 2, border: '1px solid #e4e4e7', borderRadius: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="caption" fontWeight={600} color="text.secondary">
                        MCQ #{qIdx + 1}
                      </Typography>
                      <Button
                        size="small"
                        color="error"
                        onClick={() => setMcqs((prev) => prev.filter((_, idx) => idx !== qIdx))}
                      >
                        Remove
                      </Button>
                    </Box>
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
              </>
            )}

            {testRound?.roundType !== 'ASSESSMENT' && (
              <>
                <Divider />
                <Typography variant="subtitle2">Coding Questions ({codingChallenges.length})</Typography>
                {codingChallenges.map((cc, cIdx) => (
                  <Box key={cc.id || cIdx} sx={{ p: 2, border: '1px solid #e4e4e7', borderRadius: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                      <Typography variant="caption" fontWeight={600} color="text.secondary">
                        Coding Question #{cIdx + 1}
                      </Typography>
                      {codingChallenges.length > 1 && (
                        <Button
                          size="small"
                          color="error"
                          onClick={() => setCodingChallenges((prev) => prev.filter((_, idx) => idx !== cIdx))}
                        >
                          Remove
                        </Button>
                      )}
                    </Box>
                    <Stack spacing={1.5}>
                      <TextField
                        label="Question Title *"
                        size="small"
                        fullWidth
                        placeholder="e.g. First Non-Repeating Character"
                        value={cc.title || ''}
                        onChange={(e) => {
                          const copy = [...codingChallenges];
                          copy[cIdx] = { ...copy[cIdx], title: e.target.value };
                          setCodingChallenges(copy);
                        }}
                      />
                      <TextField
                        label="Problem Statement / Coding Question *"
                        multiline
                        rows={5}
                        fullWidth
                        placeholder="Describe the problem, sample input/output, and constraints..."
                        value={cc.prompt || ''}
                        onChange={(e) => {
                          const copy = [...codingChallenges];
                          copy[cIdx] = { ...copy[cIdx], prompt: e.target.value };
                          setCodingChallenges(copy);
                        }}
                      />
                      <TestEditor value={cc} update={patch => setCodingChallenges(old => old.map((item,i) =>
                        i === cIdx ? { ...item, ...patch } : item))} />
                    </Stack>
                  </Box>
                ))}
                <Button
                  size="small"
                  variant="outlined"
                  disabled={codingChallenges.length >= 5}
                  onClick={() =>
                    setCodingChallenges((prev) => [
                      ...prev,
                      { ...newProblem(), defaultLanguage: aiCodingLang || 'java' },
                    ])
                  }
                >
                  + Add Coding Question
                </Button>
              </>
            )}
          </Stack>
        </DialogContent>
        {testError && <Alert severity="warning" sx={{ mx: 2 }} role="alert">{testError}</Alert>}
        <DialogActions sx={{ px: 2, py: 2, flexWrap: 'wrap', gap: 1 }} disableSpacing>
          <Button disabled={savingTest || generatingAi || loadingTest} onClick={() => setTestRound(null)} sx={{ mr: 'auto' }}>Cancel</Button>
          <Button variant="outlined" disabled={savingTest || generatingAi || loadingTest} onClick={() => handleSaveTest()}>Save only</Button>
          <Button variant="contained" disabled={savingTest || generatingAi || loadingTest} onClick={() => handleSaveTest(true)}>
            Save and invite
          </Button>
        </DialogActions>
      </Dialog>

      {/* Submitted Code Viewer Dialog */}
      <Dialog open={Boolean(viewSubmission)} onClose={() => setViewSubmission(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          Answers from {viewSubmission?.candidate?.fullName}
        </DialogTitle>
        <DialogContent dividers>
          {viewSubmission && <AnswerReview drive={hiringDriveId} round={scoreRound.id} sub={viewSubmission.sub} key={viewSubmission.sub.submissionId}
            onDraftScore={score => { setScoreInputs(prev => ({...prev,[viewSubmission.candidate.id]:score})); setViewSubmission(null); }} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewSubmission(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Assign Interviewers Dialog */}
      <Dialog open={Boolean(assignRound)} onClose={() => setAssignRound(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Interviewers — {assignRound?.name}</DialogTitle>
        <DialogContent>
          {assignLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
          ) : (
            <Stack spacing={2.5} sx={{ mt: 1 }}>
              <Alert severity="info">
                {driveCandidates.filter((c) => !alreadyAssignedIds.has(c.id)).length} unassigned eligible candidate(s)
                {alreadyAssignedIds.size > 0 ? ` · ${alreadyAssignedIds.size} already assigned in this round` : ''}.
              </Alert>

              <FormControl fullWidth size="small">
                <InputLabel>Target Candidates</InputLabel>
                <Select
                  label="Target Candidates"
                  value={assignScope}
                  onChange={(e) => setAssignScope(e.target.value)}
                >
                  <MenuItem value="UNASSIGNED">
                    All unassigned eligible candidates ({driveCandidates.filter((c) => !alreadyAssignedIds.has(c.id)).length})
                  </MenuItem>
                  <MenuItem value="SELECTED">Select specific candidates</MenuItem>
                </Select>
              </FormControl>

              {assignScope === 'SELECTED' && (
                <FormControl fullWidth size="small">
                  <InputLabel>Select Candidates</InputLabel>
                  <Select
                    multiple
                    value={selectedCandidateIds}
                    onChange={(e) => setSelectedCandidateIds(e.target.value)}
                    input={<OutlinedInput label="Select Candidates" />}
                    renderValue={(ids) => `${ids.length} candidate(s) selected`}
                  >
                    {driveCandidates.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        <Checkbox checked={selectedCandidateIds.includes(c.id)} size="small" />
                        <ListItemText
                          primary={c.fullName}
                          secondary={`${c.email}${alreadyAssignedIds.has(c.id) ? ' · Already assigned' : ''}`}
                          primaryTypographyProps={{ variant: 'body2' }}
                          secondaryTypographyProps={{ variant: 'caption' }}
                        />
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}

              <FormControl fullWidth size="small">
                <InputLabel>Select Interviewers *</InputLabel>
                <Select
                  multiple
                  value={selectedInterviewerIds}
                  onChange={(e) => setSelectedInterviewerIds(e.target.value)}
                  input={<OutlinedInput label="Select Interviewers *" />}
                  renderValue={(ids) =>
                    ids
                      .map((id) => interviewers.find((iv) => iv.id === id)?.fullName)
                      .filter(Boolean)
                      .join(', ')
                  }
                >
                  {interviewers.map((iv) => (
                    <MenuItem key={iv.id} value={iv.id}>
                      <Checkbox checked={selectedInterviewerIds.includes(iv.id)} size="small" />
                      <ListItemAvatar>
                        <Avatar sx={{ width: 28, height: 28, fontSize: 12 }}>
                          {iv.fullName?.charAt(0).toUpperCase()}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={iv.fullName}
                        secondary={iv.email}
                        primaryTypographyProps={{ variant: 'body2' }}
                        secondaryTypographyProps={{ variant: 'caption' }}
                      />
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth size="small">
                <InputLabel>Distribution Mode</InputLabel>
                <Select
                  label="Distribution Mode"
                  value={assignMode}
                  onChange={(e) => setAssignMode(e.target.value)}
                >
                  <MenuItem value="ROUND_ROBIN">
                    Distribute Evenly — 1 interviewer per candidate
                  </MenuItem>
                  <MenuItem value="ALL_TO_EACH">
                    Panel Mode — Assign all selected interviewers to every candidate
                  </MenuItem>
                </Select>
              </FormControl>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setAssignRound(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={
              assignLoading ||
              assignSubmitting ||
              selectedInterviewerIds.length === 0 ||
              (assignScope === 'SELECTED' && selectedCandidateIds.length === 0)
            }
            onClick={handleConfirmBulkAssign}
          >
            {assignSubmitting ? 'Assigning...' : 'Assign Interviewers'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmActionDialog
        open={Boolean(deleteRoundTarget)}
        title={`Delete Round "${deleteRoundTarget?.name || ''}"?`}
        message="This will archive (soft-delete) this round and hide it from active rounds. Existing evaluations and historical records remain safely preserved in the database without breaking any references."
        severity="warning"
        confirmLabel="Delete Round"
        confirmColor="error"
        loading={submitting}
        onConfirm={handleDeleteRound}
        onClose={() => !submitting && setDeleteRoundTarget(null)}
      />
    </AdminLayout>
  );
}

export default AdminRoundsPage;
