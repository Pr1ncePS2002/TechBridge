import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDebounce } from './useDebounce';

describe('useDebounce', () => {
  it('returns the latest value only after the delay elapses', () => {
    vi.useFakeTimers();
    try {
      const { result, rerender } = renderHook(({ v }) => useDebounce(v, 200), {
        initialProps: { v: 'a' },
      });
      expect(result.current).toBe('a');

      rerender({ v: 'b' });
      expect(result.current).toBe('a'); // not yet

      act(() => {
        vi.advanceTimersByTime(199);
      });
      expect(result.current).toBe('a');

      act(() => {
        vi.advanceTimersByTime(2);
      });
      expect(result.current).toBe('b');
    } finally {
      vi.useRealTimers();
    }
  });
});
