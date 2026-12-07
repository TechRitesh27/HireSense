import React from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Stack,
  IconButton,
  Divider,
} from '@mui/material';
import { Add, DeleteOutline } from '@mui/icons-material';
import { tokens } from '../../theme/theme';

const EMPTY_EDU = { collegeName: '', degree: '', branch: '', graduationYear: '' };
const EMPTY_EXP = { company: '', jobRole: '', years: '', description: '' };

/**
 * Reusable repeatable Education & Work Experience list editor
 * shared between CandidatePortalPage (Profile) and PublicApplyPage.
 */
function EducationExperienceSection({
  experienceType = 'FRESHER',
  educations = [],
  onChangeEducations,
  experiences = [],
  onChangeExperiences,
  disabled = false,
}) {
  const eduList = educations.length > 0 ? educations : [EMPTY_EDU];
  const expList = experiences.length > 0 ? experiences : (experienceType === 'EXPERIENCED' ? [EMPTY_EXP] : []);

  const updateEdu = (idx, field, val) => {
    const copy = [...eduList];
    copy[idx] = { ...copy[idx], [field]: val };
    onChangeEducations(copy);
  };

  const updateExp = (idx, field, val) => {
    const copy = [...expList];
    copy[idx] = { ...copy[idx], [field]: val };
    onChangeExperiences(copy);
  };

  return (
    <Stack spacing={2.5}>
      {/* Work Experience Section (shown first for Experienced, optional for Fresher) */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" fontWeight={600}>
            Work Experience {experienceType === 'EXPERIENCED' ? '*' : '(Optional / Internships)'}
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Add fontSize="small" />}
            disabled={disabled}
            onClick={() => onChangeExperiences([...expList, { ...EMPTY_EXP }])}
          >
            Add Experience
          </Button>
        </Box>

        {expList.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            No experience added. Click "Add Experience" if you have internships or prior work.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {expList.map((exp, idx) => (
              <Box
                key={idx}
                sx={{ p: 2, borderRadius: 2, border: `1px solid ${tokens.border}`, bgcolor: tokens.bg }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="caption" fontWeight={600} color="text.secondary">
                    Experience #{idx + 1}
                  </Typography>
                  {(expList.length > 1 || experienceType === 'FRESHER') && (
                    <IconButton
                      size="small"
                      disabled={disabled}
                      onClick={() => onChangeExperiences(expList.filter((_, i) => i !== idx))}
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  )}
                </Box>
                <Stack spacing={1.5}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 190px' },
                      gap: 1.5,
                    }}
                  >
                    <TextField
                      size="small"
                      label="Company *"
                      fullWidth
                      disabled={disabled}
                      value={exp.company || ''}
                      onChange={(e) => updateExp(idx, 'company', e.target.value)}
                    />
                    <TextField
                      size="small"
                      label="Role / Title *"
                      fullWidth
                      disabled={disabled}
                      value={exp.jobRole || ''}
                      onChange={(e) => updateExp(idx, 'jobRole', e.target.value)}
                    />
                    <TextField
                      size="small"
                      label="Years of Experience *"
                      placeholder="e.g. 2.5"
                      type="number"
                      fullWidth
                      inputProps={{ step: '0.5', min: 0, max: 50 }}
                      disabled={disabled}
                      value={exp.years ?? ''}
                      onChange={(e) => updateExp(idx, 'years', e.target.value)}
                    />
                  </Box>
                  <TextField
                    size="small"
                    label="Key Responsibilities (optional)"
                    fullWidth
                    disabled={disabled}
                    value={exp.description || ''}
                    onChange={(e) => updateExp(idx, 'description', e.target.value)}
                  />
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
      </Box>

      <Divider />

      {/* Education Section */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" fontWeight={600}>
            Education {experienceType === 'FRESHER' ? '*' : '(Optional)'}
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Add fontSize="small" />}
            disabled={disabled}
            onClick={() => onChangeEducations([...eduList, { ...EMPTY_EDU }])}
          >
            Add Education
          </Button>
        </Box>

        <Stack spacing={1.5}>
          {eduList.map((edu, idx) => (
            <Box
              key={idx}
              sx={{ p: 2, borderRadius: 2, border: `1px solid ${tokens.border}`, bgcolor: tokens.bg }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="caption" fontWeight={600} color="text.secondary">
                  Education #{idx + 1}
                </Typography>
                {eduList.length > 1 && (
                  <IconButton
                    size="small"
                    disabled={disabled}
                    onClick={() => onChangeEducations(eduList.filter((_, i) => i !== idx))}
                  >
                    <DeleteOutline fontSize="small" />
                  </IconButton>
                )}
              </Box>
              <Stack spacing={1.5}>
                <TextField
                  size="small"
                  label="College / University"
                  fullWidth
                  disabled={disabled}
                  value={edu.collegeName || ''}
                  onChange={(e) => updateEdu(idx, 'collegeName', e.target.value)}
                />
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 180px' },
                    gap: 1.5,
                  }}
                >
                  <TextField
                    size="small"
                    label="Degree (e.g. B.Tech)"
                    fullWidth
                    disabled={disabled}
                    value={edu.degree || ''}
                    onChange={(e) => updateEdu(idx, 'degree', e.target.value)}
                  />
                  <TextField
                    size="small"
                    label="Branch (e.g. CSE)"
                    fullWidth
                    disabled={disabled}
                    value={edu.branch || ''}
                    onChange={(e) => updateEdu(idx, 'branch', e.target.value)}
                  />
                  <TextField
                    size="small"
                    label="Graduation Year"
                    placeholder="e.g. 2024"
                    type="number"
                    fullWidth
                    inputProps={{ min: 1970, max: 2035 }}
                    disabled={disabled}
                    value={edu.graduationYear ?? ''}
                    onChange={(e) => updateEdu(idx, 'graduationYear', e.target.value)}
                  />
                </Box>
              </Stack>
            </Box>
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}

export default EducationExperienceSection;
