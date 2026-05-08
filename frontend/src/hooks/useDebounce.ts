import { useEffect, useState } from 'react';

// debounce a value (typically a search input) so we don't fire a request
// on every keystroke. 300ms feels instant to humans but eats most typing.
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
