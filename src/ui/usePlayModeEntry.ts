import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { usePlayModeLoad } from './usePlayModeLoad';

const isPerforming = (state: unknown) => (state as { performing?: boolean } | null)?.performing === true;

/**
 * Play mode as an entry in the browser's history: entering it pushes one on top of the page's own entry, so the
 * browser's Back leaves Play mode as its Exit button does, and does not leave the page. A reload keeps Play mode.
 *
 * `onEnter` runs when the code has arrived, before Play mode shows. `performing` is true only while the code is there:
 * a failed load leaves the page as it is.
 */
export function usePlayModeEntry(onEnter: () => void) {
  const location = useLocation();
  const navigate = useNavigate();
  const marked = isPerforming(location.state);
  const { value: PlayMode, failed, request } = usePlayModeLoad(() => {
    onEnter();
    if (!marked) navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { state: { performing: true } });
  });
  // A reload, or Forward back into Play mode, finds the entry before the code: ask for it.
  useEffect(() => { if (marked && PlayMode === null) request(); }, [marked, PlayMode, request]);
  const exit = useCallback(() => { navigate(-1); }, [navigate]);
  return { PlayMode, performing: marked && PlayMode !== null, failed, enter: request, exit };
}
