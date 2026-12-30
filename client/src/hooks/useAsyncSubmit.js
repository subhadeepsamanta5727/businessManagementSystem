import { useCallback, useRef, useState } from 'react';

/**
 * Prevents duplicate concurrent submissions using a synchronous ref lock
 * paired with React state for disabling/spinning submit buttons.
 */
export function useAsyncSubmit() {
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  const runSubmit = useCallback(async (fn) => {
    if (lockRef.current) return undefined;
    lockRef.current = true;
    setSubmitting(true);
    try {
      return await fn();
    } finally {
      lockRef.current = false;
      setSubmitting(false);
    }
  }, []);

  return [submitting, runSubmit];
}
