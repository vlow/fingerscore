import { defineConfig } from '@playwright/test';

// The suite starts its own dev server on a port of its own, from this checkout. Reusing a running server let a local run
// test whatever checkout had started it (another worktree's `npm run dev` on 5173). If the port is taken, the run fails
// instead of testing someone else's code.
const PORT = 5179;
const TOUCH_SPECS = [/touch-.*\.spec\.ts/, /accessibility\.spec\.ts/];

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: `http://localhost:${PORT}` },
  // The touch projects emulate a device: Chromium reports `(pointer: coarse)` only with `isMobile: true`, which also holds
  // for the tablets (`page.emulateMedia` cannot set the pointer). They run the touch specs and the accessibility checks.
  projects: [
    { name: 'desktop', testIgnore: /touch-.*\.spec\.ts/ },
    { name: 'phone', testMatch: TOUCH_SPECS, use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'tablet-landscape', testMatch: TOUCH_SPECS, use: { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true } },
    { name: 'tablet-portrait', testMatch: TOUCH_SPECS, use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } },
  ],
  forbidOnly: !!process.env.CI,
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
