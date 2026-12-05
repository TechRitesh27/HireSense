import React from 'react';
import { Card, CardContent, Box, Typography } from '@mui/material';
import { tokens } from '../../theme/theme';

const PALETTE = ['#18181b', '#4f46e5', '#059669', '#d97706', '#dc2626', '#2563eb'];

/**
 * Reusable shadcn-styled SVG Donut Chart Card.
 * data: Array<{ label: string, value: number }>
 */
export function DonutChartCard({ title, subtitle, data = [], centerLabel = 'Total' }) {
  const filtered = data.filter((d) => d.value > 0);
  const total = filtered.reduce((acc, d) => acc + d.value, 0);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2.5 }}>
        <Typography variant="subtitle1" fontWeight={600}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            {subtitle}
          </Typography>
        )}

        {total === 0 ? (
          <Box sx={{ py: 5, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No data recorded yet.
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', mt: 1 }}>
            <Box sx={{ position: 'relative', width: 136, height: 136, flexShrink: 0 }}>
              <svg width="136" height="136" viewBox="0 0 136 136">
                <circle
                  cx="68"
                  cy="68"
                  r={radius}
                  fill="none"
                  stroke={tokens.muted}
                  strokeWidth="16"
                />
                {filtered.map((item, idx) => {
                  const pct = item.value / total;
                  const dash = pct * circumference;
                  const offset = -cumulative * circumference;
                  cumulative += pct;
                  return (
                    <circle
                      key={item.label}
                      cx="68"
                      cy="68"
                      r={radius}
                      fill="none"
                      stroke={PALETTE[idx % PALETTE.length]}
                      strokeWidth="16"
                      strokeDasharray={`${dash} ${circumference}`}
                      strokeDashoffset={offset}
                      transform="rotate(-90 68 68)"
                    />
                  );
                })}
              </svg>
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Typography variant="h6" fontWeight={700} sx={{ lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
                  {total}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6875rem' }}>
                  {centerLabel}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ flex: 1, minWidth: 160, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {filtered.map((item, idx) => {
                const pct = Math.round((item.value / total) * 100);
                return (
                  <Box
                    key={item.label}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: PALETTE[idx % PALETTE.length],
                          flexShrink: 0,
                        }}
                      />
                      <Typography variant="caption" noWrap sx={{ color: tokens.textPrimary, fontWeight: 500 }}>
                        {item.label}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {item.value} ({pct}%)
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Reusable shadcn-styled Horizontal Bar Chart Card.
 * data: Array<{ label: string, value: number }>
 */
export function BarChartCard({ title, subtitle, data = [], formatValue = (v) => v }) {
  const max = Math.max(...data.map((d) => d.value), 0);

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2.5 }}>
        <Typography variant="subtitle1" fontWeight={600}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            {subtitle}
          </Typography>
        )}

        {data.length === 0 || max === 0 ? (
          <Box sx={{ py: 5, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No data recorded yet.
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, mt: 1 }}>
            {data.map((item, idx) => {
              const widthPct = Math.max(Math.round((item.value / max) * 100), 4);
              return (
                <Box key={item.label}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="caption" fontWeight={500} sx={{ color: tokens.textPrimary }}>
                      {item.label}
                    </Typography>
                    <Typography variant="caption" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatValue(item.value)}
                    </Typography>
                  </Box>
                  <Box sx={{ width: '100%', height: 8, borderRadius: 4, bgcolor: tokens.muted, overflow: 'hidden' }}>
                    <Box
                      sx={{
                        width: `${widthPct}%`,
                        height: '100%',
                        borderRadius: 4,
                        bgcolor: PALETTE[idx % PALETTE.length],
                        transition: 'width 300ms ease',
                      }}
                    />
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
