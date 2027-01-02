import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Autocomplete, Box, Button, Chip, CircularProgress, Paper, Stack,
  TextField, Typography, createFilterOptions,
} from '@mui/material';
import { Add, AutoAwesome, Close } from '@mui/icons-material';
import { suggestRequiredSkills } from '../../api/hiringDriveApi';
import { stripHtmlToText } from '../../utils/richText';

const filter = createFilterOptions();

function splitSkillTokens(raw) {
  return String(raw || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function mergeUniqueSkills(existing, incoming) {
  const seen = new Set(existing.map((s) => s.toLowerCase()));
  const next = [...existing];
  for (const item of incoming) {
    for (const token of splitSkillTokens(item)) {
      const key = token.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        next.push(token);
      }
    }
  }
  return next;
}

/**
 * Reusable skills input with:
 *  - Accurate JD-based suggestions displayed as clickable chips (never blindly overwrites existing selections)
 *  - Debounced manual skill search
 *  - Explicit Add button, Enter key, comma-separated entry, and dropdown "Add <skill>" option
 *  - Exposes commitPending() via ref so form submit never drops an un-entered skill sitting in the text box
 */
const SkillsInput = forwardRef(function SkillsInput(
  {
    value = [],
    onChange,
    title = '',
    jobDescription = '',
    onError,
    label = 'REQUIRED SKILLS (TYPE & PRESS ENTER OR CLICK ADD)',
  },
  ref
) {
  const [inputValue, setInputValue] = useState('');
  const [options, setOptions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [jdSuggestions, setJdSuggestions] = useState([]);
  const [suggestStatus, setSuggestStatus] = useState('');
  const reqSeqRef = useRef(0);
  const debounceRef = useRef(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const addSkills = (tokens) => {
    const next = mergeUniqueSkills(value, Array.isArray(tokens) ? tokens : [tokens]);
    onChange(next);
    return next;
  };

  useImperativeHandle(ref, () => ({
    commitPending() {
      const trimmed = inputValue.trim();
      if (!trimmed) return value;
      const next = addSkills(trimmed);
      setInputValue('');
      return next;
    },
    clearSuggestions() {
      setJdSuggestions([]);
      setSuggestStatus('');
      setInputValue('');
      setOptions([]);
    },
  }));

  const handleManualAdd = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    addSkills(trimmed);
    setInputValue('');
  };

  const runSearch = (query) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = query.trim();
    if (!trimmed) {
      setOptions([]);
      setSearching(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const seq = ++reqSeqRef.current;
      setSearching(true);
      try {
        const res = await suggestRequiredSkills({
          title: title || '',
          jobDescription: stripHtmlToText(jobDescription || ''),
          query: trimmed,
        });
        if (seq === reqSeqRef.current) {
          setOptions(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (seq === reqSeqRef.current) setOptions([]);
      } finally {
        if (seq === reqSeqRef.current) setSearching(false);
      }
    }, 220);
  };

  const handleSuggestFromJd = async () => {
    const plainJd = stripHtmlToText(jobDescription || '');
    const cleanTitle = (title || '').trim();
    if (!cleanTitle && !plainJd) {
      setSuggestStatus('Enter a Role Title or Job Description first, then click Suggest Skills.');
      setJdSuggestions([]);
      return;
    }
    setSuggesting(true);
    setSuggestStatus('');
    try {
      const res = await suggestRequiredSkills({
        title: cleanTitle,
        jobDescription: plainJd,
        query: '',
      });
      const list = Array.isArray(res.data) ? res.data : [];
      setJdSuggestions(list);
      if (list.length === 0) {
        setSuggestStatus('No specific skills detected from this JD yet. Add skills manually below.');
      }
    } catch {
      setJdSuggestions([]);
      if (onError) onError('Could not fetch skill suggestions right now.');
    } finally {
      setSuggesting(false);
    }
  };

  const selectedLower = new Set(value.map((s) => s.toLowerCase()));
  const unselectedSuggestions = jdSuggestions.filter((s) => !selectedLower.has(s.toLowerCase()));

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75, flexWrap: 'wrap', gap: 0.5 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={600}>
          {label}
        </Typography>
        <Button
          size="small"
          variant="text"
          startIcon={suggesting ? <CircularProgress size={14} /> : <AutoAwesome fontSize="small" />}
          disabled={suggesting}
          onClick={handleSuggestFromJd}
        >
          {suggesting ? 'Suggesting...' : 'Suggest Skills from JD'}
        </Button>
      </Box>

      <Stack direction="row" spacing={1} alignItems="flex-start">
        <Autocomplete
          multiple
          freeSolo
          fullWidth
          options={options}
          value={value}
          inputValue={inputValue}
          loading={searching}
          filterOptions={(opts, params) => {
            const filtered = filter(opts, params);
            const raw = params.inputValue.trim();
            if (raw) {
              const lower = raw.toLowerCase();
              const existsInOptions = filtered.some((o) => String(o).toLowerCase() === lower);
              const existsInSelected = selectedLower.has(lower);
              if (!existsInOptions && !existsInSelected) {
                filtered.push({ inputValue: raw, label: `Add "${raw}"` });
              }
            }
            return filtered;
          }}
          getOptionLabel={(option) => {
            if (typeof option === 'string') return option;
            if (option?.inputValue) return option.inputValue;
            return option?.label || '';
          }}
          isOptionEqualToValue={(option, val) => {
            const optText = typeof option === 'string' ? option : (option?.inputValue || option?.label || '');
            return optText.toLowerCase() === String(val).toLowerCase();
          }}
          onChange={(_, newValue) => {
            const extracted = newValue.map((item) =>
              typeof item === 'string' ? item : (item?.inputValue || item?.label || '')
            );
            onChange(mergeUniqueSkills([], extracted));
            setInputValue('');
          }}
          onInputChange={(_, nextInput, reason) => {
            if (reason === 'reset') {
              setInputValue('');
              return;
            }
            // Allow typing comma-separated skills naturally
            if (reason === 'input' && nextInput.includes(',')) {
              const parts = nextInput.split(',');
              const trailing = parts.pop() || '';
              if (parts.some((p) => p.trim())) {
                addSkills(parts);
              }
              setInputValue(trailing);
              runSearch(trailing);
              return;
            }
            setInputValue(nextInput);
            if (reason === 'input') {
              runSearch(nextInput);
            }
          }}
          renderOption={(props, option) => {
            const display = typeof option === 'string' ? option : option.label;
            return (
              <li {...props} key={typeof option === 'string' ? option : `add-${option.inputValue}`}>
                {display}
              </li>
            );
          }}
          renderTags={(tagValue, getTagProps) =>
            tagValue.map((option, index) => (
              <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
            ))
          }
          renderInput={(params) => (
            <TextField
              {...params}
              size="small"
              placeholder="e.g. Java, React, Figma, Salesforce (press Enter or comma)"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && inputValue.trim()) {
                  // Only intercept when no dropdown option is highlighted, so users can always add custom skills cleanly
                  const highlighted = e.currentTarget.getAttribute('aria-activedescendant');
                  if (!highlighted) {
                    e.preventDefault();
                    handleManualAdd();
                  }
                }
              }}
              InputProps={{
                ...params.InputProps,
                endAdornment: (
                  <>
                    {searching ? <CircularProgress color="inherit" size={16} /> : null}
                    {params.InputProps.endAdornment}
                  </>
                ),
              }}
            />
          )}
        />
        <Button
          variant="outlined"
          size="small"
          startIcon={<Add fontSize="small" />}
          disabled={!inputValue.trim()}
          onClick={handleManualAdd}
          sx={{ height: 40, px: 1.75, whiteSpace: 'nowrap', flexShrink: 0 }}
        >
          Add
        </Button>
      </Stack>

      {unselectedSuggestions.length > 0 && (
        <Paper variant="outlined" sx={{ mt: 1, p: 1.25, bgcolor: 'grey.50' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }} flexWrap="wrap" gap={0.5}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              Suggested from JD — click to add:
            </Typography>
            <Stack direction="row" spacing={0.5} alignItems="center">
              <Button size="small" variant="text" onClick={() => addSkills(unselectedSuggestions)}>
                Add all ({unselectedSuggestions.length})
              </Button>
              <Button
                size="small"
                variant="text"
                color="inherit"
                startIcon={<Close fontSize="small" />}
                onClick={() => setJdSuggestions([])}
              >
                Hide
              </Button>
            </Stack>
          </Stack>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {unselectedSuggestions.map((skill) => (
              <Chip
                key={skill}
                label={skill}
                size="small"
                icon={<Add fontSize="small" />}
                onClick={() => addSkills(skill)}
                sx={{ bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}
              />
            ))}
          </Stack>
        </Paper>
      )}

      {suggestStatus && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
          {suggestStatus}
        </Typography>
      )}
    </Box>
  );
});

export default SkillsInput;
