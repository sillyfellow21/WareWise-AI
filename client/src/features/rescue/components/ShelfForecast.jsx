import PropTypes from 'prop-types';
import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { RISK, formatDays, money, units } from '../format';

/**
 * One bar per lot, scaled to the largest lot: the solid part is what normal
 * demand will sell before the date, the striped red part is what will still be
 * on the shelf when it expires.
 */
function ShelfForecast({ products }) {
  const theme = useTheme();
  const rows = products
    .flatMap((product) => product.lots.map((lot) => ({ ...lot, productName: product.name })))
    .sort((a, b) => a.daysToExpiry - b.daysToExpiry);
  const largest = Math.max(1, ...rows.map((row) => row.quantity));

  if (rows.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary" py={2}>
        Track a delivery to see its shelf forecast.
      </Typography>
    );
  }

  return (
    <Box display="grid" gridTemplateColumns="minmax(0, 1fr)" gap={1.5}>
      {rows.map((row, index) => {
        const width = (row.quantity / largest) * 100;
        const soldShare = row.quantity > 0 ? (row.projectedSold / row.quantity) * 100 : 0;
        const risk = RISK[row.riskLevel];
        return (
          <Box key={row.id}>
            <Box display="flex" justifyContent="space-between" alignItems="baseline" gap={1} mb={0.5}>
              <Typography variant="body2" fontWeight={600} noWrap sx={{ minWidth: 0 }}>
                {row.productName}{' '}
                <Typography component="span" variant="caption" color="text.secondary">
                  {row.lotCode} · {formatDays(row.daysToExpiry)}
                </Typography>
              </Typography>
              <Typography variant="caption" sx={{ color: risk.hex, fontWeight: 700, flexShrink: 0 }} noWrap>
                {row.atRiskUnits > 0 ? `${units(row.atRiskUnits)} left over` : 'sells through'}
              </Typography>
            </Box>
            <Tooltip
              arrow
              title={`${units(row.projectedSold)} will sell · ${units(row.atRiskUnits)} left over (${money(
                row.valueAtRisk,
              )})`}
            >
              <Box
                sx={{
                  height: 14,
                  borderRadius: '999px',
                  backgroundColor: theme.palette.mode === 'dark' ? 'rgba(157,165,180,0.14)' : '#eef1f7',
                  overflow: 'hidden',
                }}
              >
                <Box
                  className="ww-grow"
                  display="flex"
                  height="100%"
                  width={`${width}%`}
                  sx={{ borderRadius: '999px', overflow: 'hidden', animationDelay: `${index * 70}ms` }}
                >
                  <Box
                    width={`${soldShare}%`}
                    sx={{ background: 'linear-gradient(90deg, #2e5bdc, #38d1f1)' }}
                  />
                  {row.atRiskUnits > 0 && <Box className="ww-stripes" flex={1} />}
                </Box>
              </Box>
            </Tooltip>
          </Box>
        );
      })}
      <Box display="flex" flexWrap="wrap" gap={2} mt={0.5}>
        <Legend swatch="linear-gradient(90deg, #2e5bdc, #38d1f1)" label="sells before its date" />
        <Legend swatch="repeating-linear-gradient(-45deg, #ec4343 0 4px, #f47272 4px 8px)" label="left over at expiry" />
      </Box>
    </Box>
  );
}

function Legend({ swatch, label }) {
  return (
    <Box display="flex" alignItems="center" gap={0.75}>
      <Box width={14} height={8} borderRadius="999px" sx={{ background: swatch }} />
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
    </Box>
  );
}

Legend.propTypes = {
  swatch: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
};

ShelfForecast.propTypes = {
  products: PropTypes.arrayOf(
    PropTypes.shape({
      name: PropTypes.string.isRequired,
      lots: PropTypes.arrayOf(PropTypes.object).isRequired,
    }),
  ).isRequired,
};

export default ShelfForecast;
