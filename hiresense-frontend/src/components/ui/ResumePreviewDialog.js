import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  CircularProgress,
  Alert,
  IconButton,
} from '@mui/material';
import { Close, Download, OpenInNew, Description } from '@mui/icons-material';
import { getPublicResumeBlob } from '../../api/publicApi';
import { tokens } from '../../theme/theme';

function ResumePreviewDialog({ open, onClose, resumeUrl, fileName, localBlobUrl }) {
  const [srcUrl, setSrcUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const displayName = fileName || (resumeUrl ? resumeUrl.split('/').pop() : 'Resume');
  const lowerTarget = `${fileName || ''} ${resumeUrl || ''}`.toLowerCase();
  const isPdf = lowerTarget.includes('.pdf');
  const isExternalUrl = Boolean(resumeUrl && (resumeUrl.startsWith('http://') || resumeUrl.startsWith('https://')));

  useEffect(() => {
    if (!open) {
      setSrcUrl('');
      setError('');
      return;
    }

    if (localBlobUrl) {
      setSrcUrl(localBlobUrl);
      return;
    }

    if (isExternalUrl) {
      setSrcUrl(resumeUrl);
      return;
    }

    if (resumeUrl && (resumeUrl.startsWith('local://resumes/') || resumeUrl.startsWith('s3://resumes/'))) {
      const storedFilename = resumeUrl.replace(/^(local|s3):\/\/resumes\//, '');
      let active = true;
      let createdUrl = '';

      const load = async () => {
        setLoading(true);
        setError('');
        try {
          const res = await getPublicResumeBlob(storedFilename);
          if (!active) return;
          const mime = storedFilename.toLowerCase().endsWith('.pdf')
            ? 'application/pdf'
            : res.data?.type || 'application/octet-stream';
          const blob = new Blob([res.data], { type: mime });
          createdUrl = URL.createObjectURL(blob);
          setSrcUrl(createdUrl);
        } catch {
          if (active) {
            setError('Could not load resume preview. The file may have been removed.');
          }
        } finally {
          if (active) setLoading(false);
        }
      };
      load();

      return () => {
        active = false;
        if (createdUrl) {
          URL.revokeObjectURL(createdUrl);
        }
      };
    }
  }, [open, resumeUrl, localBlobUrl, isExternalUrl]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5 }}>
        <Typography variant="subtitle1" fontWeight={700} noWrap sx={{ pr: 2 }}>
          Resume Preview — {displayName}
        </Typography>
        <IconButton onClick={onClose} size="small" aria-label="Close preview">
          <Close fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ p: isPdf && srcUrl && !loading && !error ? 0 : 3 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : error ? (
          <Alert severity="error">{error}</Alert>
        ) : !srcUrl ? (
          <Alert severity="info">No resume file available to preview.</Alert>
        ) : isPdf ? (
          <Box sx={{ width: '100%', height: '70vh', bgcolor: '#525659' }}>
            <iframe
              src={srcUrl}
              title={`Preview of ${displayName}`}
              style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
            />
          </Box>
        ) : (
          <Box
            sx={{
              textAlign: 'center',
              py: 5,
              px: 3,
              borderRadius: 2,
              border: `1px dashed ${tokens.border}`,
              bgcolor: tokens.bg,
            }}
          >
            <Description sx={{ fontSize: 48, color: 'text.secondary', mb: 1.5 }} />
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              {displayName}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
              Inline browser preview is only supported for PDF files. You can download this file to view it locally.
            </Typography>
            <Button
              component="a"
              href={srcUrl}
              download={displayName}
              variant="contained"
              startIcon={<Download />}
            >
              Download Resume
            </Button>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        {srcUrl && !loading && !error && (
          <>
            <Button
              component="a"
              href={srcUrl}
              target="_blank"
              rel="noopener noreferrer"
              startIcon={<OpenInNew />}
            >
              Open in New Tab
            </Button>
            <Button
              component="a"
              href={srcUrl}
              download={displayName}
              startIcon={<Download />}
            >
              Download
            </Button>
          </>
        )}
        <Button onClick={onClose} variant="outlined">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ResumePreviewDialog;
