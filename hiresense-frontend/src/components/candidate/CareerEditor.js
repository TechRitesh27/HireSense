import React from 'react';
import { Box, Button, Chip, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { ArrowForward, VerifiedOutlined } from '@mui/icons-material';
import { distinctSkills, profileInsights } from '../../utils/career';

export function ProfileOverview({ profile }) {
  const { completed, total, missing } = profileInsights(profile);
  const career = profile.career || {};
  const jumpTo = id => {
    const element = document.getElementById('profile-' + id);
    element?.scrollIntoView({block:'center'});
    element?.focus({preventScroll:true});
  };
  return <Box sx={{ p:{ xs:2, sm:3 }, borderBottom:1, borderColor:'divider', bgcolor:'#f4f7ff', overflowWrap:'anywhere' }}>
    <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
      <Typography variant="h6" component="h2" fontWeight={700} mr="auto">{profile.fullName || 'Your profile'}</Typography>
      {profile.emailVerified && <Chip size="small" icon={<VerifiedOutlined />} label="Email confirmed" variant="outlined" color="success" />}
    </Stack>
    <Typography variant="body2" color="text.secondary" mt={0.5}>
      {[career.targetRole,career.location,career.workMode].filter(Boolean).join(' / ') || 'Save your details here to fill in future applications faster.'}
    </Typography>
    <Stack direction="row" flexWrap="wrap" gap={1} mt={2} alignItems="center">
      <Typography variant="body2" fontWeight={600}>Profile checklist</Typography>
      <Typography variant="body2" ml="auto">{completed} of {total} complete</Typography>
    </Stack>
    <LinearProgress aria-label="Profile checklist" variant="determinate" value={100 * completed / total} sx={{ mt:1, height:6, borderRadius:4 }} />
    {missing.length ? <Button size="small" endIcon={<ArrowForward />} sx={{mt:1, textAlign:'left'}} onClick={()=>jumpTo(missing[0][2])}>
      {missing[0][1]}
    </Button> : <Typography color="success.dark" variant="body2" mt={1}>All seven items are complete.</Typography>}
    <Typography display="block" variant="caption" color="text.secondary">This checklist is private and has no effect on your assessment scores.</Typography>
  </Box>;
}

export function CareerEditor({ career, onChange }) {
  const text = (key,label,limit,placeholder,rows) => <TextField
    id={'profile-'+key} label={label} fullWidth size="small" value={career[key] || ''} placeholder={placeholder}
    inputProps={{maxLength:limit}} multiline={!!rows} minRows={rows}
    onChange={e=>onChange({[key]:e.target.value})} />;
  const select = (key,label,options) => <TextField select size="small" label={label} fullWidth
    value={career[key] || ''} onChange={e=>onChange({[key]:e.target.value})}>
    <MenuItem value="">Leave blank</MenuItem>
    {options.map(option=><MenuItem value={option} key={option}>{option}</MenuItem>)}
  </TextField>;
  const skills = distinctSkills(career.skills);
  return <Stack spacing={2} sx={{ borderTop:1, borderColor:'divider', pt:2.5 }}>
    <Box>
      <Typography variant="h6" component="h2" fontSize={17}>Career details</Typography>
      <Typography variant="body2" color="text.secondary">Optional. You choose whether to include these details each time you apply.</Typography>
    </Box>
    <Stack direction={{xs:'column',sm:'row'}} gap={2}>
      {text('targetRole','Target role',100,'Product designer')}
      {text('location','City or region',100,'Pune, India')}
    </Stack>
    <Stack direction={{xs:'column',sm:'row'}} gap={2}>
      {select('workMode','Work preference',['Remote','Hybrid','On-site','Flexible'])}
      {select('availability','Available to start',['Immediately','Within 2 weeks','Within a month','Within 2 months','Within 3 months','By agreement'])}
    </Stack>
    {text('summary','About me',600,'What do you work on? What kind of problems do you enjoy solving?',3)}
    <TextField id="profile-skills" label="Key skills" size="small" fullWidth value={(career.skills || []).join(',')}
      onChange={e=>onChange({skills:e.target.value.split(',')})} placeholder="Figma, user research, prototyping"
      helperText="Separate up to 15 skills with commas." inputProps={{maxLength:720}} />
    {skills.length > 0 && <Stack direction="row" flexWrap="wrap" gap={0.75}>
      {skills.map(s=><Chip key={s} size="small" label={s} color="primary" variant="outlined" sx={{maxWidth:'100%'}}
        onDelete={()=>onChange({skills:skills.filter(item=>item!==s)})} />)}
    </Stack>}
    {text('project','Featured project or achievement',400,'Describe what you built, your contribution and the result.',3)}
    <Stack direction={{xs:'column',sm:'row'}} gap={2}>
      {text('portfolioUrl','Portfolio or GitHub',500,'https://...')}
      {text('linkedInUrl','LinkedIn profile',500,'https://www.linkedin.com/in/...')}
    </Stack>
  </Stack>;
}
