import { useEffect, useState } from 'react';

/**
 * True on a device with a keyboard: a fine pointer, or once any key was pressed (an iPad with a keyboard).
 * The Keys button and the key hints show only then.
 */
export function useHasKeyboard(): boolean {
  const [has, setHas] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches);
  useEffect(() => {
    if (has) return;
    const onKey = () => setHas(true);
    window.addEventListener('keydown', onKey, { once: true });
    return () => window.removeEventListener('keydown', onKey);
  }, [has]);
  return has;
}
