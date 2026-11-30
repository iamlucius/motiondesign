import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { useRoute, openView } from './lib/router';
import { useSettingsLoaded } from './db/settings';
import { ensureInitialised } from './db/seed';
import { setMotionPref } from './fx/engine';
import { useReducedMotion } from './lib/hooks';
import { LockScreen } from './screens/LockScreen';
import { Hub } from './screens/Hub';
import { Lab } from './screens/Lab';

/**
 * Unlock state is kept in memory only: a reload always returns to the lock
 * screen. (Privacy screen, not security — see src/lib/auth.ts.)
 */
export function App() {
  const route = useRoute();
  const settings = useSettingsLoaded();
  const [unlocked, setUnlocked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    ensureInitialised()
      .catch((e) => console.error('Init failed', e))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (settings) setMotionPref(settings.motion);
  }, [settings?.motion]);

  // Fade the hub out, then swap to the lock screen. (An explicit swap rather than
  // AnimatePresence: Framer's exit can stall after shared-layout animations.)
  const finishLock = useCallback(() => {
    setLeaving(false);
    setUnlocked(false);
  }, []);
  const lock = useCallback(() => {
    openView(null);
    setLeaving(true);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(finishLock, 650);
    return () => clearTimeout(id);
  }, [leaving, finishLock]);

  useAutoLock(unlocked, settings?.autoLockMinutes ?? 10, lock);

  if (route.lab) {
    return (
      <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
        <Lab />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      {!ready || !settings ? null : unlocked ? (
        <Hub key="hub" onLock={lock} leaving={leaving} />
      ) : (
        <LockScreen key="lock" onUnlock={() => setUnlocked(true)} />
      )}
    </MotionConfig>
  );
}

/** Lock after `minutes` without pointer/keyboard activity. 0 = never. */
function useAutoLock(active: boolean, minutes: number, lock: () => void) {
  const last = useRef(Date.now());
  useEffect(() => {
    if (!active || !minutes) return;
    last.current = Date.now();
    const bump = () => (last.current = Date.now());
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const id = setInterval(() => {
      if (Date.now() - last.current > minutes * 60_000) lock();
    }, 10_000);
    // Also check when the tab becomes visible again (timers are throttled in background tabs).
    const onVis = () => {
      if (!document.hidden && Date.now() - last.current > minutes * 60_000) lock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [active, minutes, lock]);
}
