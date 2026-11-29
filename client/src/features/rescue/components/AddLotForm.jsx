import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, MenuItem, TextField } from '@mui/material';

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

export default AddLotForm;
