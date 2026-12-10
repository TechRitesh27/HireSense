import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { UploadFile } from '@mui/icons-material';

/**
 * Reusable HTML5 Canvas + Typed + Image Upload E-Signature capture component.
 * Calls onChange(base64PngDataUrl) whenever the signature changes (or '' when cleared).
 */
function SignaturePad({ value, onChange, defaultTypedName = '' }) {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState('draw'); // 'draw' | 'type' | 'upload'
  const [typedName, setTypedName] = useState(defaultTypedName);
  const [uploadedPreview, setUploadedPreview] = useState('');
  const [drawing, setDrawing] = useState(false);

  useEffect(() => {
    if (defaultTypedName && !typedName) {
      setTypedName(defaultTypedName);
    }
  }, [defaultTypedName, typedName]);

  const emitCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange(canvas.toDataURL('image/png'));
  };

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setDrawing(true);
  };

  const moveDraw = (e) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawing) return;
    setDrawing(false);
    emitCanvas();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange('');
  };

  const renderTypedSignature = (text) => {
    setTypedName(text);
    const clean = text.trim();
    if (!clean) {
      onChange('');
      return;
    }
    const offscreen = document.createElement('canvas');
    offscreen.width = 420;
    offscreen.height = 120;
    const ctx = offscreen.getContext('2d');
    ctx.fillStyle = '#18181b';
    ctx.font = 'italic 36px Georgia, "Times New Roman", serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, 16, 62);
    onChange(offscreen.toDataURL('image/png'));
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const offscreen = document.createElement('canvas');
        offscreen.width = 420;
        offscreen.height = 120;
        const ctx = offscreen.getContext('2d');
        const scale = Math.min(400 / img.width, 108 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (420 - w) / 2, (120 - h) / 2, w, h);
        const pngUrl = offscreen.toDataURL('image/png');
        setUploadedPreview(pngUrl);
        onChange(pngUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <Box sx={{ border: '1px solid #e4e4e7', borderRadius: 2, p: 1.5, bgcolor: '#fafafa' }}>
      <Tabs
        value={mode}
        onChange={(_, v) => {
          setMode(v);
          if (v === 'type' && typedName.trim()) {
            renderTypedSignature(typedName);
          } else if (v === 'upload' && uploadedPreview) {
            onChange(uploadedPreview);
          } else {
            onChange('');
          }
        }}
        sx={{ minHeight: 34, mb: 1.5, '& .MuiTab-root': { minHeight: 34, py: 0.5, textTransform: 'none' } }}
      >
        <Tab value="draw" label="Draw Signature" />
        <Tab value="type" label="Type Signature" />
        <Tab value="upload" label="Upload Image" />
      </Tabs>

      {mode === 'draw' ? (
        <Stack spacing={1}>
          <Box sx={{ bgcolor: '#ffffff', border: '1px dashed #cbd5e1', borderRadius: 1.5, overflow: 'hidden' }}>
            <canvas
              ref={canvasRef}
              width={420}
              height={120}
              style={{ width: '100%', height: 120, display: 'block', touchAction: 'none', cursor: 'crosshair' }}
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={moveDraw}
              onTouchEnd={endDraw}
            />
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              {value ? 'Signature captured' : 'Sign inside the box above'}
            </Typography>
            <Button size="small" onClick={clearCanvas}>Clear</Button>
          </Box>
        </Stack>
      ) : mode === 'type' ? (
        <Stack spacing={1}>
          <TextField
            size="small"
            fullWidth
            label="Full Name for Signature"
            value={typedName}
            onChange={(e) => renderTypedSignature(e.target.value)}
            placeholder="Type your full name"
          />
          {typedName.trim() && (
            <Box sx={{ p: 1.5, bgcolor: '#ffffff', border: '1px dashed #cbd5e1', borderRadius: 1.5 }}>
              <Typography sx={{ fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic', fontSize: 26, color: '#18181b' }}>
                {typedName}
              </Typography>
            </Box>
          )}
        </Stack>
      ) : (
        <Stack spacing={1.25}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Button component="label" size="small" variant="outlined" startIcon={<UploadFile fontSize="small" />}>
              {uploadedPreview ? 'Change Signature Image' : 'Upload Signature (PNG / JPG)'}
              <input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={handleImageUpload} />
            </Button>
            {uploadedPreview && (
              <Button
                size="small"
                color="error"
                onClick={() => {
                  setUploadedPreview('');
                  onChange('');
                }}
              >
                Remove
              </Button>
            )}
          </Box>
          {uploadedPreview && (
            <Box sx={{ p: 1.5, bgcolor: '#ffffff', border: '1px dashed #cbd5e1', borderRadius: 1.5, textAlign: 'center' }}>
              <img src={uploadedPreview} alt="Uploaded signature" style={{ maxHeight: 80, maxWidth: '100%', objectFit: 'contain' }} />
            </Box>
          )}
        </Stack>
      )}
    </Box>
  );
}

export default SignaturePad;
