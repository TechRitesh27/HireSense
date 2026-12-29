import React from 'react';
import { Box, LinearProgress, Stack, Tooltip, Typography } from '@mui/material';
import { AutoAwesome, Code, EmojiEvents, Groups, Quiz, WorkspacePremium } from '@mui/icons-material';

const symbols = { CODE:Code, ASSESSMENT_ACE:Quiz, INTERVIEW_PRO:Groups, CONSISTENT:EmojiEvents, SKILL_MASTER:AutoAwesome };
export function Medal({ goal, small = false }) {
  const Icon = symbols[goal.code] || WorkspacePremium;
  const size = small ? 28 : 56;
  const earned = goal.earned ?? (goal.target ? goal.progress >= goal.target : true);
  const color = !earned ? '#7c899f' : ({ success:'#04765c', primary:'#2855b8' }[goal.tier] || '#a45309');
  return <Box sx={{ width:size, height:size * 1.23, position:'relative', flexShrink:0 }} aria-hidden="true">
    <Box sx={{ position:'absolute', bottom:0, left:'16%', width:'68%', height:'52%', bgcolor:color,
      clipPath:'polygon(9% 0,91% 0,100% 100%,50% 70%,0 100%)' }} />
    <Box sx={{ position:'relative', display:'grid', placeItems:'center', width:size,height:size, borderRadius:'50%',
      border:'2px solid', borderColor:earned ? '#d6a33d' : '#c1ccdc', color,
      background:earned ? 'linear-gradient(135deg,#fffbdc 15%,#ffda77 55%,#efb741)' : '#edf1f6',
      boxShadow:earned ? 'inset 0 0 0 3px #ffeeb6,0 3px 8px #82540026' : 'none' }}>
      <Icon sx={{fontSize:size * .56}} />
    </Box>
  </Box>;
}

export function MedalLabel({ goal }) {
  return <Tooltip title={goal.description}>
    <Stack direction="row" alignItems="center" gap={1} sx={{px:1,py:0.75,bgcolor:'#fffbef',borderRadius:1.5}}>
      <Medal goal={goal} small /><Typography variant="body2" fontWeight={600}>{goal.title}</Typography>
    </Stack>
  </Tooltip>;
}

export default function Achievements({ reputation }) {
  const goals = [...(reputation.achievements || [])].sort((a,b)=>Number(b.earned)-Number(a.earned));
  return <Box component="section" aria-label="Achievements" mt={2.5}>
    <Typography variant="h6" mb={1.5}>Achievements &middot; {goals.filter(g=>g.earned).length} of {goals.length} earned</Typography>
    <Box sx={{display:'grid', gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr'}, gap:1.5}}>
      {goals.map(goal => <Stack key={goal.code} direction="row" spacing={2} p={2} sx={{
        bgcolor:goal.earned ? '#fffbee' : 'white', border:1,borderColor:goal.earned ? '#efcf79':'divider', borderRadius:2 }}>
        <Medal goal={goal} />
        <Stack sx={{flex:1}} gap={0.6}>
          <Typography fontWeight={700}>{goal.title}</Typography>
          <Typography variant="body2" sx={{flex:1}}>{goal.description}</Typography>
          <Typography variant="caption" fontWeight={600} color={goal.earned?'success.dark':'text.secondary'}>
            {goal.earned ? 'Earned' : goal.progress + ' of ' + goal.target}
          </Typography>
          <LinearProgress variant="determinate" aria-label={goal.title} value={Math.min(100,goal.progress * 100 / goal.target)}
            color={goal.earned?'success':'primary'} sx={{height:6,borderRadius:4}} />
        </Stack>
      </Stack>)}
    </Box>
  </Box>;
}
