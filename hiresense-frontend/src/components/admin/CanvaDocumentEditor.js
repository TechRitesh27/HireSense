import React, { useRef, useState } from 'react';
import {
  Box, Button, Chip, Divider, IconButton, MenuItem, Paper, Stack,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import {
  Add, ContentCopy, DeleteOutline, FormatAlignCenter, FormatAlignLeft,
  FormatAlignRight, FormatBold, HorizontalRule, Image as ImageIcon,
  Layers, Title, TextFields, Draw, VerticalAlignCenter, ArrowUpward, ArrowDownward,
  TableChart, ViewColumn, FormatListBulleted, CheckBoxOutlineBlank,
} from '@mui/icons-material';

export const CANVAS_WIDTH = 794;
export const CANVAS_HEIGHT = 1123;

const MERGE_FIELDS = [
  '{{candidateName}}',
  '{{companyName}}',
  '{{roleTitle}}',
  '{{compensationCtc}}',
  '{{joiningDate}}',
  '{{workLocation}}',
  '{{reportingManager}}',
  '{{probationMonths}}',
  '{{offerExpiryDate}}',
];

export function buildDefaultCanvasFromBody(title, bodyText, logoData, docType = 'OFFER_LETTER') {
  const ts = Date.now();
  const isOfferOrJoining = docType === 'OFFER_LETTER' || docType === 'JOINING_LETTER';
  const isInternship = docType === 'INTERNSHIP_LETTER';
  const elements = [];
  let cursorY = 38;

  if (logoData) {
    elements.push({
      id: `el-logo-${ts}`,
      type: 'image',
      isHeader: true,
      x: 620,
      y: 30,
      width: 120,
      height: 52,
      imageData: logoData,
    });
  }

  elements.push({
    id: `el-company-${ts}`,
    type: 'heading',
    isHeader: true,
    x: 48,
    y: cursorY,
    width: 520,
    height: 32,
    text: '{{companyName}}',
    fontSize: 22,
    fontWeight: 'bold',
    color: '#18181b',
    align: 'left',
  });
  cursorY += 32;

  elements.push({
    id: `el-title-${ts}`,
    type: 'heading',
    isHeader: true,
    x: 48,
    y: cursorY,
    width: 520,
    height: 26,
    text: title || 'Offer Letter',
    fontSize: 15,
    fontWeight: 'bold',
    color: '#2563eb',
    align: 'left',
  });
  cursorY += 30;

  elements.push({
    id: `el-div-${ts}`,
    type: 'divider',
    isHeader: true,
    x: 48,
    y: cursorY,
    width: 698,
    height: 12,
    color: '#d4d4d8',
  });
  cursorY += 18;

  const page1Elements = [...elements];
  const pages = [{ id: `page-1-${ts}`, elements: page1Elements }];
  let currentPage = pages[0];

  const ensureSpace = (neededH) => {
    if (cursorY + neededH > 960) {
      currentPage = { id: `page-${pages.length + 1}-${ts}`, elements: [] };
      pages.push(currentPage);
      cursorY = 48;
    }
  };

  if (isOfferOrJoining || isInternship) {
    ensureSpace(112);
    currentPage.elements.push({
      id: `el-summary-${ts}`,
      type: 'columns',
      x: 48,
      y: cursorY,
      width: 698,
      height: 102,
      fontSize: 12,
      color: '#18181b',
      columns: [
        { title: 'Candidate & Location', content: '{{candidateName}}\nWork Location: {{workLocation}}' },
        { title: 'Role & Onboarding', content: 'Role: {{roleTitle}}\nJoining: {{joiningDate}} · Manager: {{reportingManager}}' },
      ],
    });
    cursorY += 116;
  }

  const blocks = (bodyText || '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  blocks.forEach((block, idx) => {
    const lineCount = Math.max(2, block.split('\n').length + Math.ceil(block.length / 85));
    const estHeight = Math.min(220, Math.max(44, lineCount * 19));
    ensureSpace(estHeight);
    currentPage.elements.push({
      id: `el-blk-${idx}-${ts}`,
      type: 'text',
      x: 48,
      y: cursorY,
      width: 698,
      height: estHeight,
      text: block,
      fontSize: 13,
      fontWeight: 'normal',
      color: '#18181b',
      align: 'left',
    });
    cursorY += estHeight + 10;
  });

  if (isOfferOrJoining) {
    ensureSpace(165);
    currentPage.elements.push({
      id: `el-ctc-table-${ts}`,
      type: 'table',
      x: 48,
      y: cursorY,
      width: 698,
      height: 152,
      fontSize: 12,
      borderColor: '#d4d4d8',
      headerBg: '#f4f4f5',
      rows: [
        ['Compensation Component', 'Details / Annual Allocation'],
        ['Fixed Base & Allowances', 'Standard payroll structure per company policy'],
        ['Performance & Variable Bonus', 'Eligible as per annual appraisal cycle'],
        ['Total Annual CTC', '{{compensationCtc}}'],
      ],
    });
    cursorY += 164;

    ensureSpace(115);
    currentPage.elements.push({
      id: `el-checklist-${ts}`,
      type: 'list',
      x: 48,
      y: cursorY,
      width: 698,
      height: 104,
      fontSize: 12,
      ordered: false,
      color: '#18181b',
      items: [
        'Signed electronic copy of this letter before {{offerExpiryDate}}',
        'Government-issued Photo ID, PAN / Tax ID, and address proof',
        'Academic certificates and previous relieving/experience letters (if applicable)',
      ],
    });
    cursorY += 116;
  }

  ensureSpace(125);
  cursorY = Math.max(cursorY + 12, 860);

  currentPage.elements.push({
    id: `el-sig-comp-${ts}`,
    type: 'signature',
    signerRole: 'COMPANY',
    x: 48,
    y: cursorY,
    width: 260,
    height: 100,
    text: 'AUTHORIZED COMPANY SIGNATORY',
    fontSize: 11,
    color: '#64748b',
  });

  currentPage.elements.push({
    id: `el-sig-cand-${ts}`,
    type: 'signature',
    signerRole: 'CANDIDATE',
    x: 486,
    y: cursorY,
    width: 260,
    height: 100,
    text: 'CANDIDATE ACCEPTANCE',
    fontSize: 11,
    color: '#64748b',
  });

  // Add subtle footer to every page
  pages.forEach((p, idx) => {
    p.elements.push({
      id: `el-footer-div-${idx}-${ts}`,
      type: 'divider',
      isFooter: true,
      x: 48,
      y: 1054,
      width: 698,
      height: 10,
      color: '#e4e4e7',
    });
    p.elements.push({
      id: `el-footer-txt-${idx}-${ts}`,
      type: 'text',
      isFooter: true,
      x: 48,
      y: 1068,
      width: 698,
      height: 26,
      text: `Confidential — {{companyName}} · Page ${idx + 1} of ${pages.length}`,
      fontSize: 10,
      fontWeight: 'normal',
      color: '#71717a',
      align: 'center',
    });
  });

  return { pages };
}

function resolveMergePreview(text, terms) {
  if (!text) return '';
  let out = text
    .replace(/\{\{candidateName\}\}/g, 'Ritesh Ukade')
    .replace(/\{\{companyName\}\}/g, 'HireFlow Corp')
    .replace(/\{\{roleTitle\}\}/g, terms?.roleTitle || 'Software Engineer')
    .replace(/\{\{compensationCtc\}\}/g, terms?.compensationCtc || 'INR 8,50,000')
    .replace(/\{\{joiningDate\}\}/g, terms?.joiningDate || '15 Jan 2027')
    .replace(/\{\{workLocation\}\}/g, terms?.workLocation || 'Pune (Hybrid)')
    .replace(/\{\{reportingManager\}\}/g, terms?.reportingManager || 'Engineering Manager')
    .replace(/\{\{probationMonths\}\}/g, terms?.probationMonths || '6')
    .replace(/\{\{offerExpiryDate\}\}/g, terms?.offerExpiryDate || '25 Dec 2026');
  if (terms) {
    Object.entries(terms).forEach(([k, v]) => {
      if (v) {
        out = out.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v);
      }
    });
  }
  return out;
}

export function extractDynamicFieldsFromCanvas(layout) {
  const found = new Set();
  const builtIn = new Set(['candidateName', 'candidateEmail', 'companyName']);
  const scanStr = (str) => {
    const matches = (str || '').match(/\{\{([a-zA-Z0-9_]+)\}\}/g) || [];
    matches.forEach((m) => {
      const key = m.slice(2, -2);
      if (!builtIn.has(key)) found.add(key);
    });
  };
  (layout?.pages || []).forEach((p) => {
    (p.elements || []).forEach((el) => {
      scanStr(el.text);
      (el.rows || []).forEach((r) => (r || []).forEach(scanStr));
      (el.columns || []).forEach((c) => { scanStr(c.title); scanStr(c.content); });
      (el.items || []).forEach(scanStr);
    });
  });
  return Array.from(found);
}

function CanvaDocumentEditor({ layout, onChange, previewMode, terms }) {
  const [pageIdx, setPageIdx] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [zoom, setZoom] = useState(0.68);
  const [customFieldInput, setCustomFieldInput] = useState('');
  const dragRef = useRef(null);

  const pages = layout?.pages?.length ? layout.pages : [{ id: 'page-1', elements: [] }];
  const safePageIdx = Math.min(pageIdx, pages.length - 1);
  const currentPage = pages[safePageIdx];
  const selectedEl = currentPage.elements.find((e) => e.id === selectedId) || null;

  const updateCurrentPageElements = (updater) => {
    const nextPages = pages.map((p, idx) =>
      idx === safePageIdx ? { ...p, elements: updater(p.elements) } : p
    );
    onChange({ ...layout, pages: nextPages });
  };

  const updateSelected = (patch) => {
    if (!selectedId) return;
    updateCurrentPageElements((els) => els.map((e) => (e.id === selectedId ? { ...e, ...patch } : e)));
  };

  const addElement = (el) => {
    const newEl = {
      id: `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      x: 64,
      y: 120,
      width: 340,
      height: 50,
      fontSize: 13,
      fontWeight: 'normal',
      color: '#18181b',
      align: 'left',
      ...el,
    };
    updateCurrentPageElements((els) => [...els, newEl]);
    setSelectedId(newEl.id);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      addElement({
        type: 'image',
        width: 140,
        height: 64,
        imageData: String(reader.result || ''),
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMouseDownMove = (e, el) => {
    if (previewMode) return;
    e.stopPropagation();
    setSelectedId(el.id);
    dragRef.current = {
      mode: 'move',
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
    };
  };

  const handleMouseDownResize = (e, el) => {
    if (previewMode) return;
    e.stopPropagation();
    dragRef.current = {
      mode: 'resize',
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origW: el.width,
      origH: el.height,
    };
  };

  const handleStageMouseMove = (e) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    const dx = Math.round((e.clientX - d.startX) / zoom);
    const dy = Math.round((e.clientY - d.startY) / zoom);
    if (d.mode === 'move') {
      updateCurrentPageElements((els) =>
        els.map((el) =>
          el.id === d.id
            ? {
                ...el,
                x: Math.max(0, Math.min(CANVAS_WIDTH - el.width, d.origX + dx)),
                y: Math.max(0, Math.min(CANVAS_HEIGHT - el.height, d.origY + dy)),
              }
            : el
        )
      );
    } else if (d.mode === 'resize') {
      updateCurrentPageElements((els) =>
        els.map((el) =>
          el.id === d.id
            ? {
                ...el,
                width: Math.max(40, Math.min(CANVAS_WIDTH - el.x, d.origW + dx)),
                height: Math.max(14, Math.min(CANVAS_HEIGHT - el.y, d.origH + dy)),
              }
            : el
        )
      );
    }
  };

  const handleStageMouseUp = () => {
    dragRef.current = null;
  };

  const handleAddPage = () => {
    const next = [...pages, { id: `page-${Date.now()}`, elements: [] }];
    onChange({ ...layout, pages: next });
    setPageIdx(next.length - 1);
    setSelectedId(null);
  };

  const handleDuplicatePage = () => {
    const cloned = {
      id: `page-${Date.now()}`,
      elements: currentPage.elements.map((el, i) => ({ ...el, id: `${el.id}-copy-${i}-${Date.now()}` })),
    };
    const next = [...pages];
    next.splice(safePageIdx + 1, 0, cloned);
    onChange({ ...layout, pages: next });
    setPageIdx(safePageIdx + 1);
    setSelectedId(null);
  };

  const handleDeletePage = () => {
    if (pages.length <= 1) return;
    const next = pages.filter((_, idx) => idx !== safePageIdx);
    onChange({ ...layout, pages: next });
    setPageIdx(Math.max(0, safePageIdx - 1));
    setSelectedId(null);
  };

  return (
    <Box
      sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '220px 1fr 270px' }, gap: 2, alignItems: 'start' }}
      onMouseMove={handleStageMouseMove}
      onMouseUp={handleStageMouseUp}
    >
      {/* Left: Elements & Pages */}
      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: 1 }}>
          HEADER &amp; FOOTER
        </Typography>
        <Stack spacing={0.75} sx={{ mb: 1.5 }}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              const now = Date.now();
              updateCurrentPageElements((els) => [
                ...els,
                {
                  id: `el-hdr-title-${now}`,
                  type: 'heading',
                  isHeader: true,
                  x: 48,
                  y: 26,
                  width: 520,
                  height: 30,
                  text: '{{companyName}} — Official Document',
                  fontSize: 15,
                  fontWeight: 'bold',
                  color: '#18181b',
                  align: 'left',
                },
                {
                  id: `el-hdr-div-${now}`,
                  type: 'divider',
                  isHeader: true,
                  x: 48,
                  y: 60,
                  width: 698,
                  height: 10,
                  color: '#d4d4d8',
                },
              ]);
            }}
          >
            + Page Header
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              const now = Date.now();
              updateCurrentPageElements((els) => [
                ...els,
                {
                  id: `el-ftr-div-${now}`,
                  type: 'divider',
                  isFooter: true,
                  x: 48,
                  y: 1054,
                  width: 698,
                  height: 10,
                  color: '#e4e4e7',
                },
                {
                  id: `el-ftr-txt-${now}`,
                  type: 'text',
                  isFooter: true,
                  x: 48,
                  y: 1068,
                  width: 698,
                  height: 26,
                  text: `Confidential — {{companyName}} · Page ${safePageIdx + 1} of ${pages.length}`,
                  fontSize: 10,
                  fontWeight: 'normal',
                  color: '#71717a',
                  align: 'center',
                },
              ]);
            }}
          >
            + Page Footer
          </Button>
          {pages.length > 1 && (
            <Button
              size="small"
              variant="text"
              onClick={() => {
                const hfElements = currentPage.elements.filter((el) => el.isHeader || el.isFooter);
                if (hfElements.length === 0) return;
                const nextPages = pages.map((p, idx) => {
                  if (idx === safePageIdx) return p;
                  const bodyOnly = p.elements.filter((el) => !el.isHeader && !el.isFooter);
                  const cloned = hfElements.map((el, i) => ({
                    ...el,
                    id: `el-hf-${idx}-${i}-${Date.now()}`,
                    text: el.isFooter && el.text
                      ? el.text.replace(/Page \d+ of \d+/g, `Page ${idx + 1} of ${pages.length}`)
                      : el.text,
                  }));
                  return { ...p, elements: [...bodyOnly, ...cloned] };
                });
                onChange({ ...layout, pages: nextPages });
              }}
            >
              Sync Header/Footer to All Pages
            </Button>
          )}
        </Stack>
        <Divider sx={{ my: 1.5 }} />
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: 1 }}>
          ADD ELEMENTS
        </Typography>
        <Stack spacing={0.75} sx={{ mb: 2 }}>
          <Button size="small" variant="outlined" startIcon={<Title />} onClick={() => addElement({ type: 'heading', text: 'Section Heading', fontSize: 18, fontWeight: 'bold', height: 34 })}>
            Heading
          </Button>
          <Button size="small" variant="outlined" startIcon={<TextFields />} onClick={() => addElement({ type: 'text', text: 'Double-click or edit text in inspector...', fontSize: 13, height: 64 })}>
            Text Block
          </Button>
          <Button component="label" size="small" variant="outlined" startIcon={<ImageIcon />}>
            Image / Logo
            <input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={handleImageUpload} />
          </Button>
          <Button size="small" variant="outlined" startIcon={<HorizontalRule />} onClick={() => addElement({ type: 'divider', width: 660, height: 14, color: '#d4d4d8' })}>
            Divider
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<TableChart />}
            onClick={() => addElement({
              type: 'table',
              width: 660,
              height: 150,
              fontSize: 12,
              borderColor: '#d4d4d8',
              headerBg: '#f4f4f5',
              rows: [
                ['Compensation Component', 'Annual Amount'],
                ['Base Salary', '{{compensationCtc}}'],
                ['Joining Bonus', 'As applicable'],
              ],
            })}
          >
            Table (CTC / Grid)
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ViewColumn />}
            onClick={() => addElement({
              type: 'columns',
              width: 660,
              height: 110,
              fontSize: 12,
              columns: [
                { title: 'Candidate Details', content: '{{candidateName}}\nLocation: {{workLocation}}' },
                { title: 'Offer Summary', content: 'Role: {{roleTitle}}\nJoining: {{joiningDate}}' },
              ],
            })}
          >
            2 Columns
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ViewColumn />}
            onClick={() => addElement({
              type: 'columns',
              width: 660,
              height: 110,
              fontSize: 12,
              columns: [
                { title: 'Column 1', content: 'Detail 1' },
                { title: 'Column 2', content: 'Detail 2' },
                { title: 'Column 3', content: 'Detail 3' },
              ],
            })}
          >
            3 Columns
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<FormatListBulleted />}
            onClick={() => addElement({
              type: 'list',
              width: 600,
              height: 105,
              fontSize: 13,
              ordered: false,
              items: [
                'Signed copy of this Offer Letter',
                'Government-issued Photo ID & PAN',
                'Academic & previous employment records',
              ],
            })}
          >
            Bullet List
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CheckBoxOutlineBlank />}
            onClick={() => addElement({
              type: 'box',
              width: 660,
              height: 76,
              fontSize: 12,
              bgColor: '#f8fafc',
              borderColor: '#cbd5e1',
              text: 'Important Note: Please sign and return this letter by {{offerExpiryDate}}.',
            })}
          >
            Callout Box
          </Button>
          <Button size="small" variant="outlined" startIcon={<Draw />} onClick={() => addElement({ type: 'signature', signerRole: 'COMPANY', width: 260, height: 100, text: 'AUTHORIZED COMPANY SIGNATORY', fontSize: 11, color: '#64748b' })}>
            Company Sign
          </Button>
          <Button size="small" variant="outlined" startIcon={<Draw />} onClick={() => addElement({ type: 'signature', signerRole: 'CANDIDATE', width: 260, height: 100, text: 'CANDIDATE ACCEPTANCE', fontSize: 11, color: '#64748b' })}>
            Candidate Sign
          </Button>
        </Stack>

        <Divider sx={{ my: 1.5 }} />
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: 1 }}>
          CREATE DYNAMIC FIELD
        </Typography>
        <Stack spacing={1} sx={{ mb: 1.5 }}>
          <TextField
            size="small"
            placeholder="e.g. joiningBonus"
            value={customFieldInput}
            onChange={(e) => setCustomFieldInput(e.target.value)}
            helperText="Creates {{fieldName}} on canvas"
          />
          <Button
            size="small"
            variant="contained"
            startIcon={<Add />}
            disabled={!customFieldInput.trim()}
            onClick={() => {
              const sanitized = customFieldInput.trim().replace(/[^a-zA-Z0-9_]/g, '');
              if (!sanitized) return;
              const token = `{{${sanitized}}}`;
              if (selectedEl && (selectedEl.type === 'text' || selectedEl.type === 'heading')) {
                updateSelected({ text: `${selectedEl.text || ''}${selectedEl.text ? ' ' : ''}${token}` });
              } else {
                addElement({ type: 'text', text: token, width: 220, height: 32, fontSize: 13, fontWeight: 'bold', color: '#2563eb' });
              }
              setCustomFieldInput('');
            }}
          >
            Add Dynamic Field
          </Button>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {MERGE_FIELDS.slice(0, 6).map((mf) => (
              <Chip
                key={mf}
                label={mf.replace(/[{}]/g, '')}
                size="small"
                variant="outlined"
                onClick={() => addElement({ type: 'text', text: mf, width: 200, height: 30, fontSize: 13, fontWeight: 'bold', color: '#2563eb' })}
                sx={{ fontSize: '0.68rem', cursor: 'pointer' }}
              />
            ))}
          </Box>
        </Stack>

        <Divider sx={{ my: 1.5 }} />
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: 'block', mb: 1 }}>
          PAGES ({pages.length})
        </Typography>
        <Stack spacing={0.75} sx={{ mb: 1 }}>
          {pages.map((p, idx) => (
            <Button
              key={p.id}
              size="small"
              variant={idx === safePageIdx ? 'contained' : 'outlined'}
              onClick={() => { setPageIdx(idx); setSelectedId(null); }}
              sx={{ justifyContent: 'space-between' }}
            >
              <span>Page {idx + 1}</span>
              <Typography variant="caption" sx={{ opacity: 0.8 }}>{p.elements.length} items</Typography>
            </Button>
          ))}
        </Stack>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Button size="small" startIcon={<Add />} onClick={handleAddPage} sx={{ flex: 1 }}>Page</Button>
          <Tooltip title="Duplicate Page">
            <IconButton size="small" onClick={handleDuplicatePage}><ContentCopy fontSize="small" /></IconButton>
          </Tooltip>
          <Tooltip title="Delete Page">
            <span>
              <IconButton size="small" color="error" disabled={pages.length <= 1} onClick={handleDeletePage}>
                <DeleteOutline fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Paper>

      {/* Center: Interactive A4 Canvas */}
      <Box sx={{ bgcolor: '#f4f4f5', borderRadius: 2, p: 2, overflow: 'auto', border: '1px solid #e4e4e7' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            A4 Page {safePageIdx + 1} of {pages.length} {previewMode ? '· Live Preview' : '· Drag to move, corner handle to resize'}
          </Typography>
          <TextField
            select
            size="small"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            sx={{ width: 100, bgcolor: '#ffffff' }}
          >
            <MenuItem value={0.55}>55%</MenuItem>
            <MenuItem value={0.68}>68%</MenuItem>
            <MenuItem value={0.85}>85%</MenuItem>
            <MenuItem value={1}>100%</MenuItem>
          </TextField>
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Box
            onClick={() => setSelectedId(null)}
            sx={{
              width: CANVAS_WIDTH * zoom,
              height: CANVAS_HEIGHT * zoom,
              position: 'relative',
              bgcolor: '#ffffff',
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
              overflow: 'hidden',
              userSelect: 'none',
            }}
          >
            <Box
              sx={{
                width: CANVAS_WIDTH,
                height: CANVAS_HEIGHT,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                position: 'relative',
              }}
            >
              {currentPage.elements.map((el) => {
                const isSelected = !previewMode && el.id === selectedId;
                const displayText = previewMode ? resolveMergePreview(el.text, terms) : el.text;
                return (
                  <Box
                    key={el.id}
                    onMouseDown={(e) => handleMouseDownMove(e, el)}
                    onClick={(e) => { e.stopPropagation(); if (!previewMode) setSelectedId(el.id); }}
                    sx={{
                      position: 'absolute',
                      left: el.x,
                      top: el.y,
                      width: el.width,
                      height: el.height,
                      cursor: previewMode ? 'default' : 'move',
                      outline: isSelected ? '2px solid #2563eb' : previewMode ? 'none' : '1px dashed transparent',
                      '&:hover': !previewMode && !isSelected ? { outline: '1px dashed #94a3b8' } : {},
                      boxSizing: 'border-box',
                      p: el.type === 'image' || el.type === 'divider' ? 0 : 0.5,
                    }}
                  >
                    {el.type === 'image' ? (
                      <img src={el.imageData} alt="Asset" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
                    ) : el.type === 'divider' ? (
                      <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center' }}>
                        <Box sx={{ width: '100%', height: 2, bgcolor: el.color || '#d4d4d8' }} />
                      </Box>
                    ) : el.type === 'table' ? (
                      <Box sx={{ width: '100%', height: '100%', overflow: 'hidden', border: `1px solid ${el.borderColor || '#d4d4d8'}` }}>
                        <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                          <tbody>
                            {(el.rows || []).map((row, rIdx) => (
                              <tr key={rIdx} style={{ backgroundColor: rIdx === 0 ? (el.headerBg || '#f4f4f5') : 'transparent' }}>
                                {(row || []).map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    style={{
                                      border: `1px solid ${el.borderColor || '#d4d4d8'}`,
                                      padding: '4px 6px',
                                      fontSize: el.fontSize || 12,
                                      fontWeight: rIdx === 0 ? 700 : 400,
                                      color: el.color || '#18181b',
                                      verticalAlign: 'top',
                                    }}
                                  >
                                    {previewMode ? resolveMergePreview(cell, terms) : cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </Box>
                    ) : el.type === 'columns' ? (
                      <Box sx={{ width: '100%', height: '100%', display: 'grid', gridTemplateColumns: `repeat(${(el.columns || []).length || 2}, 1fr)`, gap: 1.5, overflow: 'hidden' }}>
                        {(el.columns || []).map((col, idx) => (
                          <Box key={idx} sx={{ borderRight: idx < el.columns.length - 1 ? '1px dashed #e4e4e7' : 'none', pr: 1 }}>
                            {col.title && (
                              <Typography sx={{ fontSize: (el.fontSize || 12) + 1, fontWeight: 700, color: el.color || '#18181b', mb: 0.25 }}>
                                {previewMode ? resolveMergePreview(col.title, terms) : col.title}
                              </Typography>
                            )}
                            <Typography sx={{ fontSize: el.fontSize || 12, color: el.color || '#18181b', whiteSpace: 'pre-line', lineHeight: 1.4 }}>
                              {previewMode ? resolveMergePreview(col.content, terms) : col.content}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    ) : el.type === 'list' ? (
                      <Box sx={{ width: '100%', height: '100%', overflow: 'hidden', pl: 2 }}>
                        {(el.items || []).map((item, idx) => (
                          <Typography key={idx} sx={{ fontSize: el.fontSize || 13, color: el.color || '#18181b', lineHeight: 1.45 }}>
                            {el.ordered ? `${idx + 1}. ` : '• '}
                            {previewMode ? resolveMergePreview(item, terms) : item}
                          </Typography>
                        ))}
                      </Box>
                    ) : el.type === 'box' ? (
                      <Box
                        sx={{
                          width: '100%',
                          height: '100%',
                          bgcolor: el.bgColor || '#f8fafc',
                          border: `1px solid ${el.borderColor || '#cbd5e1'}`,
                          borderRadius: 1,
                          p: 1,
                          overflow: 'hidden',
                        }}
                      >
                        <Typography sx={{ fontSize: el.fontSize || 12, color: el.color || '#18181b', textAlign: el.align || 'left', whiteSpace: 'pre-line' }}>
                          {displayText}
                        </Typography>
                      </Box>
                    ) : el.type === 'signature' ? (
                      <Box sx={{ width: '100%', height: '100%', border: '1px dashed #cbd5e1', borderRadius: 1, p: 1, bgcolor: '#fafafa' }}>
                        <Typography sx={{ fontSize: el.fontSize || 11, fontWeight: 700, color: el.color || '#64748b' }}>
                          {el.text}
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: '#94a3b8', mt: 2 }}>
                          ({el.signerRole === 'CANDIDATE' ? 'Candidate E-Signature' : 'Company E-Signature'})
                        </Typography>
                      </Box>
                    ) : (
                      <Typography
                        sx={{
                          fontSize: el.fontSize || 13,
                          fontWeight: el.fontWeight || 'normal',
                          color: el.color || '#18181b',
                          textAlign: el.align || 'left',
                          whiteSpace: 'pre-line',
                          lineHeight: 1.45,
                          overflow: 'hidden',
                          height: '100%',
                        }}
                      >
                        {displayText}
                      </Typography>
                    )}

                    {isSelected && (
                      <Box
                        onMouseDown={(e) => handleMouseDownResize(e, el)}
                        sx={{
                          position: 'absolute',
                          right: -5,
                          bottom: -5,
                          width: 11,
                          height: 11,
                          bgcolor: '#2563eb',
                          border: '1.5px solid #ffffff',
                          borderRadius: '2px',
                          cursor: 'nwse-resize',
                        }}
                      />
                    )}
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Right: Properties Inspector */}
      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <Layers fontSize="small" color="action" />
          <Typography variant="caption" color="text.secondary" fontWeight={700}>
            PROPERTIES
          </Typography>
        </Box>

        {!selectedEl ? (
          <Typography variant="body2" color="text.secondary">
            Click any element on the A4 page to resize, align, style, or edit its text.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            <Typography variant="caption" fontWeight={600}>
              Type: {selectedEl.type.toUpperCase()}
            </Typography>

            {/* Quick Page Alignment */}
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                Align on Page
              </Typography>
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                <Tooltip title="Align Left on Page">
                  <IconButton size="small" onClick={() => updateSelected({ x: 48 })}><FormatAlignLeft fontSize="small" /></IconButton>
                </Tooltip>
                <Tooltip title="Center Horizontally on Page">
                  <IconButton size="small" onClick={() => updateSelected({ x: Math.round((CANVAS_WIDTH - selectedEl.width) / 2) })}>
                    <FormatAlignCenter fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Align Right on Page">
                  <IconButton size="small" onClick={() => updateSelected({ x: CANVAS_WIDTH - selectedEl.width - 48 })}>
                    <FormatAlignRight fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Center Vertically on Page">
                  <IconButton size="small" onClick={() => updateSelected({ y: Math.round((CANVAS_HEIGHT - selectedEl.height) / 2) })}>
                    <VerticalAlignCenter fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>

            {/* Position & Size */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <TextField label="X" type="number" size="small" value={selectedEl.x} onChange={(e) => updateSelected({ x: Number(e.target.value) })} />
              <TextField label="Y" type="number" size="small" value={selectedEl.y} onChange={(e) => updateSelected({ y: Number(e.target.value) })} />
              <TextField label="Width" type="number" size="small" value={selectedEl.width} onChange={(e) => updateSelected({ width: Math.max(30, Number(e.target.value)) })} />
              <TextField label="Height" type="number" size="small" value={selectedEl.height} onChange={(e) => updateSelected({ height: Math.max(12, Number(e.target.value)) })} />
            </Box>

            {(selectedEl.type === 'text' || selectedEl.type === 'heading' || selectedEl.type === 'signature' || selectedEl.type === 'box') && (
              <>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <TextField
                    label="Font Size"
                    type="number"
                    size="small"
                    value={selectedEl.fontSize || 13}
                    onChange={(e) => updateSelected({ fontSize: Math.max(8, Math.min(48, Number(e.target.value))) })}
                    sx={{ width: 95 }}
                  />
                  <TextField
                    label="Color"
                    type="color"
                    size="small"
                    value={selectedEl.color || '#18181b'}
                    onChange={(e) => updateSelected({ color: e.target.value })}
                    sx={{ width: 70 }}
                  />
                  <IconButton
                    size="small"
                    color={selectedEl.fontWeight === 'bold' ? 'primary' : 'default'}
                    onClick={() => updateSelected({ fontWeight: selectedEl.fontWeight === 'bold' ? 'normal' : 'bold' })}
                  >
                    <FormatBold fontSize="small" />
                  </IconButton>
                </Box>

                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={selectedEl.align || 'left'}
                  onChange={(_, v) => { if (v) updateSelected({ align: v }); }}
                >
                  <ToggleButton value="left"><FormatAlignLeft fontSize="small" /></ToggleButton>
                  <ToggleButton value="center"><FormatAlignCenter fontSize="small" /></ToggleButton>
                  <ToggleButton value="right"><FormatAlignRight fontSize="small" /></ToggleButton>
                </ToggleButtonGroup>

                <TextField
                  label="Text Content"
                  size="small"
                  fullWidth
                  multiline
                  minRows={3}
                  value={selectedEl.text || ''}
                  onChange={(e) => updateSelected({ text: e.target.value })}
                />

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                    Insert Dynamic Field
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {MERGE_FIELDS.map((mf) => (
                      <Chip
                        key={mf}
                        label={mf}
                        size="small"
                        variant="outlined"
                        onClick={() => updateSelected({ text: `${selectedEl.text || ''}${selectedEl.text ? ' ' : ''}${mf}` })}
                        sx={{ fontSize: '0.68rem', cursor: 'pointer' }}
                      />
                    ))}
                  </Box>
                </Box>
              </>
            )}

            {selectedEl.type === 'box' && (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField
                  label="Background"
                  type="color"
                  size="small"
                  value={selectedEl.bgColor || '#f8fafc'}
                  onChange={(e) => updateSelected({ bgColor: e.target.value })}
                  sx={{ flex: 1 }}
                />
                <TextField
                  label="Border"
                  type="color"
                  size="small"
                  value={selectedEl.borderColor || '#cbd5e1'}
                  onChange={(e) => updateSelected({ borderColor: e.target.value })}
                  sx={{ flex: 1 }}
                />
              </Box>
            )}

            {selectedEl.type === 'table' && (
              <Stack spacing={1}>
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      const cols = selectedEl.rows?.[0]?.length || 2;
                      updateSelected({ rows: [...(selectedEl.rows || []), Array(cols).fill('Cell')] });
                    }}
                  >
                    + Row
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={(selectedEl.rows?.length || 0) <= 1}
                    onClick={() => updateSelected({ rows: selectedEl.rows.slice(0, -1) })}
                  >
                    - Row
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => updateSelected({ rows: (selectedEl.rows || []).map((r) => [...r, 'Col']) })}
                  >
                    + Col
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={(selectedEl.rows?.[0]?.length || 0) <= 1}
                    onClick={() => updateSelected({ rows: (selectedEl.rows || []).map((r) => r.slice(0, -1)) })}
                  >
                    - Col
                  </Button>
                </Box>
                <Box sx={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  {(selectedEl.rows || []).map((row, rIdx) => (
                    <Box key={rIdx} sx={{ display: 'grid', gridTemplateColumns: `repeat(${row.length}, 1fr)`, gap: 0.5 }}>
                      {row.map((cell, cIdx) => (
                        <TextField
                          key={cIdx}
                          size="small"
                          value={cell}
                          onChange={(e) => {
                            const nextRows = selectedEl.rows.map((r, ri) =>
                              ri === rIdx ? r.map((c, ci) => (ci === cIdx ? e.target.value : c)) : r
                            );
                            updateSelected({ rows: nextRows });
                          }}
                        />
                      ))}
                    </Box>
                  ))}
                </Box>
              </Stack>
            )}

            {selectedEl.type === 'columns' && (
              <Stack spacing={1.25}>
                {(selectedEl.columns || []).map((col, idx) => (
                  <Box key={idx} sx={{ p: 1, border: '1px solid #e4e4e7', borderRadius: 1 }}>
                    <TextField
                      size="small"
                      fullWidth
                      label={`Col ${idx + 1} Title`}
                      value={col.title || ''}
                      onChange={(e) => {
                        const next = selectedEl.columns.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c));
                        updateSelected({ columns: next });
                      }}
                      sx={{ mb: 0.75 }}
                    />
                    <TextField
                      size="small"
                      fullWidth
                      multiline
                      minRows={2}
                      label={`Col ${idx + 1} Content`}
                      value={col.content || ''}
                      onChange={(e) => {
                        const next = selectedEl.columns.map((c, i) => (i === idx ? { ...c, content: e.target.value } : c));
                        updateSelected({ columns: next });
                      }}
                    />
                  </Box>
                ))}
              </Stack>
            )}

            {selectedEl.type === 'list' && (
              <Stack spacing={1}>
                <Box sx={{ display: 'flex', gap: 0.75 }}>
                  <Button size="small" variant={!selectedEl.ordered ? 'contained' : 'outlined'} onClick={() => updateSelected({ ordered: false })}>
                    Bullets
                  </Button>
                  <Button size="small" variant={selectedEl.ordered ? 'contained' : 'outlined'} onClick={() => updateSelected({ ordered: true })}>
                    Numbered
                  </Button>
                  <Button size="small" variant="outlined" onClick={() => updateSelected({ items: [...(selectedEl.items || []), 'New item'] })}>
                    + Item
                  </Button>
                </Box>
                {(selectedEl.items || []).map((item, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                    <TextField
                      size="small"
                      fullWidth
                      value={item}
                      onChange={(e) => {
                        const next = selectedEl.items.map((it, i) => (i === idx ? e.target.value : it));
                        updateSelected({ items: next });
                      }}
                    />
                    <IconButton
                      size="small"
                      color="error"
                      disabled={(selectedEl.items?.length || 0) <= 1}
                      onClick={() => updateSelected({ items: selectedEl.items.filter((_, i) => i !== idx) })}
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
              </Stack>
            )}

            <Divider />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Tooltip title="Bring Forward">
                  <IconButton
                    size="small"
                    onClick={() => updateCurrentPageElements((els) => {
                      const idx = els.findIndex((e) => e.id === selectedId);
                      if (idx < 0 || idx === els.length - 1) return els;
                      const copy = [...els];
                      const [item] = copy.splice(idx, 1);
                      copy.splice(idx + 1, 0, item);
                      return copy;
                    })}
                  >
                    <ArrowUpward fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Send Backward">
                  <IconButton
                    size="small"
                    onClick={() => updateCurrentPageElements((els) => {
                      const idx = els.findIndex((e) => e.id === selectedId);
                      if (idx <= 0) return els;
                      const copy = [...els];
                      const [item] = copy.splice(idx, 1);
                      copy.splice(idx - 1, 0, item);
                      return copy;
                    })}
                  >
                    <ArrowDownward fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
              <Button
                size="small"
                color="error"
                startIcon={<DeleteOutline />}
                onClick={() => {
                  updateCurrentPageElements((els) => els.filter((e) => e.id !== selectedId));
                  setSelectedId(null);
                }}
              >
                Remove
              </Button>
            </Box>
          </Stack>
        )}
      </Paper>
    </Box>
  );
}

export default CanvaDocumentEditor;
