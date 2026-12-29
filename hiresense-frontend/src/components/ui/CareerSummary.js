import React from 'react';
import { Box, Chip, Link, Stack, Typography } from '@mui/material';
import { OpenInNew } from '@mui/icons-material';
import { compareSkills, hasCareer } from '../../utils/career';

export default function CareerSummary({ career, requiredSkills }) {
  if (!hasCareer(career)) return null;
  const { shared, unlisted } = compareSkills(career.skills,requiredSkills);
  const names = new Set(shared.map(s=>s.toLowerCase()));
  const details = [career.location,career.workMode,career.availability && 'Start / ' + career.availability].filter(Boolean);
  return <Stack spacing={1.25} sx={{overflowWrap:'anywhere'}}>
    <Box>
      {career.targetRole && <Typography fontWeight={700}>{career.targetRole}</Typography>}
      {!!details.length && <Typography variant="body2" color="text.secondary">{details.join(' / ')}</Typography>}
    </Box>
    {career.summary && <Typography variant="body2" whiteSpace="pre-line">{career.summary}</Typography>}
    {!!career.skills?.length && <Stack direction="row" flexWrap="wrap" gap={0.75}>
      {career.skills.map(skill=><Chip size="small" key={skill} label={skill} sx={{maxWidth:'100%'}}
        color={names.has(skill.toLowerCase()) ? 'primary' : 'default'} />)}
    </Stack>}
    {!!career.skills?.length && !!(shared.length + unlisted.length) && <Box>
      <Typography variant="body2" fontWeight={600}>{shared.length} of {shared.length + unlisted.length} job skills listed by name</Typography>
      {!!unlisted.length && <Typography variant="body2" color="text.secondary">Not listed here &middot; {unlisted.join(', ')}</Typography>}
      <Typography variant="caption" color="text.secondary">Based on skill names only. Experience and proficiency are assessed separately.</Typography>
    </Box>}
    {career.project && <Box>
      <Typography variant="body2" fontWeight={600}>Featured work</Typography>
      <Typography variant="body2" whiteSpace="pre-line">{career.project}</Typography>
    </Box>}
    <Stack direction="row" gap={2} flexWrap="wrap">
      {[[career.portfolioUrl,'Portfolio'],[career.linkedInUrl,'LinkedIn']].map(([url,label]) =>
        /^https:\/\//i.test(url || '') && <Link key={label} href={url} target="_blank" rel="noopener noreferrer" variant="body2">
          {label} <OpenInNew sx={{fontSize:14,verticalAlign:'middle'}} />
        </Link>)}
    </Stack>
  </Stack>;
}
