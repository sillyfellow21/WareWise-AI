import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';

const SIZE = 132;
const STROKE = 12;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Circular gauge for the rescue rate: rescued ÷ (rescued + written off).
 * `rate` is 0..1, or null when nothing has been recorded yet.
 */
function RescueRing({ rate }) {
  const pct = rate == null ? 0 : Math.max(0, Math.min(1, rate));
  const offset = CIRCUMFERENCE * (1 - pct);

  return (
    <Box position="relative" width={SIZE} height={SIZE} flexShrink={0}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Rescue rate">
        <defs>
          <linearGradient id="ww-ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38d1f1" />
            <stop offset="100%" stopColor="#04bf0c" />
          </linearGradient>
        </defs>
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth={STROKE}
        />
        <circle
          className="ww-ring"
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="url(#ww-ring-gradient)"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          style={{ '--ww-ring-full': CIRCUMFERENCE }}
        />
      </svg>
      <Box
        position="absolute"
        sx={{ inset: 0 }}
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
      >
        <Typography variant="h3" fontWeight={700} color="#fff">
          {rate == null ? '–' : `${Math.round(pct * 100)}%`}
        </Typography>
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
          rescue rate
        </Typography>
      </Box>
    </Box>
  );
}

RescueRing.propTypes = {
  rate: PropTypes.number,
};

export default RescueRing;
