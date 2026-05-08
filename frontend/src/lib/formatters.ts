// Intl is built into the runtime — no need to ship a date library for these.

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

export const formatCurrency = (n: number | string, currency = 'USD') => {
  const num = typeof n === 'number' ? n : Number(n);
  if (currency === 'USD') return usd.format(num);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(num);
};

export const formatPercent = (n: number | null | undefined, fractionDigits = 1) =>
  n == null ? '—' : `${n.toFixed(fractionDigits)}%`;

const dateShort = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

export const formatDate = (input: string | Date) => {
  const d = typeof input === 'string' ? new Date(input) : input;
  return dateShort.format(d);
};

export const monthLabel = (m: number) =>
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
