import { lazyModule } from '../lazy';

// The touch frames are chunks of their own: the desktop never downloads them.
export const phoneFrameModule = lazyModule(() => import('./PhoneFrame'));
export const tabletFrameModule = lazyModule(() => import('./TabletFrame'));
