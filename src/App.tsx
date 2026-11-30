import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { useRoute, openView } from './lib/router';
import { useSettingsLoaded } from './db/settings';
import { ensureInitialised } from './db/seed';
import { setMotionPref } from './fx/engine';
import { useReducedMotion } from './lib/hooks';
import { Home } from './screens/Home';
import { Hub } from './screens/Hub';
import { Lab } from './screens/Lab';

/**
 * The hub is mounted from the start, underneath the home screen. Clicking the
 * home screen parts the arms and reveals it; the monogram in the hub's top bar
 * brings the home screen back.
 */
export function App() {
  const route = useRoute();
  const settings = useSettingsLoaded();
  const [entered, setEntered] = useState(false);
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

  const goHome = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    openView(null);
    setEntered(false);
  }, []);

  if (route.lab) {
    return (
      <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
        <Lab />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      {ready && settings && <Hub revealed={entered} onHome={goHome} />}
      <Home open={entered} onEnter={() => setEntered(true)} />
    </MotionConfig>
  );
}
