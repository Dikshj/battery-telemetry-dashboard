import { useEffect, useState } from "react";

/** Debounces the *value used for filtering*. The input itself stays controlled and
 *  instant — debouncing the input would make typing feel broken. */
export function useDebounced<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
