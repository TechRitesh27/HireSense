import React, { useState, useEffect } from 'react';
import { Alert, Box, Button, Chip, Divider, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import api from '../../api/axiosInstance';
import { friendlyError } from '../../utils/friendlyError';

const formats = {
  ARRAY: ['Integer array', 'Space-separated integers on one line'],
  TARGET: ['Array and target', 'Space-separated integers on line one, target on line two'],
  TEXT: ['Text', 'One line of plain text'],
  NUMBER: ['Integer', 'One whole number'],
  PROGRAM: ['Full program', 'Standard input and output. Candidates write the full program.'],
};
export const newProblem = () => ({
  id: 'c' + Math.random().toString(36).slice(2), title: '', prompt: '', signature: 'ARRAY', methodName: 'solve',
  testCases: [false,true].map(hidden => ({ input: '', expected: '', hidden })),
});

export function TestEditor({ value, update }) {
  const type = value.signature || 'PROGRAM';
  const cases = value.testCases || [];
  const change = (i, patch) => update({ testCases: cases.map((item,k) => k === i ? { ...item, ...patch } : item) });
  return <>
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
      <TextField select label="Input" size="small" sx={{ minWidth: 180 }} value={type} onChange={e =>
        update({ signature: e.target.value, methodName: value.methodName || 'solve' })}>
        {Object.entries(formats).map(([key,[title]]) => <MenuItem value={key} key={key}>{title}</MenuItem>)}
      </TextField>
      {type !== 'PROGRAM' && <TextField size="small" fullWidth label="Function name" value={value.methodName || ''}
        onChange={e => update({ methodName: e.target.value })} />}
    </Stack>
    <Typography variant="body2">{formats[type][1]}. {type !== 'PROGRAM' && 'Candidates return one integer in their chosen language.'}</Typography>
    <TextField label="Reviewer notes and efficient approaches" size="small" multiline minRows={2}
      value={value.approachGuide || ''} onChange={e => update({ approachGuide: e.target.value })} />
    <Typography variant="subtitle2">Examples and hidden tests</Typography>
    <Typography variant="body2">Candidates see only examples. Check each expected answer before saving. Include boundary cases and repeated values.</Typography>
    {cases.map((t,i) => <Stack key={i} direction={{ xs: 'column', sm: 'row' }} gap={1}>
      <TextField select label="Visibility" size="small" value={t.hidden ? 'hidden' : 'open'} sx={{ minWidth: 120 }}
        onChange={e => change(i,{ hidden: e.target.value === 'hidden' })}>
        <MenuItem value="open">Example</MenuItem><MenuItem value="hidden">Hidden</MenuItem>
      </TextField>
      <TextField multiline label={'Input ' + (i+1)} size="small" fullWidth value={t.input} onChange={e => change(i,{input:e.target.value})} />
      <TextField multiline label="Expected" size="small" value={t.expected} onChange={e => change(i,{expected:e.target.value})} />
      <Button color="error" onClick={() => update({testCases:cases.filter((_,k) => k !== i)})}>Remove</Button>
    </Stack>)}
    <Stack direction="row">
      {[false,true].map(hidden => <Button key={String(hidden)}
        disabled={cases.length >= 12 || (!hidden && cases.filter(t => !t.hidden).length >= 4)}
        onClick={() => update({testCases:[...cases,{input:'',expected:'',hidden}]})}>
        {hidden ? 'Add hidden test' : 'Add example'}
      </Button>)}
    </Stack>
  </>;
}

function SolutionReview({ answer, url, report, busy, run }) {
  const { problem, language, body } = answer;
  const ai = report?.approach;
  return <Stack spacing={1.25}>
    <Typography variant="h6">{problem.title} &middot; {language}</Typography>
    <Typography whiteSpace="pre-wrap">{problem.prompt}</Typography>
    <Box component="pre" sx={{ bgcolor:'#101b30',color:'white',p:2,borderRadius:2,overflowX:'auto' }}>{body || 'No answer submitted'}</Box>
    {problem.approachGuide && <Typography variant="body2"><b>Reviewer notes</b> &middot; {problem.approachGuide}</Typography>}
    <Stack direction="row" flexWrap="wrap" gap={1}>
      <Button variant="outlined" disabled={!!busy || !problem.testCases?.length} onClick={() => run(url,false)}>Run all tests</Button>
      <Button variant="outlined" disabled={!!busy || !body} onClick={() => run(url,true)}>Run tests and compare with AI</Button>
    </Stack>
    {!problem.testCases?.length && <Alert severity="info">This question has no saved tests. Review the solution and enter a score manually.</Alert>}
    {busy === url && <><LinearProgress /><Typography variant="body2">Checking this solution against the saved question...</Typography></>}
    {report?.error && <Alert severity="warning">{report.error}</Alert>}
    {report?.unavailable && <Alert severity="warning">The runner is busy or unavailable. No score was assigned. Try again later.</Alert>}
    {report?.correctness != null && <Typography fontWeight={700}>Correctness {report.correctness}% &middot; {report.results.filter(r=>r.passed).length} of {report.results.length} passed</Typography>}
    {report?.results?.map((r,i) => <Box key={i} component="details">
      <summary style={{cursor:'pointer'}}>{problem.testCases[i].hidden ? 'Hidden test' : 'Example'} {i+1} &middot; {r.passed ? 'Passed' : 'Failed'}</summary>
      <Typography component="pre" sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:13}}>
        {'Input\n' + problem.testCases[i].input + '\nExpected\n' + problem.testCases[i].expected + '\nReceived\n' + (r.error || r.actual)}
      </Typography>
    </Box>)}
    {report?.aiRequested && !ai && !report.unavailable && <Alert severity="info">No reliable AI comparison was available. Review the code directly.</Alert>}
    {ai && <Box sx={{ p:2, bgcolor:'background.default', borderRadius:2 }}>
      <Chip label={'AI estimate / ' + ai.efficiency.toLowerCase()} />
      <Typography variant="body2" mt={1}>Efficiency is an estimate. It does not change the test score.</Typography>
      <Typography my={1}>Time &middot; {ai.timeComplexity}</Typography>
      <Typography>Memory &middot; {ai.spaceComplexity}</Typography>
      <Typography my={1} component="code" display="block" sx={{overflowWrap:'anywhere'}}>{ai.evidence}</Typography>
      <Typography>{ai.comparison}</Typography><Typography mt={1}>{ai.improvement}</Typography>
    </Box>}
  </Stack>;
}

export function AnswerReview({ drive, round, sub, onDraftScore }) {
  const [data,setData] = useState();
  const [failed,setFailed] = useState('');
  const [attempt,setAttempt] = useState(0);
  const [busy,setBusy] = useState('');
  const [reports,setReports] = useState({});
  const base = '/hiring-drives/' + drive + '/rounds/' + round + '/assessment/submissions/' + sub.submissionId;
  useEffect(() => {
    if (!sub.reviewable) return;
    const controller = new AbortController();
    setFailed('');
    api.get(base,{signal:controller.signal}).then(res => setData(res.data))
      .catch(err => { if (!controller.signal.aborted) setFailed(friendlyError(err,'Could not load the answers.')); });
    return () => controller.abort();
  },[base,attempt,sub.reviewable]);
  const run = async (url,includeAi) => {
    setBusy(url);
    try {
      const res = await api.post(url,null,{ params:{includeAi} });
      setReports(old => ({...old,[url]:{...res.data,aiRequested:includeAi}}));
    } catch (err) {
      setReports(old => ({...old,[url]:{error:friendlyError(err,'Could not check this solution. Try again.')}}));
    } finally { setBusy(''); }
  };
  if (!sub.reviewable) return <Box component="pre" sx={{overflowX:'auto'}}>{sub.codeSubmission}</Box>;
  if (failed) return <Alert severity="error" action={<Button onClick={() => setAttempt(n=>n+1)}>Try again</Button>}>{failed}</Alert>;
  if (!data) return <LinearProgress aria-label="Loading answers" />;
  const scores = data.answers.map((_,i) => reports[base + '/review/' + i]?.correctness);
  if (data.choices.length) scores.push(sub.mcqScore);
  const complete = scores.length && scores.every(Number.isFinite);
  const score = complete ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : null;
  return <Stack spacing={2.5} divider={<Divider />}>
    {!!data.choices.length && <Box component="details">
      <summary>Multiple choice &middot; {sub.mcqScore}%</summary>
      {data.choices.map((c,i) => <Box key={i} mt={2}>
        <Typography fontWeight={600}>{i+1}. {c.question}</Typography>
        <Typography>Answered &middot; {c.chosen ?? 'Skipped'}</Typography><Typography>Correct &middot; {c.correct}</Typography>
      </Box>)}
    </Box>}
    {!!data.answers.length && <Typography variant="body2">Each test has equal weight within its problem. AI compares approaches and may make mistakes. Review the evidence before saving a score.</Typography>}
    {data.answers.map((answer,i) => {
      const url = base + '/review/' + i;
      return <SolutionReview key={url} answer={answer} url={url} report={reports[url]} busy={busy} run={run} />;
    })}
    {score != null && <Box>
      <Typography mb={1}>Each coding problem and the multiple-choice section count equally. You can edit the score before saving.</Typography>
      <Button variant="contained" disabled={!!busy} onClick={() => onDraftScore(score)}>Use {score}% as draft score</Button>
    </Box>}
  </Stack>;
}
