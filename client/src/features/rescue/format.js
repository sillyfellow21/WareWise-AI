export const money = (value) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
  }).format(value ?? 0);

export const units = (value) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value ?? 0);

export const formatDays = (days) => {
  if (days <= 0) return 'expired';
  if (days < 1) return 'today';
  const rounded = Math.round(days);
  return `in ${rounded} day${rounded === 1 ? '' : 's'}`;
};

export const RISK = {
  safe: { label: 'Safe', color: 'success', hex: '#04bf0c' },
  watch: { label: 'Mark down', color: 'warning', hex: '#ffa543' },
  urgent: { label: 'Rescue now', color: 'error', hex: '#ec4343' },
  expired: { label: 'Expired', color: 'default', hex: '#9da5b4' },
};

export const ACTION_LABELS = {
  markdown: 'Mark down',
  donate: 'Donate',
  transfer: 'Transfer to another branch',
  writeoff: 'Write off',
};
