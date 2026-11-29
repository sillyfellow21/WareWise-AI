import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import Navbar from '../navbar';
import WidgetWrapper from '../../components/WidgetWrapper';
import { apiUrl } from '../../config/api';

const money = (value) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(value ?? 0);

const units = (value) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value ?? 0);

const RISK = {
  safe: { label: 'Safe', color: 'success' },
  watch: { label: 'Mark down', color: 'warning' },
  urgent: { label: 'Rescue now', color: 'error' },
  expired: { label: 'Expired', color: 'default' },
};

const ACTION_LABELS = {
  markdown: 'Mark down',
  donate: 'Donate',
  transfer: 'Transfer to another branch',
  writeoff: 'Write off',
};

const formatDays = (days) => {
  if (days <= 0) return 'expired';
  if (days < 1) return 'today';
  const rounded = Math.round(days);
  return `in ${rounded} day${rounded === 1 ? '' : 's'}`;
};

function StatCard({ label, value, hint, tone }) {
  return (
    <WidgetWrapper sx={{ flex: '1 1 180px', minWidth: 180 }}>
      <Typography variant="overline" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h3" fontWeight={700} color={tone} sx={{ mt: 0.5 }}>
        {value}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
        {hint}
      </Typography>
    </WidgetWrapper>
  );
}

StatCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.node.isRequired,
  hint: PropTypes.string,
  tone: PropTypes.string,
};

function ActionDialog({ target, onClose, onSubmit, busy }) {
  const [action, setAction] = useState('donate');
  const [quantity, setQuantity] = useState('');
  const [discountPct, setDiscountPct] = useState('');
  const [recipient, setRecipient] = useState('');

  useEffect(() => {
    if (!target) return;
    const suggested = target.lot.recommendation;
    setAction(
      suggested.action === 'markdown'
        ? 'markdown'
        : suggested.action === 'remove'
          ? 'writeoff'
          : 'donate',
    );
    setQuantity(String(target.lot.atRiskUnits || target.lot.quantity));
    setDiscountPct(String(suggested.discountPct ?? 20));
    setRecipient('');
  }, [target]);

  if (!target) return null;
  const { lot, product } = target;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>
        Rescue {product.name} · {lot.lotCode}
      </DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        <Typography variant="body2" color="text.secondary">
          {lot.recommendation.reason}
        </Typography>
        <TextField select label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
          {Object.entries(ACTION_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Units"
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          helperText={`${units(lot.quantity)} units left in this lot`}
          inputProps={{ min: 1, max: lot.quantity }}
        />
        {action === 'markdown' && (
          <TextField
            label="Discount %"
            type="number"
            value={discountPct}
            onChange={(e) => setDiscountPct(e.target.value)}
            inputProps={{ min: 1, max: 90 }}
          />
        )}
        {(action === 'donate' || action === 'transfer') && (
          <TextField
            label={action === 'donate' ? 'Donated to' : 'Transferred to'}
            placeholder={action === 'donate' ? 'e.g. local food bank, shelter, clinic' : 'e.g. Dhanmondi branch'}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={busy}
          onClick={() =>
            onSubmit(lot.id, {
              action,
              quantity: Number(quantity),
              ...(action === 'markdown' ? { discountPct: Number(discountPct) } : {}),
              ...(recipient ? { recipient } : {}),
            })
          }
        >
          {busy ? 'Saving…' : 'Record'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ActionDialog.propTypes = {
  target: PropTypes.shape({
    lot: PropTypes.object.isRequired,
    product: PropTypes.object.isRequired,
  }),
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  busy: PropTypes.bool,
};

const emptyLot = { productId: '', lotCode: '', quantity: '', expiresAt: '', unitCost: '' };

function AddLotForm({ products, onCreate, busy }) {
  const [form, setForm] = useState(emptyLot);
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  return (
    <Box
      component="form"
      onSubmit={async (event) => {
        event.preventDefault();
        const ok = await onCreate({
          productId: form.productId,
          lotCode: form.lotCode || undefined,
          quantity: Number(form.quantity),
          expiresAt: form.expiresAt,
          ...(form.unitCost !== '' ? { unitCost: Number(form.unitCost) } : {}),
        });
        if (ok) setForm(emptyLot);
      }}
      sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', pb: 1.5 }}
    >
      <TextField select required label="Product" value={form.productId} onChange={update('productId')}>
        {products.map((product) => (
          <MenuItem key={product.productId} value={product.productId}>
            {product.name}
          </MenuItem>
        ))}
      </TextField>
      <TextField required label="Units" type="number" value={form.quantity} onChange={update('quantity')} />
      <TextField
        required
        label="Expires on"
        type="date"
        value={form.expiresAt}
        onChange={update('expiresAt')}
        InputLabelProps={{ shrink: true }}
      />
      <TextField label="Unit cost (optional)" type="number" value={form.unitCost} onChange={update('unitCost')} />
      <TextField label="Lot code (optional)" value={form.lotCode} onChange={update('lotCode')} />
      <Button type="submit" variant="contained" disabled={busy || products.length === 0}>
        Track lot
      </Button>
    </Box>
  );
}

AddLotForm.propTypes = {
  products: PropTypes.arrayOf(PropTypes.shape({ productId: PropTypes.string, name: PropTypes.string }))
    .isRequired,
  onCreate: PropTypes.func.isRequired,
  busy: PropTypes.bool,
};

function DemandEditor({ product, onSave }) {
  const [value, setValue] = useState(String(product.dailyDemand));
  useEffect(() => setValue(String(product.dailyDemand)), [product.dailyDemand]);
  return (
    <Box display="flex" alignItems="center" gap={1}>
      <TextField
        size="small"
        type="number"
        label="Sells / day"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        sx={{ width: 120 }}
      />
      <Button size="small" onClick={() => onSave(product.productId, Number(value))}>
        Save
      </Button>
      {product.demandSource === 'estimated' && (
        <Chip size="small" variant="outlined" label="estimated" title="No sales rate recorded yet" />
      )}
    </Box>
  );
}

DemandEditor.propTypes = {
  product: PropTypes.shape({
    productId: PropTypes.string.isRequired,
    dailyDemand: PropTypes.number.isRequired,
    demandSource: PropTypes.string,
  }).isRequired,
  onSave: PropTypes.func.isRequired,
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

  const allProducts = useMemo(
    () => [...(radar?.products ?? []), ...(radar?.untrackedProducts ?? [])],
    [radar],
  );

  const totals = radar?.totals;

  return (
    <Box>
      <Navbar />
      <Box padding="2rem 6%" display="grid" gap="1.5rem">
        <Box>
          <Typography variant="overline" color="primary">
            Expiry Rescue
          </Typography>
          <Typography variant="h2" fontWeight={700}>
            Catch waste before it happens
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 720, mt: 1 }}>
            WareWise plays your perishable stock forward, day by day and oldest first, against how
            fast it actually sells. It shows you which units will still be on the shelf when their
            date runs out, and what will save them: a markdown in time, a transfer, or a donation.
          </Typography>
        </Box>

        {error && <Alert severity="error">{error}</Alert>}
        {notice && (
          <Alert severity="success" onClose={() => setNotice('')}>
            {notice}
          </Alert>
        )}

        {loading ? (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            <Box display="flex" flexWrap="wrap" gap="1rem">
              <StatCard
                label="Value at risk"
                value={money(totals?.valueAtRisk)}
                hint="stock that will expire unsold if nothing changes"
                tone="error.main"
              />
              <StatCard
                label="Units at risk"
                value={units(totals?.unitsAtRisk)}
                hint={`${totals?.lotsAtRisk ?? 0} of ${totals?.lotsTracked ?? 0} lots`}
              />
              <StatCard
                label="Need action now"
                value={units(totals?.urgentLots)}
                hint="lots to donate, transfer or pull"
                tone="warning.main"
              />
              <StatCard
                label="Rescued so far"
                value={money(impact?.valueRecovered)}
                hint={`${units(impact?.unitsRescued)} units kept out of the bin`}
                tone="success.main"
              />
              <StatCard
                label="Rescue rate"
                value={impact?.rescueRate == null ? '–' : `${Math.round(impact.rescueRate * 100)}%`}
                hint="rescued ÷ (rescued + written off)"
              />
            </Box>

            <WidgetWrapper>
              <Typography variant="h5" fontWeight={600} mb={1.5}>
                Track a delivery
              </Typography>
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

            {(radar?.products ?? []).map((product) => (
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
                    <Typography variant="h5" fontWeight={600}>
                      {product.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {product.category} · {money(product.valueAtRisk)} at risk ·{' '}
                      {units(product.atRiskUnits)} units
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
                        'Sales rate saved.',
                      )
                    }
                  />
                </Box>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Lot</TableCell>
                        <TableCell align="right">Units</TableCell>
                        <TableCell>Expires</TableCell>
                        <TableCell align="right">Will sell</TableCell>
                        <TableCell align="right">Left over</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell>What to do</TableCell>
                        <TableCell />
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {product.lots.map((lot) => (
                        <TableRow key={lot.id}>
                          <TableCell>{lot.lotCode}</TableCell>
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
                              <Chip size="small" variant="outlined" sx={{ ml: 0.5 }} label={`${lot.currentDiscountPct}% off`} />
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
              <Typography variant="h5" fontWeight={600} mb={1}>
                Rescue ledger
              </Typography>
              {(impact?.recent ?? []).length === 0 ? (
                <Typography variant="body2" color="text.secondary" pb={1.5}>
                  Nothing recorded yet. Every markdown, donation, transfer and write-off lands here,
                  so you can show exactly how much waste you avoided.
                </Typography>
              ) : (
                <Table size="small">
                  <TableBody>
                    {impact.recent.map((entry) => (
                      <TableRow key={entry.id}>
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
