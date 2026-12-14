import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useAuthStore } from './auth-store';
import { resolveStartPath } from './deep-link';

/** Navigates once, on launch, to the screen requested by the deep link. */
export function DeepLinkHandler() {
  const navigate = useNavigate();
  const deepLink = useAuthStore((s) => s.deepLink);
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const path = resolveStartPath(deepLink, window.location.search);
    if (path) navigate(path, { replace: false });
  }, [deepLink, navigate]);
  return null;
}
