import React, { useState } from 'react';
import { Alert, Box, Button, Card, Chip, LinearProgress, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { PlayArrow } from '@mui/icons-material';
import { runCandidateCode } from '../../api/candidatePortalApi';
import { friendlyError } from '../../utils/friendlyError';

const languages = { java: 'Java', python: 'Python 3', javascript: 'JavaScript', cpp: 'C++17' };
const fallback = {
  java: 'public class Solution {\n    public static void main(String[] args) {\n        // Read input and print your answer\n    }\n}',
  javascript: "const input = require('fs').readFileSync(0, 'utf8');\n",
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n    // Read input and print your answer\n}',
  python: 'import sys\n# Read input and print your answer\n',
};
const keyOf = problem => problem.id || problem.title;
const languageOf = (p, drafts) => drafts[keyOf(p)]?.language || (languages[p.defaultLanguage] ? p.defaultLanguage : 'java');
const starter = (p, lang) => p.templates?.[lang]?.body ?? ((lang === (p.defaultLanguage || 'java') && p.starterCode) || fallback[lang]);

export function selectedAnswers(problems, drafts) {
  const codingLanguages = {};
  const codeSubmissions = {};
  for (const p of problems) {
    const id = keyOf(p);
    const lang = languageOf(p, drafts);
    codingLanguages[id] = lang;
    const body = drafts[id]?.[lang];
    codeSubmissions[id] = body && body !== starter(p, lang) ? body : '';
  }
  const used = new Set(Object.values(codingLanguages));
  return { codeSubmissions, codingLanguages, codingLanguage: used.size === 1 ? [...used][0] : 'mixed' };
}

function Problem({ roundId, problem, lang, code, change }) {
  const [input, setInput] = useState(problem.examples?.[0]?.input || '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const template = problem.templates?.[lang];
  const run = async mode => {
    setBusy(true);
    setResult(null);
    try {
      const { data } = await runCandidateCode(roundId, { problemId: problem.id, mode, code, language: lang, stdin: input });
      setResult(data);
    } catch (err) {
      setResult({ error: friendlyError(err, 'We could not run this solution. Please try again.') });
    } finally { setBusy(false); }
  };
  return (
    <Stack spacing={2}>
      <Typography variant="h6">{problem.title}</Typography>
      <Typography sx={{ whiteSpace: 'pre-line' }}>{problem.prompt}</Typography>
      <Typography variant="body2">Input format &middot; {problem.inputFormat || 'Standard input'}</Typography>
      {problem.examples?.length > 0 && <Stack direction="row" gap={1.25} flexWrap="wrap">
        {problem.examples.map((item,i) => {
          const check = result?.examples?.[i];
          return <Box key={i} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5, flex: '1 1 185px', minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="subtitle2">Example {i + 1}</Typography>
            <Typography component="pre" sx={{ whiteSpace: 'pre-wrap', font: '14px monospace', my: 1 }}>{item.input || '(empty)'}</Typography>
            <Typography variant="body2">Expected &middot; {item.expected}</Typography>
            {check && <Alert severity={check.passed ? 'success' : 'warning'} sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>
              {check.passed ? 'Passed' : check.error || 'Received ' + (check.output || 'no output')}
            </Alert>}
          </Box>;
        })}
      </Stack>}
      <Stack direction="row" flexWrap="wrap" gap={1.5} alignItems="center">
        <TextField select label="Language" size="small" sx={{ minWidth: 165 }} value={lang} disabled={busy}
          onChange={e => change({ language: e.target.value })}>
          {Object.entries(languages).map(([id,label]) => <MenuItem value={id} key={id}>{label}</MenuItem>)}
        </TextField>
        {!!problem.hiddenCount && <Chip label={problem.hiddenCount + ' hidden tests at review'} />}
      </Stack>
      <Typography variant="body2">{template ? 'Write the function body. We handle input and output.' : 'Write a complete program that reads input and prints the answer.'} Each language keeps its own draft. Only the selected one is submitted.</Typography>
      <Box sx={{ bgcolor: '#101b30', color: '#c2e1ff', fontFamily: 'Consolas, monospace', borderRadius: 2, p: 2, overflowX: 'auto' }}>
        {template?.header}
        <Box component="textarea" aria-label="Your solution" readOnly={busy} spellCheck={false} value={code} maxLength={32000}
          onChange={e => { setResult(null); change({ [lang]: e.target.value }); }}
          sx={{ display: 'block', my: 1, width: '100%', font: '14px/1.7 Consolas, monospace', color: 'white',
            bgcolor: '#172641', border: 0, borderRadius: 1, p: 1.5, pl: template ? 3 : 1.5, minHeight: 215, resize: 'vertical' }} />
        {template?.footer}
      </Box>
      {busy && <LinearProgress aria-label="Running your solution" />}
      {!!problem.examples?.length && <Button onClick={() => run('examples')} disabled={busy} startIcon={<PlayArrow />} variant="contained" sx={{ alignSelf: 'start' }}>
        {busy ? 'Running...' : 'Run examples'}
      </Button>}
      <TextField label="Your own test input" multiline minRows={2} inputProps={{ maxLength: 4096 }} disabled={busy}
        value={input} onChange={e => { setInput(e.target.value); setResult(null); }} />
      <Button onClick={() => run('custom')} disabled={busy} variant="outlined" sx={{ alignSelf: 'start' }}>Run custom input</Button>
      {result && !result.examples && <Alert severity={result.success ? 'success' : 'warning'} sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {result.error || result.output || 'Your program produced no output.'}
      </Alert>}
    </Stack>
  );
}

export default function CodingWorkspace({ roundId, problems, drafts, setDrafts }) {
  const [index, setIndex] = useState(0);
  const p = problems[index] || problems[0];
  const id = keyOf(p);
  const lang = languageOf(p,drafts);
  const change = patch => setDrafts(old => ({ ...old, [id]: { ...old[id], ...patch } }));
  return <Card sx={{ p: { xs: 1.5, sm: 3 } }}>
    {problems.length > 1 && <Tabs value={index} variant="scrollable" onChange={(_, i) => setIndex(i)} sx={{ mb: 2 }}>
      {problems.map((item,i) => <Tab key={keyOf(item)} label={'Problem ' + (i + 1)} />)}
    </Tabs>}
    <Problem key={id + ':' + lang} roundId={roundId} problem={p} lang={lang} change={change}
      code={drafts[id]?.[lang] ?? starter(p,lang)} />
  </Card>;
}
