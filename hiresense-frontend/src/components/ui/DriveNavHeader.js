import React, { useEffect, useState } from 'react';
import { Box, Breadcrumbs, Link, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import { People, MeetingRoom, Insights, EmojiEvents } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { getHiringDrives } from '../../api/hiringDriveApi';

const SECTION_LABELS = {
  candidates: 'Candidates',
  rounds: 'Rounds & Tests',
  operations: 'Drive Progress',
  rankings: 'Shortlist & Decisions',
};

const SECTION_HINTS = {
  candidates: 'Import or review applicants, check Resume Match %, and filter top candidates.',
  rounds: 'Create assessment, coding, AI, or live rounds, generate questions, and invite candidates.',
  operations: 'Monitor hiring drive progress, pending interviews, and interviewer workload.',
  rankings: 'Compare candidate scores, shortlist for the next round, and record final hiring decisions.',
};

/**
 * Shared Breadcrumb (with ellipsized Drive Name + Tooltip) and Drive Sub-Navigation Tabs
 * across all Hiring Drive admin pages.
 */
function DriveNavHeader({ hiringDriveId, activeTab = 'candidates', driveTitle = '', extraCrumb = '', showTabs = true }) {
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

        {hiringDriveId && showTabs && (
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

      {hiringDriveId && showTabs && (
        <>
          <Tabs
            value={SECTION_LABELS[activeTab] ? activeTab : false}
            onChange={handleTabChange}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              bgcolor: '#f4f4f5',
              borderRadius: 2,
              p: 0.5,
              border: '1px solid #e4e4e7',
              minHeight: 40,
              '& .MuiTabs-indicator': { display: 'none' },
              '& .MuiTab-root': {
                minHeight: 34,
                py: 0.5,
                px: 1.5,
                borderRadius: 1.5,
                textTransform: 'none',
                fontWeight: 500,
                fontSize: '0.825rem',
                color: '#71717a',
                '&.Mui-selected': {
                  bgcolor: '#ffffff',
                  color: '#09090b',
                  fontWeight: 600,
                  boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                },
              },
            }}
          >
            <Tab
              value="candidates"
              icon={<People fontSize="small" />}
              iconPosition="start"
              label="1. Candidates"
              onClick={() => extraCrumb && handleTabChange(null, 'candidates')}
            />
            <Tab
              value="rounds"
              icon={<MeetingRoom fontSize="small" />}
              iconPosition="start"
              label="2. Rounds & Tests"
              onClick={() => extraCrumb && handleTabChange(null, 'rounds')}
            />
            <Tab
              value="operations"
              icon={<Insights fontSize="small" />}
              iconPosition="start"
              label="3. Drive Progress"
              onClick={() => extraCrumb && handleTabChange(null, 'operations')}
            />
            <Tab
              value="rankings"
              icon={<EmojiEvents fontSize="small" />}
              iconPosition="start"
              label="4. Shortlist & Decisions"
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
