import type { FormFactor } from '../formFactor';
import { lazyModule } from '../lazy';

// The touch frames are chunks of their own: the desktop never downloads them.
export const phoneFrameModule = lazyModule(() => import('./PhoneFrame'));
export const tabletFrameModule = lazyModule(() => import('./TabletFrame'));

/** The frame a form factor loads: none on the desktop. */
export function frameModuleFor(f: FormFactor) {
  if (f === 'phone') return phoneFrameModule;
  if (f === 'desktop') return undefined;
  return tabletFrameModule;
}
