import React, { useEffect, useRef, useState } from 'react';
import {
  Box, Divider, FormHelperText, IconButton, MenuItem, Popover,
  Select, Stack, Tooltip, Typography,
} from '@mui/material';
import {
  FormatBold, FormatItalic, FormatUnderlined, FormatListBulleted,
  FormatListNumbered, FormatClear, BorderColor, FormatColorText,
} from '@mui/icons-material';
import { sanitizeRichTextHtml, toEditorHtml } from '../../utils/richText';

const HIGHLIGHT_COLORS = [
  { label: 'Yellow highlight', value: '#fef08a' },
  { label: 'Blue highlight', value: '#bfdbfe' },
  { label: 'Green highlight', value: '#bbf7d0' },
  { label: 'Pink highlight', value: '#fbcfe8' },
  { label: 'Clear highlight', value: 'transparent' },
];

const TEXT_COLORS = [
  { label: 'Default', value: '#18181b' },
  { label: 'Blue', value: '#1d4ed8' },
  { label: 'Green', value: '#15803d' },
  { label: 'Amber', value: '#b45309' },
  { label: 'Red', value: '#b91c1c' },
  { label: 'Gray', value: '#52525b' },
];

const SIZE_OPTIONS = [
  { label: 'Small', value: '2' },
  { label: 'Normal', value: '3' },
  { label: 'Large', value: '4' },
  { label: 'Heading', value: '5' },
  { label: 'Title', value: '6' },
];

function RichTextEditor({
  label,
  value = '',
  onChange,
  placeholder = 'Write here...',
  minHeight = 170,
  error = false,
  helperText = '',
  required = false,
}) {
  const editorRef = useRef(null);
  const lastEmittedRef = useRef('');
  const savedRangeRef = useRef(null);
  const [fontSize, setFontSize] = useState('3');
  const [highlightAnchor, setHighlightAnchor] = useState(null);
  const [colorAnchor, setColorAnchor] = useState(null);
  const [focused, setFocused] = useState(false);

  // Sync external value changes (e.g. reset or opening Edit dialog) without resetting cursor while typing
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;
    const html = toEditorHtml(value);
    if (el.innerHTML !== html) {
      el.innerHTML = html;
      lastEmittedRef.current = html;
    }
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const clean = sanitizeRichTextHtml(el.innerHTML);
    lastEmittedRef.current = el.innerHTML;
    if (onChange) onChange(clean);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const exec = (command, arg = null) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      if (sel && (!sel.rangeCount || !el.contains(sel.anchorNode))) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
    }
    try {
      document.execCommand('styleWithCSS', false, true);
    } catch {
      // Ignore if unsupported by browser
    }
    document.execCommand(command, false, arg);
    saveSelection();
    emitChange();
  };

  const applyHighlight = (color) => {
    restoreSelection();
    try {
      document.execCommand('styleWithCSS', false, true);
      if (!document.execCommand('hiliteColor', false, color)) {
        document.execCommand('backColor', false, color);
      }
    } catch {
      document.execCommand('backColor', false, color);
    }
    setHighlightAnchor(null);
    emitChange();
  };

  const applyTextColor = (color) => {
    restoreSelection();
    try {
      document.execCommand('styleWithCSS', false, true);
    } catch {
      // Ignore
    }
    document.execCommand('foreColor', false, color);
    setColorAnchor(null);
    emitChange();
  };

  const handleSizeChange = (e) => {
    const next = e.target.value;
    setFontSize(next);
    restoreSelection();
    document.execCommand('fontSize', false, next);
    saveSelection();
    emitChange();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const html = e.clipboardData?.getData('text/html');
    const text = e.clipboardData?.getData('text/plain') || '';
    const toInsert = html ? sanitizeRichTextHtml(html) : toEditorHtml(text);
    if (document.queryCommandSupported?.('insertHTML')) {
      document.execCommand('insertHTML', false, toInsert);
    } else {
      document.execCommand('insertText', false, text);
    }
    emitChange();
  };

  const keepFocus = (e) => {
    saveSelection();
    e.preventDefault();
  };

  const isEmpty = !value || !value.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim();

  return (
    <Box>
      {label && (
        <Typography
          variant="caption"
          fontWeight={600}
          color={error ? 'error.main' : 'text.secondary'}
          sx={{ display: 'block', mb: 0.75 }}
        >
          {label}{required ? ' *' : ''}
        </Typography>
      )}
      <Box
        sx={{
          border: '1px solid',
          borderColor: error ? 'error.main' : focused ? 'primary.main' : 'rgba(0, 0, 0, 0.23)',
          borderRadius: 1.5,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          boxShadow: focused && !error ? '0 0 0 1px rgba(25, 118, 210, 0.35)' : 'none',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        {/* Formatting Toolbar */}
        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
          sx={{
            px: 1,
            py: 0.5,
            bgcolor: 'grey.50',
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Tooltip title="Text size">
            <Select
              size="small"
              value={fontSize}
              onOpen={saveSelection}
              onChange={handleSizeChange}
              inputProps={{ 'aria-label': 'Text size' }}
              sx={{
                height: 28,
                fontSize: '0.8rem',
                minWidth: 96,
                bgcolor: 'background.paper',
                '& .MuiSelect-select': { py: 0.25, px: 1 },
              }}
            >
              {SIZE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: '0.85rem' }}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </Tooltip>

          <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

          <Tooltip title="Bold (Ctrl+B)">
            <IconButton size="small" aria-label="Bold" onMouseDown={keepFocus} onClick={() => exec('bold')}>
              <FormatBold fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Italic (Ctrl+I)">
            <IconButton size="small" aria-label="Italic" onMouseDown={keepFocus} onClick={() => exec('italic')}>
              <FormatItalic fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Underline (Ctrl+U)">
            <IconButton size="small" aria-label="Underline" onMouseDown={keepFocus} onClick={() => exec('underline')}>
              <FormatUnderlined fontSize="small" />
            </IconButton>
          </Tooltip>

          <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

          <Tooltip title="Highlight text">
            <IconButton
              size="small"
              aria-label="Highlight text"
              onMouseDown={(e) => {
                saveSelection();
                e.preventDefault();
              }}
              onClick={(e) => setHighlightAnchor(e.currentTarget)}
            >
              <BorderColor fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Text color">
            <IconButton
              size="small"
              aria-label="Text color"
              onMouseDown={(e) => {
                saveSelection();
                e.preventDefault();
              }}
              onClick={(e) => setColorAnchor(e.currentTarget)}
            >
              <FormatColorText fontSize="small" />
            </IconButton>
          </Tooltip>

          <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

          <Tooltip title="Bullet key points">
            <IconButton size="small" aria-label="Bullet list" onMouseDown={keepFocus} onClick={() => exec('insertUnorderedList')}>
              <FormatListBulleted fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Numbered key points">
            <IconButton size="small" aria-label="Numbered list" onMouseDown={keepFocus} onClick={() => exec('insertOrderedList')}>
              <FormatListNumbered fontSize="small" />
            </IconButton>
          </Tooltip>

          <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

          <Tooltip title="Clear formatting">
            <IconButton size="small" aria-label="Clear formatting" onMouseDown={keepFocus} onClick={() => exec('removeFormat')}>
              <FormatClear fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>

        {/* Editable Area */}
        <Box sx={{ position: 'relative' }}>
          {isEmpty && !focused && (
            <Typography
              variant="body2"
              color="text.disabled"
              sx={{
                position: 'absolute',
                top: 12,
                left: 14,
                right: 14,
                pointerEvents: 'none',
                userSelect: 'none',
              }}
            >
              {placeholder}
            </Typography>
          )}
          <Box
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label={label || 'Job Description'}
            onInput={emitChange}
            onBlur={() => {
              setFocused(false);
              saveSelection();
              emitChange();
            }}
            onFocus={() => setFocused(true)}
            onMouseUp={saveSelection}
            onKeyUp={saveSelection}
            onPaste={handlePaste}
            sx={{
              minHeight,
              maxHeight: 420,
              overflowY: 'auto',
              px: 1.75,
              py: 1.5,
              outline: 'none',
              fontSize: '0.92rem',
              lineHeight: 1.6,
              color: 'text.primary',
              '& p': { my: 0.5 },
              '& h1, & h2, & h3, & h4': { mt: 1, mb: 0.5, fontWeight: 700, lineHeight: 1.3 },
              '& ul, & ol': { pl: 3, my: 0.75 },
              '& li': { mb: 0.35 },
              '& mark': { px: 0.35, borderRadius: 0.5 },
            }}
          />
        </Box>
      </Box>

      {helperText && (
        <FormHelperText error={error} sx={{ mx: 1.5, mt: 0.5 }}>
          {helperText}
        </FormHelperText>
      )}

      {/* Highlight color picker */}
      <Popover
        open={Boolean(highlightAnchor)}
        anchorEl={highlightAnchor}
        onClose={() => setHighlightAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Stack direction="row" spacing={0.75} sx={{ p: 1 }} alignItems="center">
          <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>Highlight:</Typography>
          {HIGHLIGHT_COLORS.map((c) => (
            <Tooltip key={c.label} title={c.label}>
              <Box
                component="button"
                type="button"
                aria-label={c.label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyHighlight(c.value)}
                sx={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: '1px solid rgba(0,0,0,0.25)',
                  bgcolor: c.value === 'transparent' ? '#ffffff' : c.value,
                  cursor: 'pointer',
                  position: 'relative',
                  p: 0,
                  '&:hover': { transform: 'scale(1.12)' },
                  ...(c.value === 'transparent' && {
                    backgroundImage: 'linear-gradient(135deg, transparent 45%, #ef4444 45%, #ef4444 55%, transparent 55%)',
                  }),
                }}
              />
            </Tooltip>
          ))}
        </Stack>
      </Popover>

      {/* Text color picker */}
      <Popover
        open={Boolean(colorAnchor)}
        anchorEl={colorAnchor}
        onClose={() => setColorAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Stack direction="row" spacing={0.75} sx={{ p: 1 }} alignItems="center">
          <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>Color:</Typography>
          {TEXT_COLORS.map((c) => (
            <Tooltip key={c.label} title={c.label}>
              <Box
                component="button"
                type="button"
                aria-label={c.label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyTextColor(c.value)}
                sx={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: '1px solid rgba(0,0,0,0.25)',
                  bgcolor: c.value,
                  cursor: 'pointer',
                  p: 0,
                  '&:hover': { transform: 'scale(1.12)' },
                }}
              />
            </Tooltip>
          ))}
        </Stack>
      </Popover>
    </Box>
  );
}

export default RichTextEditor;
