import { useEffect, useState } from 'react';
import { LESSON_IDS, type LessonId } from '../lessons/ids';

function read(): { view: LessonId | null } {
  const hash = location.hash.replace(/^#\/?/, '');
  const view = (LESSON_IDS as readonly string[]).includes(hash) ? (hash as LessonId) : null;
  return { view };
}

/** Tiny hash router: #/internal-liquidity, #/getting-funded, … */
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

export function openView(v: LessonId | null) {
  if (v) {
    if (location.hash !== `#/${v}`) {
      // Moving lesson → lesson replaces the entry, so Back still returns to the hub.
      if (location.hash) history.replaceState(null, '', `#/${v}`), window.dispatchEvent(new HashChangeEvent('hashchange'));
      else {
        pushedFromHub = true;
        location.hash = `/${v}`;
      }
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
