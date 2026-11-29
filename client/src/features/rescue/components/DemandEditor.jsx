import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Chip, TextField } from '@mui/material';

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

export default DemandEditor;
