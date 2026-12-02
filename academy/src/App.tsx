import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { openView } from './lib/router';
import { setMotionPref } from './fx/engine';
import { useReducedMotion } from './lib/hooks';
import { getMotionPref } from './lib/motionPref';
import { Home } from './screens/Home';
import { Hub } from './screens/Hub';
import { SITE } from './config';

/**
 * The hub is mounted from the start, underneath the home screen. Clicking the
 * home screen parts the arms and reveals it; the monogram in the hub's top bar
 * brings the home screen back.
 */
export function App() {
  const [entered, setEntered] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    setMotionPref(getMotionPref());
    document.title = `${SITE.appName} Academy`;
  }, []);

  const goHome = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    openView(null);
    setEntered(false);
  }, []);

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      <Hub revealed={entered} onHome={goHome} />
      <Home open={entered} onEnter={() => setEntered(true)} title={SITE.homeTitle} />
    </MotionConfig>
  );
}
