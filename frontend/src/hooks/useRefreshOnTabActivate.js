import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// Tab pages stay mounted after their first visit (see AppLayout's outlet
// cache) so switching back never re-renders a loading skeleton. The layout
// announces when a previously opened tab becomes active again; the page can
// then refresh its data in the background while the old content stays visible.
export default function useRefreshOnTabActivate(refresh) {
  const { pathname } = useLocation();
  const mountedPath = useRef(pathname).current;
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    function onActivate(event) {
      if (event.detail === mountedPath) refreshRef.current();
    }
    window.addEventListener('bentatrack:tab-active', onActivate);
    return () => window.removeEventListener('bentatrack:tab-active', onActivate);
  }, [mountedPath]);
}
