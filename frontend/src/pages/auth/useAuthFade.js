import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const FADE_MS = 300;

/**
 * Fades the auth card out before navigating and fades it back in on mount.
 * The background stays put, so switching between Login and Create Account
 * reads as one continuous screen.
 */
export default function useAuthFade() {
  const navigate = useNavigate();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [entered, setEntered] = useState(prefersReducedMotion);
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeoutRef.current);
    };
  }, [prefersReducedMotion]);

  const fadeTo = useCallback(
    (to) => {
      if (leavingRef.current) return;
      if (prefersReducedMotion) {
        navigate(to);
        return;
      }
      leavingRef.current = true;
      setLeaving(true);
      timeoutRef.current = setTimeout(() => navigate(to), FADE_MS);
    },
    [navigate, prefersReducedMotion]
  );

  const handleFadeLink = useCallback(
    (event, to) => {
      if (event.defaultPrevented) return;
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      fadeTo(to);
    },
    [fadeTo]
  );

  const fadeClass = prefersReducedMotion
    ? ''
    : `transition-opacity duration-300 ease-in-out ${
        entered && !leaving ? 'opacity-100' : 'opacity-0'
      }${leaving ? ' pointer-events-none' : ''}`;

  return { fadeClass, handleFadeLink };
}
