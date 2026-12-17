import React, { useEffect, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Alert,
  Stack,
  Chip,
  Divider,
  Tabs,
  Tab,
} from '@mui/material';
import { CheckCircleOutline, VerifiedUser, ArrowBack, UploadFile, Visibility, DeleteOutline } from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  getPublicDrive,
  checkPublicEmailApplied,
  sendApplicantOtp,
  verifyApplicantOtp,
  uploadPublicResume,
  deletePublicResume,
  submitPublicApplication,
} from '../../api/publicApi';
import { getMyCandidateProfile, applyAuthenticated } from '../../api/candidatePortalApi';
import { EducationExperienceSection, ResumePreviewDialog, PageLoader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { REGEX, VALIDATION_RULES } from '../../utils/validation';
import { tokens } from '../../theme/theme';

function PublicApplyPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();
  const isCandidateLoggedIn = isAuthenticated && role === 'CANDIDATE';

  const [drive, setDrive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Email OTP Verification state (skipped automatically if logged in as CANDIDATE)
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);

  // Step 2: Applicant type (FRESHER | EXPERIENCED) + multiple educations/experiences + custom responses
  const [experienceType, setExperienceType] = useState('FRESHER');
  const [educations, setEducations] = useState([{ collegeName: '', degree: '', branch: '', graduationYear: '' }]);
  const [experiences, setExperiences] = useState([]);
  const [customResponses, setCustomResponses] = useState({});

  // Resume upload state
  const [resumeMode, setResumeMode] = useState('upload');
  const [uploadedResumeUrl, setUploadedResumeUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadingResume, setUploadingResume] = useState(false);
  const [deletingResume, setDeletingResume] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [isFreshUpload, setIsFreshUpload] = useState(false);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await getPublicDrive(slug);
        setDrive(res.data);

        if (isCandidateLoggedIn) {
          try {
            const profRes = await getMyCandidateProfile();
            const p = profRes.data;
            setEmail(p.email || '');
            setExperienceType(p.experienceType || 'FRESHER');
            if (p.resumeUrl) {
              setUploadedResumeUrl(p.resumeUrl);
              setUploadedFileName(p.resumeFileName || 'Saved Profile Resume');
            }
            if (p.educations?.length > 0) {
              setEducations(p.educations);
            } else if (p.collegeName || p.degree) {
              setEducations([{ collegeName: p.collegeName, degree: p.degree, branch: p.branch, graduationYear: p.graduationYear || '' }]);
            }
            if (p.experiences?.length > 0) {
              setExperiences(p.experiences);
            } else if (p.currentCompany || p.currentRole) {
              setExperiences([{ company: p.currentCompany, jobRole: p.currentRole, years: p.experienceYears || '', description: '' }]);
            }
            reset({
              fullName: p.fullName || '',
              phone: p.phone || '',
            });
            if (p.email) {
              try {
                const checkRes = await checkPublicEmailApplied(slug, p.email);
                if (checkRes.data?.alreadyApplied) {
                  setAlreadyApplied(true);
                }
              } catch {
                // Ignore check failure; backend apply still enforces uniqueness
              }
            }
            setOtpMessage('Signed in! Your saved profile & resume have been pre-filled (no OTP needed).');
          } catch {
            // Fallback to manual entry if profile fetch fails
          }
        }
      } catch (err) {
        setLoadError(
          err.response?.data || 'This hiring drive is not available or is no longer accepting applications.'
        );
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [slug, isCandidateLoggedIn, reset]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (isCandidateLoggedIn || verificationToken) return;
    const trimmed = email.trim();
    if (!REGEX.EMAIL.test(trimmed)) {
      setAlreadyApplied(false);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setCheckingEmail(true);
      try {
        const res = await checkPublicEmailApplied(slug, trimmed);
        if (active) {
          const applied = Boolean(res.data?.alreadyApplied);
          setAlreadyApplied(applied);
          if (applied) {
            setSubmitError('You have already applied for this job posting with this email.');
          }
        }
      } catch {
        // Ignore transient network errors during live check
      } finally {
        if (active) setCheckingEmail(false);
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [email, slug, isCandidateLoggedIn, verificationToken]);

  const formUnlocked = !alreadyApplied && (isCandidateLoggedIn || Boolean(verificationToken));

  const handleSendOtp = async () => {
    if (!REGEX.EMAIL.test(email.trim())) {
      setSubmitError('Please enter a valid email address.');
      return;
    }
    setSendingOtp(true);
    setSubmitError('');
    setOtpMessage('');
    try {
      const checkRes = await checkPublicEmailApplied(slug, email.trim());
      if (checkRes.data?.alreadyApplied) {
        setAlreadyApplied(true);
        setSubmitError('You have already applied for this job posting with this email.');
        return;
      }
      const res = await sendApplicantOtp(email.trim(), slug);
      setOtpSent(true);
      setOtpMessage(res.data?.message || '6-digit OTP sent to your email.');
      if (res.data?.resendAfterSeconds) {
        setOtpCooldown(Number(res.data.resendAfterSeconds));
      }
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 409) {
        setAlreadyApplied(true);
      }
      if (data?.resendAfterSeconds) {
        setOtpCooldown(Number(data.resendAfterSeconds));
      }
      setSubmitError(data?.message || data || 'Failed to send verification OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!REGEX.OTP.test(otpCode.trim())) {
      setSubmitError('OTP must be exactly 6 digits.');
      return;
    }
    setVerifyingOtp(true);
    setSubmitError('');
    try {
      const res = await verifyApplicantOtp(email.trim(), otpCode.trim());
      setVerificationToken(res.data.verificationToken);
      setOtpMessage('Email verified! Complete your application below.');
    } catch (err) {
      setSubmitError(err.response?.data || 'Invalid or expired OTP.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleResumeFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setSubmitError('');
    try {
      const res = await uploadPublicResume(file);
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(URL.createObjectURL(file));
      setUploadedResumeUrl(res.data.resumeUrl);
      setUploadedFileName(res.data.fileName || file.name);
      setIsFreshUpload(true);
    } catch (err) {
      setSubmitError(err.response?.data || 'Failed to upload resume. Only PDF or DOCX up to 5MB is allowed.');
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  };

  const handleDeleteUploadedResume = async () => {
    setDeletingResume(true);
    setSubmitError('');
    try {
      if (isFreshUpload && (uploadedResumeUrl.startsWith('local://resumes/') || uploadedResumeUrl.startsWith('s3://resumes/'))) {
        const filename = uploadedResumeUrl.replace(/^(local|s3):\/\/resumes\//, '');
        await deletePublicResume(filename).catch(() => {});
      }
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl('');
      }
      setUploadedResumeUrl('');
      setUploadedFileName('');
      setIsFreshUpload(false);
    } finally {
      setDeletingResume(false);
    }
  };

  const onSubmit = async (data) => {
    if (!formUnlocked) {
      setSubmitError('Please verify your email with the 6-digit OTP first.');
      return;
    }

    const finalResumeUrl = resumeMode === 'upload' ? uploadedResumeUrl : data.resumeUrl;
    if (!finalResumeUrl || !finalResumeUrl.trim()) {
      setSubmitError(resumeMode === 'upload' ? 'Please upload your PDF or DOCX resume.' : 'Please enter your Resume URL.');
      return;
    }
    if (resumeMode === 'url' && !REGEX.URL.test(finalResumeUrl.trim())) {
      setSubmitError('Resume URL must start with http:// or https://');
      return;
    }

    for (const field of drive?.customFields || []) {
      const val = (customResponses[field.label] || '').trim();
      if (field.required && !val) {
        setSubmitError(`"${field.label}" is required.`);
        return;
      }
      if (val && field.type === 'URL' && !REGEX.URL.test(val)) {
        setSubmitError(`"${field.label}" must be a valid URL starting with http:// or https://`);
        return;
      }
    }

    const cleanEdus = educations
      .filter((ed) => ed.collegeName?.trim() || ed.degree?.trim())
      .map((ed) => ({
        ...ed,
        graduationYear: ed.graduationYear ? parseInt(ed.graduationYear, 10) : null,
      }));
    const cleanExps = experiences
      .filter((ex) => ex.company?.trim() || ex.jobRole?.trim())
      .map((ex) => ({
        ...ex,
        years: ex.years ? parseFloat(ex.years) : 0,
      }));

    if (experienceType === 'FRESHER' && cleanEdus.length === 0) {
      setSubmitError('Please add at least one Education entry.');
      return;
    }
    if (experienceType === 'EXPERIENCED' && cleanExps.length === 0) {
      setSubmitError('Please add at least one Work Experience entry.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const payload = {
        ...data,
        experienceType,
        educations: cleanEdus,
        experiences: cleanExps,
        collegeName: cleanEdus[0]?.collegeName || null,
        degree: cleanEdus[0]?.degree || null,
        branch: cleanEdus[0]?.branch || null,
        graduationYear: cleanEdus[0]?.graduationYear || null,
        currentCompany: cleanExps[0]?.company || null,
        currentRole: cleanExps[0]?.jobRole || null,
        experienceYears: cleanExps.reduce((sum, x) => sum + (x.years || 0), 0),
        resumeUrl: finalResumeUrl.trim(),
        email: email.trim(),
        verificationToken: verificationToken || null,
        customResponses,
      };
      if (isCandidateLoggedIn) {
        await applyAuthenticated(slug, payload);
      } else {
        await submitPublicApplication(slug, payload);
      }
      setSubmitted(true);
    } catch (err) {
      const errMsg = err.response?.data?.message || err.response?.data || 'Failed to submit application. Please check your details.';
      setSubmitError(typeof errMsg === 'string' ? errMsg : 'Failed to submit application. Please check your details.');
      if (typeof errMsg === 'string' && /verif|expired|otp/i.test(errMsg)) {
        setVerificationToken('');
        setOtpSent(false);
        setOtpCode('');
        setOtpMessage('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: tokens.bg, py: 5, px: 2 }}>
        <Box sx={{ maxWidth: 680, mx: 'auto' }}>
          <PageLoader variant="detail" message="Loading hiring drive details..." />
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: tokens.bg, py: 5, px: 2 }}>
      <Box sx={{ maxWidth: 680, mx: 'auto' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Button
            size="small"
            startIcon={<ArrowBack />}
            onClick={() => navigate(isCandidateLoggedIn ? '/candidate/dashboard' : '/')}
          >
            {isCandidateLoggedIn ? 'Back to Candidate Portal' : 'All Hiring Posts'}
          </Button>
          <Typography variant="subtitle1" fontWeight={700}>HireFlow</Typography>
        </Box>

        {loadError ? (
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
              <Chip label="Applications Closed" color="warning" size="small" sx={{ mb: 1.5, fontWeight: 600 }} />
              <Typography variant="h6" fontWeight={700} gutterBottom>
                This Hiring Drive Is No Longer Accepting Applications
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                {loadError}
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate(isCandidateLoggedIn ? '/candidate/dashboard' : '/')}
              >
                {isCandidateLoggedIn ? 'Return to Candidate Portal' : 'Browse Open Positions'}
              </Button>
            </CardContent>
          </Card>
        ) : isCandidateLoggedIn && alreadyApplied ? (
          <Card>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <CheckCircleOutline sx={{ fontSize: 48, color: 'success.main', mb: 1.5 }} />
              <Typography variant="h6" gutterBottom>
                Already Applied
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                You have already submitted an application for <b>{drive.postTitle || drive.title}</b> at <b>{drive.companyName}</b> with <b>{email}</b>. Re-applying for the same job posting is not allowed.
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate('/candidate/dashboard')}
              >
                Go to Candidate Portal
              </Button>
            </CardContent>
          </Card>
        ) : submitted ? (
          <Card>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <CheckCircleOutline sx={{ fontSize: 48, color: 'success.main', mb: 1.5 }} />
              <Typography variant="h6" gutterBottom>
                Application Submitted
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Thank you for applying for <b>{drive.postTitle || drive.title}</b> at <b>{drive.companyName}</b>.
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate(isCandidateLoggedIn ? '/candidate/dashboard' : '/register?tab=candidate')}
              >
                {isCandidateLoggedIn ? 'Go to Candidate Portal' : 'Open Candidate Portal'}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                <Typography variant="overline" color="text.secondary">
                  {drive.companyName}
                </Typography>
                {drive.employmentType && <Chip label={drive.employmentType} size="small" variant="outlined" />}
              </Box>
              <Typography variant="h5" fontWeight={700} gutterBottom>
                {drive.postTitle || drive.title}
              </Typography>
              {(drive.location || drive.experienceRange || drive.salaryRange) && (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                  {drive.location && <Chip label={`Location: ${drive.location}`} size="small" variant="outlined" />}
                  {drive.experienceRange && <Chip label={`Experience: ${drive.experienceRange}`} size="small" variant="outlined" />}
                  {drive.salaryRange && <Chip label={`Salary: ${drive.salaryRange}`} size="small" color="success" variant="outlined" />}
                </Stack>
              )}
              {(drive.postSummary || drive.jobDescription || drive.description) && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
                  {drive.postSummary || drive.jobDescription || drive.description}
                </Typography>
              )}
              {drive.jobDescription && drive.postSummary && drive.jobDescription !== drive.postSummary && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>Role Overview</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
                    {drive.jobDescription}
                  </Typography>
                </Box>
              )}
              {drive.keyResponsibilities && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>Key Responsibilities</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
                    {drive.keyResponsibilities}
                  </Typography>
                </Box>
              )}
              {drive.qualifications && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>Qualifications &amp; Eligibility</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
                    {drive.qualifications}
                  </Typography>
                </Box>
              )}
              {drive.requiredSkills && (
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 2 }}>
                  {drive.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean).map((skill) => (
                    <Chip key={skill} label={skill} size="small" variant="outlined" />
                  ))}
                </Box>
              )}
              {drive.otherDetails && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>Other Details &amp; Benefits</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
                    {drive.otherDetails}
                  </Typography>
                </Box>
              )}

              <Divider sx={{ my: 2.5 }} />

              {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
              {otpMessage && <Alert severity="success" sx={{ mb: 2 }}>{otpMessage}</Alert>}

              {/* Step 1: Email + 6-digit OTP Verification (only for guests) */}
              {!isCandidateLoggedIn && (
                <Box sx={{ mb: 3, p: 2, borderRadius: 2, bgcolor: tokens.bg, border: `1px solid ${tokens.border}` }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                    <VerifiedUser fontSize="small" color={verificationToken ? 'success' : 'action'} />
                    <Typography variant="subtitle2" fontWeight={600}>
                      Step 1: Verify Your Email with 6-Digit OTP
                    </Typography>
                  </Box>
                  <Stack spacing={1.5}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                      <TextField
                        label="Email Address"
                        type="email"
                        size="small"
                        fullWidth
                        disabled={Boolean(verificationToken)}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (alreadyApplied) {
                            setAlreadyApplied(false);
                            setSubmitError('');
                          }
                        }}
                      />
                      <Button
                        variant="outlined"
                        disabled={sendingOtp || checkingEmail || Boolean(verificationToken) || otpCooldown > 0 || alreadyApplied}
                        onClick={handleSendOtp}
                        sx={{ whiteSpace: 'nowrap' }}
                      >
                        {checkingEmail
                          ? 'Checking...'
                          : sendingOtp
                          ? 'Sending...'
                          : otpCooldown > 0
                          ? `Resend OTP (${otpCooldown}s)`
                          : otpSent
                          ? 'Resend OTP'
                          : 'Send OTP'}
                      </Button>
                    </Stack>

                    {otpSent && !verificationToken && (
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                        <TextField
                          label="Enter 6-Digit OTP"
                          size="small"
                          fullWidth
                          placeholder="e.g. 123456"
                          inputProps={{ maxLength: 6, inputMode: 'numeric', pattern: '[0-9]*' }}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        />
                        <Button
                          variant="contained"
                          disabled={verifyingOtp}
                          onClick={handleVerifyOtp}
                          sx={{ whiteSpace: 'nowrap' }}
                        >
                          {verifyingOtp ? 'Verifying...' : 'Verify OTP'}
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                </Box>
              )}

              {/* Step 2: Application Form */}
              <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>
                  {isCandidateLoggedIn ? 'Review Pre-Filled Details & Submit' : 'Step 2: Application Details'}
                </Typography>

                <Tabs
                  value={experienceType}
                  onChange={(_, v) => setExperienceType(v)}
                  sx={{ mb: 2, borderBottom: `1px solid ${tokens.border}` }}
                >
                  <Tab value="FRESHER" label="Fresher / Student" />
                  <Tab value="EXPERIENCED" label="Experienced Professional" />
                </Tabs>

                <Stack spacing={2}>
                  <TextField
                    label="Full Name *"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    disabled={alreadyApplied}
                    {...register('fullName', VALIDATION_RULES.fullName)}
                    error={Boolean(errors.fullName)}
                    helperText={errors.fullName?.message}
                  />
                  <TextField
                    label="Phone Number *"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    disabled={alreadyApplied}
                    placeholder="+91 9876543210"
                    {...register('phone', VALIDATION_RULES.phone)}
                    error={Boolean(errors.phone)}
                    helperText={errors.phone?.message}
                  />

                  <EducationExperienceSection
                    experienceType={experienceType}
                    educations={educations}
                    onChangeEducations={setEducations}
                    experiences={experiences}
                    onChangeExperiences={setExperiences}
                    disabled={alreadyApplied}
                  />

                  {(drive.customFields || []).map((field) => (
                    <TextField
                      key={field.key || field.label}
                      label={`${field.label}${field.required ? ' *' : ''}`}
                      type={field.type === 'NUMBER' ? 'number' : field.type === 'URL' ? 'url' : 'text'}
                      multiline={field.type === 'TEXTAREA'}
                      rows={field.type === 'TEXTAREA' ? 2 : 1}
                      fullWidth
                      disabled={alreadyApplied}
                      value={customResponses[field.label] || ''}
                      onChange={(e) =>
                        setCustomResponses((prev) => ({ ...prev, [field.label]: e.target.value }))
                      }
                    />
                  ))}

                  {/* Resume Upload or URL */}
                  <Box sx={{ p: 2, borderRadius: 2, border: `1px solid ${tokens.border}`, bgcolor: tokens.bg }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                      <Typography variant="body2" fontWeight={600}>
                        Resume (PDF or DOCX, max 5 MB) *
                      </Typography>
                      <Button
                        size="small"
                        variant="text"
                        disabled={alreadyApplied}
                        onClick={() => setResumeMode((m) => (m === 'upload' ? 'url' : 'upload'))}
                      >
                        {resumeMode === 'upload' ? 'Or paste a URL instead' : 'Or upload a file instead'}
                      </Button>
                    </Box>

                    {resumeMode === 'upload' ? (
                      <Box>
                        {uploadedResumeUrl && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                            Attached: <b>{uploadedFileName || uploadedResumeUrl}</b>
                          </Typography>
                        )}
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                          <Button
                            component="label"
                            variant="outlined"
                            startIcon={<UploadFile />}
                            disabled={alreadyApplied || uploadingResume || deletingResume}
                          >
                            {uploadingResume
                              ? 'Uploading...'
                              : uploadedResumeUrl
                              ? 'Replace File'
                              : 'Choose PDF / DOCX File'}
                            <input
                              type="file"
                              hidden
                              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                              onChange={handleResumeFileChange}
                            />
                          </Button>
                          {uploadedResumeUrl && (
                            <>
                              <Button
                                variant="outlined"
                                startIcon={<Visibility />}
                                disabled={alreadyApplied || uploadingResume || deletingResume}
                                onClick={() => setPreviewOpen(true)}
                              >
                                Preview
                              </Button>
                              <Button
                                variant="outlined"
                                color="error"
                                startIcon={<DeleteOutline />}
                                disabled={alreadyApplied || uploadingResume || deletingResume}
                                onClick={handleDeleteUploadedResume}
                              >
                                {deletingResume ? 'Deleting...' : 'Delete'}
                              </Button>
                            </>
                          )}
                        </Stack>
                      </Box>
                    ) : (
                      <TextField
                        label="Resume Link (Google Drive / OneDrive / Public PDF URL)"
                        fullWidth
                        size="small"
                        disabled={alreadyApplied}
                        placeholder="https://drive.google.com/file/d/..."
                        {...register('resumeUrl')}
                      />
                    )}
                  </Box>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={!formUnlocked || submitting}
                  >
                    {submitting ? 'Submitting...' : 'Submit Application'}
                  </Button>
                  {!formUnlocked && !alreadyApplied && (
                    <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', display: 'block' }}>
                      Complete email OTP verification above to submit your application.
                    </Typography>
                  )}
                </Stack>
              </Box>
            </CardContent>
          </Card>
        )}
      </Box>

      <ResumePreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        resumeUrl={uploadedResumeUrl}
        fileName={uploadedFileName}
        localBlobUrl={localPreviewUrl}
      />
    </Box>
  );
}

export default PublicApplyPage;
