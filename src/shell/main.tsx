import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App';
import '../styles/global.css';
import { currentFormFactor } from './formFactor';
import { phoneFrameModule, tabletFrameModule } from './frame/frameModules';
import { routeModule } from './routes';
import { stylesheetsReady } from './stylesheets';
import { initTheme } from './theme';

initTheme();

// Development only: the PDF test hook of src/pdf/devHook.ts, loaded on first call (e2e/pdf-content.spec.ts).
if (import.meta.env.DEV) {
  Object.assign(window, { fingerscorePdf: () => import('../pdf/devHook') });
}

const render = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

// The current page's code and styles are already on their way (the preload script of index.html, written by
// scripts/bundle-layers). Waiting for them means the first render shows the styled page, not the header above an empty
// main area. A page that cannot load renders anyway and shows the reload notice.
// Neither promise rejects (the page load's failure is caught, a failed stylesheet resolves), so nothing is left to handle.
// A phone or a tablet waits for its frame too, so the page does not mount bare and then again inside the frame.
const factor = currentFormFactor();
const frame = factor === 'desktop' ? Promise.resolve() : (factor === 'phone' ? phoneFrameModule : tabletFrameModule).load().catch(() => {});
void Promise.all([routeModule(location.pathname).load().catch(() => {}), frame, stylesheetsReady()]).finally(render);
