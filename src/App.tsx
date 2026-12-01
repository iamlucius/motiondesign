import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { useRoute, openView } from './lib/router';
import { saveSettings, useSettingsLoaded } from './db/settings';
import { clearSampleData, ensureInitialised } from './db/seed';
import { setMotionPref } from './fx/engine';
import { useReducedMotion } from './lib/hooks';
import { requestPersistentStorage } from './lib/storage';
import { Home } from './screens/Home';
import { Hub } from './screens/Hub';
import { Lab } from './screens/Lab';
import { Legal, type LegalDoc } from './screens/Legal';
import { SetupWizard, hexToRgb } from './screens/SetupWizard';
import { LicenceDialog } from './licence/LicenceDialog';
import { revalidateLicence, useLicence } from './licence/licence';
import { isDemoError, onBlocked } from './licence/guard';

/**
 * The hub is mounted from the start, underneath the home screen. Clicking the
 * home screen parts the arms and reveals it; the monogram in the hub's top bar
 * brings the home screen back.
 */
export function App() {
  const route = useRoute();
  const settings = useSettingsLoaded();
  const licence = useLicence();
  const [entered, setEntered] = useState(false);
  const [ready, setReady] = useState(false);
  const [unlock, setUnlock] = useState<null | 'blocked' | 'manual'>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    ensureInitialised()
      .catch((e) => console.error('Init failed', e))
      .finally(() => setReady(true));
    void revalidateLicence();
  }, []);

  useEffect(() => {
    if (settings) setMotionPref(settings.motion);
  }, [settings?.motion]);

  // Branding: accent colour and page title.
  useEffect(() => {
    if (!settings) return;
    document.documentElement.style.setProperty('--accent-rgb', hexToRgb(settings.accent));
    document.title = settings.appName || 'Lucius';
  }, [settings?.accent, settings?.appName]);

  // Demo: a blocked write opens the unlock dialog; the rejection itself is expected, so keep the console quiet.
  useEffect(() => {
    const off = onBlocked(() => setUnlock((u) => u ?? 'blocked'));
    const quiet = (e: PromiseRejectionEvent) => {
      if (isDemoError(e.reason)) e.preventDefault();
    };
    window.addEventListener('unhandledrejection', quiet);
    return () => {
      off();
      window.removeEventListener('unhandledrejection', quiet);
    };
  }, []);

  const goHome = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    openView(null);
    setEntered(false);
  }, []);

  const enter = useCallback(() => {
    setEntered(true);
    // A user gesture: a good moment to ask the browser to keep our storage.
    if (licence.mode !== 'demo') void requestPersistentStorage();
  }, [licence.mode]);

  const onActivated = async (choice: 'fresh' | 'keep') => {
    setUnlock(null);
    if (choice === 'fresh') {
      openView(null);
      await clearSampleData();
      await saveSettings({ onboarded: false });
    }
  };

  if (route.legal) return <Legal doc={route.legal as LegalDoc} />;

  if (route.lab) {
    return (
      <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
        <Lab />
      </MotionConfig>
    );
  }

  const showWizard = !!settings && entered && !unlock && licence.loaded && licence.mode !== 'demo' && !settings.onboarded;

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      {ready && settings && <Hub revealed={entered} onHome={goHome} licenceMode={licence.mode} onUnlock={() => setUnlock('manual')} />}
      <Home open={entered} onEnter={enter} title={settings?.homeTitle} image={settings?.homeImage} />
      <AnimatePresence>{showWizard && settings && <SetupWizard key="wizard" settings={settings} onFinish={() => undefined} />}</AnimatePresence>
      <LicenceDialog open={!!unlock && entered} reason={unlock ?? 'manual'} appName={settings?.appName ?? 'Lucius'} onClose={() => setUnlock(null)} onDone={onActivated} />
    </MotionConfig>
  );
}
