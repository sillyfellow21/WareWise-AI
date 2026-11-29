import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from '@mui/material';
import Navbar from '../navbar';
import WidgetWrapper from '../../components/WidgetWrapper';
import { apiUrl } from '../../config/api';
import { ACTION_LABELS, RISK, formatDays, money, units } from '../../features/rescue/format';
import AnimatedNumber from '../../features/rescue/components/AnimatedNumber';
import RescueRing from '../../features/rescue/components/RescueRing';
import ShelfForecast from '../../features/rescue/components/ShelfForecast';
import ActionDialog from '../../features/rescue/components/ActionDialog';
import AddLotForm from '../../features/rescue/components/AddLotForm';
import DemandEditor from '../../features/rescue/components/DemandEditor';

const round = (value) => units(Math.round(value));

function HeroStat({ label, value, format, hint, accent }) {
  return (
    <Box className="ww-glass" sx={{ p: { xs: 1.5, md: 2 }, flex: '1 1 140px', minWidth: 0 }}>
      <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.72)' }}>
        {label}
      </Typography>
      <Typography
        variant="h2"
        fontWeight={700}
        sx={{ color: accent ?? '#fff', lineHeight: 1.1, my: 0.5, fontSize: { xs: 22, md: 32 } }}
      >
        <AnimatedNumber value={value} format={format} />
      </Typography>
      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
        {hint}
      </Typography>
    </Box>
  );
}

HeroStat.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.number,
  format: PropTypes.func.isRequired,
  hint: PropTypes.string,
  accent: PropTypes.string,
};

function SectionTitle({ overline, title }) {
  return (
    <Box mb={1.5}>
      <Typography variant="overline" color="primary">
        {overline}
      </Typography>
      <Typography variant="h4" fontWeight={700}>
        {title}
      </Typography>
    </Box>
  );
}

SectionTitle.propTypes = {
  overline: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
};

const ACTION_ICON = { markdown: '🏷️', donate: '🤝', remove: '🗑️', none: '✅' };

function Priorities({ items, onAct }) {
  if (items.length === 0) {
    return (
      <Box py={2} textAlign="center">
        <Typography fontSize="2rem">🎉</Typography>
        <Typography variant="body2" color="text.secondary">
          Nothing at risk. Every tracked lot sells through before its date.
        </Typography>
      </Box>
    );
  }
  return (
    <Box display="grid" gridTemplateColumns="minmax(0, 1fr)" gap={1.25}>
      {items.map(({ lot, product }) => {
        const risk = RISK[lot.riskLevel];
        const urgent = lot.riskLevel === 'urgent' || lot.riskLevel === 'expired';
        return (
          <Box
            key={lot.id}
            className={urgent ? 'ww-urgent' : undefined}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              p: 1.5,
              borderRadius: '12px',
              border: '1px solid',
              borderColor: 'divider',
              borderLeft: `4px solid ${risk.hex}`,
            }}
          >
            <Typography fontSize="1.5rem" aria-hidden="true">
              {ACTION_ICON[lot.recommendation.action]}
            </Typography>
            <Box flex={1} minWidth={0}>
              <Typography variant="body2" fontWeight={700} noWrap>
                {product.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" component="p">
                {units(lot.atRiskUnits)} left over · {money(lot.valueAtRisk)} · {formatDays(lot.daysToExpiry)}
              </Typography>
            </Box>
            <Button size="small" variant="contained" color={urgent ? 'error' : 'warning'} onClick={() => onAct({ lot, product })}>
              {lot.recommendation.action === 'markdown'
                ? `${lot.recommendation.discountPct}% off`
                : lot.recommendation.action === 'donate'
                  ? 'Donate'
                  : 'Resolve'}
            </Button>
          </Box>
        );
      })}
    </Box>
  );
}

Priorities.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({ lot: PropTypes.object.isRequired, product: PropTypes.object.isRequired }),
  ).isRequired,
  onAct: PropTypes.func.isRequired,
};

const RescuePage = () => {
  const token = useSelector((state) => state.token);
  const isWide = useMediaQuery('(min-width:1000px)');
  const [radar, setRadar] = useState(null);
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [target, setTarget] = useState(null);

  const request = useCallback(
    async (path, init = {}) => {
      const response = await fetch(apiUrl(path), {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message ?? `Request failed (${response.status})`);
      }
      return body?.data;
    },
    [token],
  );

  const load = useCallback(async () => {
    try {
      const [radarData, impactData] = await Promise.all([
        request('/rescue/radar'),
        request('/rescue/impact'),
      ]);
      setRadar(radarData);
      setImpact(impactData);
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (work, success) => {
    setBusy(true);
    try {
      await work();
      setNotice(success);
      setError('');
      await load();
      return true;
    } catch (runError) {
      setError(runError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const trackedProducts = useMemo(() => radar?.products ?? [], [radar]);
  const allProducts = useMemo(
    () => [...trackedProducts, ...(radar?.untrackedProducts ?? [])],
    [trackedProducts, radar],
  );
  const priorities = useMemo(
    () =>
      trackedProducts
        .flatMap((product) => product.lots.map((lot) => ({ lot, product })))
        .filter(({ lot }) => lot.atRiskUnits > 0)
        // whatever cannot wait comes first, then the most money at risk
        .sort(
          (a, b) =>
            Number(a.lot.riskLevel === 'watch') - Number(b.lot.riskLevel === 'watch') ||
            b.lot.valueAtRisk - a.lot.valueAtRisk,
        )
        .slice(0, 4),
    [trackedProducts],
  );

  const totals = radar?.totals;

  return (
    <Box>
      <Navbar />

      {/* hero */}
      <Box className="ww-hero" sx={{ px: '6%', pt: 5, pb: 6 }}>
        <Box
          display="flex"
          flexDirection={isWide ? 'row' : 'column'}
          alignItems={isWide ? 'center' : 'flex-start'}
          justifyContent="space-between"
          gap={3}
        >
          <Box maxWidth={640}>
            <Chip
              label="Expiry Rescue"
              size="small"
              sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: '#fff', fontWeight: 700, mb: 1.5 }}
            />
            <Typography variant="h1" fontWeight={800} sx={{ lineHeight: 1.05, fontSize: { xs: 34, md: 46 } }}>
              Catch waste{' '}
              <Box
                component="span"
                sx={{
                  background: 'linear-gradient(90deg, #38d1f1, #b7f5c0)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                before it happens
              </Box>
            </Typography>
            <Typography sx={{ mt: 1.5, color: 'rgba(255,255,255,0.8)', fontSize: 15 }}>
              Every lot is played forward, oldest first, against how fast it sells. You see what
              will still be on the shelf when its date runs out, and the cheapest way to save it.
            </Typography>
          </Box>
          <RescueRing rate={impact?.rescueRate ?? null} />
        </Box>

        <Box display="flex" flexWrap="wrap" gap={2} mt={4} className="ww-stagger">
          <HeroStat
            label="Value at risk"
            value={totals?.valueAtRisk}
            format={money}
            hint="expires unsold if nothing changes"
            accent="#ffb4b4"
          />
          <HeroStat
            label="Units at risk"
            value={totals?.unitsAtRisk}
            format={round}
            hint={`${totals?.lotsAtRisk ?? 0} of ${totals?.lotsTracked ?? 0} lots`}
          />
          <HeroStat
            label="Act today"
            value={totals?.urgentLots}
            format={round}
            hint="lots to donate, transfer or pull"
            accent="#ffd59a"
          />
          <HeroStat
            label="Rescued so far"
            value={impact?.valueRecovered}
            format={money}
            hint={`${units(impact?.unitsRescued)} units kept out of the bin`}
            accent="#b7f5c0"
          />
        </Box>
      </Box>

      <Box
        padding="0 6% 3rem"
        display="grid"
        gridTemplateColumns="minmax(0, 1fr)"
        gap="1.5rem"
        sx={{ mt: '-1.5rem', position: 'relative', zIndex: 1 }}
      >
        {error && <Alert severity="error">{error}</Alert>}
        {notice && (
          <Alert severity="success" onClose={() => setNotice('')}>
            {notice}
          </Alert>
        )}

        {loading ? (
          <WidgetWrapper display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </WidgetWrapper>
        ) : (
          <>
            <Box
              display="grid"
              gap="1.5rem"
              gridTemplateColumns={isWide ? 'minmax(0, 5fr) minmax(0, 3fr)' : 'minmax(0, 1fr)'}
              alignItems="start"
            >
              <WidgetWrapper sx={{ pb: 2 }}>
                <SectionTitle overline="shelf forecast" title="What sells, and what won't" />
                <ShelfForecast products={trackedProducts} />
              </WidgetWrapper>
              <WidgetWrapper sx={{ pb: 2 }}>
                <SectionTitle overline="today" title="Priorities" />
                <Priorities items={priorities} onAct={setTarget} />
              </WidgetWrapper>
            </Box>

            <WidgetWrapper>
              <SectionTitle overline="new delivery" title="Track a lot" />
              <AddLotForm
                products={allProducts}
                busy={busy}
                onCreate={(payload) =>
                  run(
                    () => request('/rescue/lots', { method: 'POST', body: JSON.stringify(payload) }),
                    'Lot added. The forecast has been updated.',
                  )
                }
              />
              {allProducts.length === 0 && (
                <Typography variant="body2" color="text.secondary" pb={1.5}>
                  List a product first, then track its deliveries here.
                </Typography>
              )}
            </WidgetWrapper>

            {trackedProducts.map((product) => (
              <WidgetWrapper key={product.productId}>
                <Box
                  display="flex"
                  flexDirection={isWide ? 'row' : 'column'}
                  justifyContent="space-between"
                  alignItems={isWide ? 'center' : 'flex-start'}
                  gap={1}
                  mb={1}
                >
                  <Box>
                    <Typography variant="h5" fontWeight={700}>
                      {product.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {product.category} · {money(product.valueAtRisk)} at risk · {units(product.atRiskUnits)} units
                    </Typography>
                  </Box>
                  <DemandEditor
                    product={product}
                    onSave={(productId, avgDailySales) =>
                      run(
                        () =>
                          request(`/rescue/products/${productId}/demand`, {
                            method: 'PATCH',
                            body: JSON.stringify({ avgDailySales }),
                          }),
                        'Sales rate saved. The forecast has been updated.',
                      )
                    }
                  />
                </Box>
                <TableContainer>
                  <Table size="small" sx={{ minWidth: 820 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell>Lot</TableCell>
                        <TableCell align="right">Units</TableCell>
                        <TableCell>Expires</TableCell>
                        <TableCell align="right">Will sell</TableCell>
                        <TableCell align="right">Left over</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell>Why</TableCell>
                        <TableCell />
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {product.lots.map((lot) => (
                        <TableRow key={lot.id} hover>
                          <TableCell sx={{ fontFamily: 'Space Mono, monospace' }}>{lot.lotCode}</TableCell>
                          <TableCell align="right">{units(lot.quantity)}</TableCell>
                          <TableCell>{formatDays(lot.daysToExpiry)}</TableCell>
                          <TableCell align="right">{units(lot.projectedSold)}</TableCell>
                          <TableCell align="right">
                            {lot.atRiskUnits > 0 ? (
                              <strong>
                                {units(lot.atRiskUnits)} ({money(lot.valueAtRisk)})
                              </strong>
                            ) : (
                              '0'
                            )}
                          </TableCell>
                          <TableCell>
                            <Chip size="small" color={RISK[lot.riskLevel].color} label={RISK[lot.riskLevel].label} />
                            {lot.currentDiscountPct ? (
                              <Chip
                                size="small"
                                variant="outlined"
                                sx={{ ml: 0.5 }}
                                label={`${lot.currentDiscountPct}% off`}
                              />
                            ) : null}
                          </TableCell>
                          <TableCell sx={{ maxWidth: 340 }}>
                            <Typography variant="body2">{lot.recommendation.reason}</Typography>
                          </TableCell>
                          <TableCell>
                            <Button size="small" variant="outlined" onClick={() => setTarget({ lot, product })}>
                              Act
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </WidgetWrapper>
            ))}

            <WidgetWrapper>
              <SectionTitle overline="impact" title="Rescue ledger" />
              {(impact?.recent ?? []).length === 0 ? (
                <Typography variant="body2" color="text.secondary" pb={1.5}>
                  Nothing recorded yet. Every markdown, donation, transfer and write-off lands here,
                  so you can show exactly how much waste you avoided.
                </Typography>
              ) : (
                <TableContainer>
                  <Table size="small" sx={{ minWidth: 560 }}>
                    <TableBody>
                      {impact.recent.map((entry) => (
                        <TableRow key={entry.id} hover>
                          <TableCell>{new Date(entry.createdAt).toLocaleDateString()}</TableCell>
                          <TableCell>{ACTION_LABELS[entry.action] ?? entry.action}</TableCell>
                          <TableCell>{entry.productName}</TableCell>
                          <TableCell align="right">{units(entry.quantity)} units</TableCell>
                          <TableCell>
                            {entry.action === 'markdown' && `${entry.discountPct}% off`}
                            {entry.recipient && `→ ${entry.recipient}`}
                          </TableCell>
                          <TableCell align="right">{money(entry.valueRecovered)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </WidgetWrapper>
          </>
        )}
      </Box>

      <ActionDialog
        target={target}
        busy={busy}
        onClose={() => setTarget(null)}
        onSubmit={async (lotId, payload) => {
          const ok = await run(
            () => request(`/rescue/lots/${lotId}/actions`, { method: 'POST', body: JSON.stringify(payload) }),
            'Recorded in the rescue ledger.',
          );
          if (ok) setTarget(null);
        }}
      />
    </Box>
  );
};

export default RescuePage;
