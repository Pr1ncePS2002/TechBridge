import { describe, expect, it } from 'vitest';
import { formatCurrency, formatPercent, monthLabel, formatDate } from './formatters';

describe('formatCurrency', () => {
  it('formats USD with 2dp', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  it('accepts a string amount (Decimal serialises that way)', () => {
    expect(formatCurrency('99.99')).toBe('$99.99');
  });

  it('handles a non-USD currency', () => {
    expect(formatCurrency(10, 'EUR')).toMatch(/€|EUR/);
  });
});

describe('formatPercent', () => {
  it('renders an em-dash for null (savings rate when income is zero)', () => {
    expect(formatPercent(null)).toBe('—');
  });
  it('formats with one decimal by default', () => {
    expect(formatPercent(42.345)).toBe('42.3%');
  });
});

describe('monthLabel', () => {
  it('returns the correct three-letter month', () => {
    expect(monthLabel(1)).toBe('Jan');
    expect(monthLabel(12)).toBe('Dec');
  });
});

describe('formatDate', () => {
  it('formats an ISO string', () => {
    // exact output depends on locale; just assert structure
    const out = formatDate('2025-04-15');
    expect(out).toMatch(/Apr/);
    expect(out).toMatch(/2025/);
  });
});
