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

// Calendar dates are stored as noon-UTC anchors (see TransactionForm).
// Formatting in UTC means a "May 9" entry renders as "May 9" in PST, JST,
// and everywhere else; without the explicit timeZone, browsers default to
// local TZ and the noon-UTC anchor would slide back/forward across the day
// boundary depending on the viewer.
const dateShort = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

export const formatDate = (input: string | Date) => {
  const d = typeof input === 'string' ? new Date(input) : input;
  return dateShort.format(d);
};

export const monthLabel = (m: number) =>
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
