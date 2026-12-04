import { useEffect, type ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { phoneFrameModule, tabletFrameModule } from './frame/frameModules';
import Footer from './Footer';
import { useFormFactor } from './formFactor';
import Header from './Header';
import { lazyModule, lazyView, useLazy } from './lazy';
import { ROUTE_PAGES, type RoutePath } from './routePages';
import { ROUTE_VIEWS } from './routes';
import { ToastHost } from './Toast';

// Every page is its own chunk (src/shell/routes.tsx). The main area stays empty until a page's code has arrived, and
// shows a reload notice when it cannot arrive; the header and footer stay. Each page has its own boundary, so a failed
// page does not keep its notice on the next one.

// Dev-only renderer preview; the import is dropped from production builds.
const DevSheet = import.meta.env.DEV ? lazyView(lazyModule(() => import('../pages/DevSheet').then(m => m.default))) : null;

/**
 * On a phone or a tablet the frame (tab bar or sidebar, src/shell/frame) replaces the header and the footer. It is a
 * chunk of its own, and the entry point waits for it before the first render. Should it still be on its way (or fail),
 * the routes show bare: never the desktop header.
 */
function PhoneApp({ routes }: { routes: ReactElement }) {
  const { value, request } = useLazy(phoneFrameModule);
  useEffect(request, [request]);
  const Frame = value?.default;
  return <div className="app">{Frame ? <Frame>{routes}</Frame> : <main className="app-main">{routes}</main>}<ToastHost /></div>;
}

function TabletApp({ routes, portrait }: { routes: ReactElement; portrait: boolean }) {
  const { value, request } = useLazy(tabletFrameModule);
  useEffect(request, [request]);
  const Frame = value?.default;
  return <div className="app">{Frame ? <Frame portrait={portrait}>{routes}</Frame> : <main className="app-main">{routes}</main>}<ToastHost /></div>;
}

export default function App() {
  const factor = useFormFactor();
  const routes = (
    <Routes>
      {(Object.keys(ROUTE_PAGES) as RoutePath[]).map(path => {
        const Page = ROUTE_VIEWS[path];
        return <Route key={path} path={path} element={<Page />} />;
      })}
      {DevSheet && <Route path="/dev/sheet" element={<DevSheet />} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
  if (factor === 'phone') return <PhoneApp routes={routes} />;
  if (factor !== 'desktop') return <TabletApp routes={routes} portrait={factor === 'tabletPortrait'} />;
  return (
    <div className="app">
      <Header />
      <main className="app-main">{routes}</main>
      <Footer />
      <ToastHost />
    </div>
  );
}
