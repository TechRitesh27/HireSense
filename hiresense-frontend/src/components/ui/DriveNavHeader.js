import React, { useEffect, useState } from 'react';
import { Box, Breadcrumbs, Link, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import { People, MeetingRoom, Insights, EmojiEvents } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { getHiringDrives } from '../../api/hiringDriveApi';

const SECTION_LABELS = {
  candidates: 'Candidates',
  rounds: 'Interview Rounds',
  operations: 'Overview & Workload',
  rankings: 'Rankings & Decisions',
};

const SECTION_HINTS = {
  candidates: 'Step 1: Add or import candidates, check Resume Match %, and filter top applicants.',
  rounds: 'Step 2: Set up tests or interview rounds, add questions, assign interviewers evenly, and send invites.',
  operations: 'Step 3: Track overall hiring progress, pending interviews, and interviewer workload.',
  rankings: 'Step 4: Compare scores, shortlist candidates to the next round, and record final hiring decisions.',
};

/**
 * Shared Breadcrumb (with ellipsized Drive Name + Tooltip) and Drive Sub-Navigation Tabs
 * across all Hiring Drive admin pages.
 */
function DriveNavHeader({ hiringDriveId, activeTab = 'candidates', driveTitle = '', extraCrumb = '' }) {
  const navigate = useNavigate();
  const [fetchedTitle, setFetchedTitle] = useState(driveTitle);

  useEffect(() => {
    if (driveTitle) {
      setFetchedTitle(driveTitle);
      return;
    }
    if (!hiringDriveId) return;
    let cancelled = false;
    getHiringDrives()
      .then((res) => {
        if (cancelled) return;
        const found = (res.data || []).find((d) => String(d.id) === String(hiringDriveId));
        if (found) {
          setFetchedTitle(found.title || found.postTitle || 'Hiring Drive');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [driveTitle, hiringDriveId]);

  const resolvedTitle = driveTitle || fetchedTitle || 'Hiring Drive';
  const currentSectionLabel = SECTION_LABELS[activeTab] || 'Candidates';

  const handleTabChange = (_, nextTab) => {
    if (!hiringDriveId) return;
    navigate(`/admin/hiring-drives/${hiringDriveId}/${nextTab}`);
  };

  return (
    <Box sx={{ mb: 2.5 }}>
      <Breadcrumbs sx={{ mb: 1.5 }} aria-label="drive-breadcrumb">
        <Link
          component="button"
          variant="body2"
          underline="hover"
          onClick={() => navigate('/admin/hiring-drives')}
        >
          Hiring Drives
        </Link>

        {hiringDriveId && (
          <Tooltip title={resolvedTitle} arrow>
            <Link
              component="button"
              variant="body2"
              underline="hover"
              onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/candidates`)}
              sx={{
                maxWidth: { xs: 150, sm: 260 },
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: 'inline-block',
                verticalAlign: 'bottom',
                fontWeight: 500,
              }}
            >
              {resolvedTitle}
            </Link>
          </Tooltip>
        )}

        {extraCrumb ? (
          <Link
            component="button"
            variant="body2"
            underline="hover"
            onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/${activeTab}`)}
          >
            {currentSectionLabel}
          </Link>
        ) : (
          <Typography variant="body2" color="text.primary" fontWeight={500}>
            {currentSectionLabel}
          </Typography>
        )}

        {extraCrumb && (
          <Tooltip title={extraCrumb} arrow>
            <Typography
              variant="body2"
              color="text.primary"
              fontWeight={500}
              sx={{
                maxWidth: { xs: 140, sm: 220 },
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {extraCrumb}
            </Typography>
          </Tooltip>
        )}
      </Breadcrumbs>

      {hiringDriveId && (
        <>
          <Tabs
            value={SECTION_LABELS[activeTab] ? activeTab : false}
            onChange={handleTabChange}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              borderBottom: 1,
              borderColor: 'divider',
              minHeight: 40,
              '& .MuiTab-root': { minHeight: 40, py: 0.75, textTransform: 'none', fontWeight: 500 },
            }}
          >
            <Tab
              value="candidates"
              icon={<People fontSize="small" />}
              iconPosition="start"
              label="Candidates"
              onClick={() => extraCrumb && handleTabChange(null, 'candidates')}
            />
            <Tab
              value="rounds"
              icon={<MeetingRoom fontSize="small" />}
              iconPosition="start"
              label="Interview Rounds"
              onClick={() => extraCrumb && handleTabChange(null, 'rounds')}
            />
            <Tab
              value="operations"
              icon={<Insights fontSize="small" />}
              iconPosition="start"
              label="Overview & Workload"
              onClick={() => extraCrumb && handleTabChange(null, 'operations')}
            />
            <Tab
              value="rankings"
              icon={<EmojiEvents fontSize="small" />}
              iconPosition="start"
              label="Rankings & Decisions"
              onClick={() => extraCrumb && handleTabChange(null, 'rankings')}
            />
          </Tabs>
          {SECTION_HINTS[activeTab] && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              {SECTION_HINTS[activeTab]}
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}

export default DriveNavHeader;
