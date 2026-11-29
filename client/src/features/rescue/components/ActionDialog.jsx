import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { ACTION_LABELS, units } from '../format';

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

export default ActionDialog;
