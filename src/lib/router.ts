import { useEffect, useState } from 'react';

export type ViewId = 'trades' | 'setups' | 'treasury' | 'oath';
const VIEWS: ViewId[] = ['trades', 'setups', 'treasury', 'oath'];

const LEGAL = ['terms', 'privacy', 'disclaimer', 'refunds'];

function read(): { lab: boolean; view: ViewId | null; legal: string | null } {
  const path = location.pathname.replace(/\/+$/, '');
  const hash = location.hash.replace(/^#\/?/, '');
  const lab = path.endsWith('/lab') || hash === 'lab';
  const view = (VIEWS as string[]).includes(hash) ? (hash as ViewId) : null;
  const m = /\/legal(?:\/([a-z]+))?$/.exec(path);
  const legal = m ? (LEGAL.includes(m[1] ?? '') ? m[1]! : 'terms') : null;
  return { lab, view, legal };
}

/** Tiny hash router: #/trades, #/setups, #/treasury, #/oath, #/lab (or /lab). */
export function useRoute() {
  const [r, setR] = useState(read);
  useEffect(() => {
    const on = () => setR(read());
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  return r;
}

let pushedFromHub = false;

export function openView(v: ViewId | null) {
  if (v) {
    if (location.hash !== `#/${v}`) {
      pushedFromHub = !location.hash;
      location.hash = `/${v}`;
    }
  } else if (location.hash) {
    if (pushedFromHub) {
      // We pushed this entry ourselves: step back so the browser history stays clean.
      pushedFromHub = false;
      history.back();
    } else {
      history.replaceState(null, '', location.pathname + location.search);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  }
}
