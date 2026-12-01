// Injected before any page script. Replaces the page's clocks with a virtual
// clock advanced explicitly by __vt.step(ms), so every frame is rendered at an
// exact 1/60 s step regardless of how long capture takes.
(() => {
  const RealDate = Date;
  const realSetTimeout = window.setTimeout.bind(window);
  const base = RealDate.now();
  let now = 0;
  let rafs = new Map();
  let rafId = 1;
  const timers = new Map();
  let tid = 1;

  // Force Framer Motion onto its JS (rAF) animation path instead of WAAPI.
  try { delete Element.prototype.animate; } catch (e) {}

  performance.now = () => now;
  function VDate(...a) {
    if (!(this instanceof VDate)) return new RealDate(base + now).toString();
    return a.length ? new RealDate(...a) : new RealDate(base + now);
  }
  VDate.prototype = RealDate.prototype;
  VDate.now = () => base + now;
  VDate.UTC = RealDate.UTC;
  VDate.parse = RealDate.parse;
  window.Date = VDate;

  window.requestAnimationFrame = (cb) => { const id = rafId++; rafs.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };
  window.setTimeout = (fn, ms = 0, ...args) => { const id = tid++; timers.set(id, { fn, at: now + Math.max(0, +ms || 0), args }); return id; };
  window.clearTimeout = (id) => { timers.delete(id); };
  window.setInterval = (fn, ms = 0, ...args) => { const id = tid++; const iv = Math.max(4, +ms || 0); timers.set(id, { fn, at: now + iv, iv, args }); return id; };
  window.clearInterval = (id) => { timers.delete(id); };

  const seen = new WeakSet();
  const macrotask = () => new Promise((r) => realSetTimeout(r, 0));

  function runTimers(target) {
    for (let g = 0; g < 5000; g++) {
      let best = null;
      for (const [id, t] of timers) if (t.at <= target && (!best || t.at < best[1].at)) best = [id, t];
      if (!best) return;
      const [id, t] = best;
      now = Math.max(now, t.at);
      if (t.iv) t.at += t.iv; else timers.delete(id);
      try { typeof t.fn === 'function' ? t.fn(...t.args) : (0, eval)(t.fn); } catch (e) { console.error(e); }
    }
  }

  function stepAnimations(ms) {
    for (const a of document.getAnimations()) {
      if (a.playState === 'finished' || a.playState === 'idle') continue;
      try {
        if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; }
        else if (a.playState === 'running') a.pause();
        const cur = (a.currentTime ?? 0) + ms * (a.playbackRate || 1);
        const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : Infinity;
        if (Number.isFinite(end) && cur >= end) a.finish();
        else a.currentTime = cur;
      } catch (e) {}
    }
  }

  // A minimal cursor (headless screenshots don't render the real one).
  function cursorEl() {
    let c = document.getElementById('__promo_cursor');
    if (!c && document.body) {
      c = document.createElement('div');
      c.id = '__promo_cursor';
      c.innerHTML = '<div class="ring"></div><div class="dot"></div>';
      const s = document.createElement('style');
      s.textContent = `#__promo_cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px)}
#__promo_cursor .ring{position:absolute;left:-13px;top:-13px;width:26px;height:26px;border-radius:50%;border:1.5px solid rgba(255,255,255,.85);box-shadow:0 0 10px rgba(255,255,255,.25);transition:none}
#__promo_cursor .dot{position:absolute;left:-2.5px;top:-2.5px;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 6px rgba(255,255,255,.9)}`;
      document.head.appendChild(s);
      document.body.appendChild(c);
    }
    return c;
  }

  window.__vt = {
    now: () => now,
    async step(ms, cursor) {
      const target = now + ms;
      runTimers(target);
      now = target;
      const cbs = rafs; rafs = new Map();
      for (const cb of cbs.values()) { try { cb(now); } catch (e) { console.error(e); } }
      stepAnimations(ms);
      if (cursor && cursor.scroll) {
        const el = document.querySelector(cursor.scroll.sel);
        if (el) el.scrollTop = cursor.scroll.top;
      }
      if (cursor) {
        const c = cursorEl();
        if (c) {
          c.style.transform = `translate(${cursor.x}px, ${cursor.y}px)`;
          c.style.opacity = String(cursor.o ?? 1);
          const ring = c.firstChild;
          const s = cursor.press ?? 1;
          ring.style.transform = `scale(${s})`;
          ring.style.opacity = String(cursor.ringO ?? 1);
        }
      }
      // Let React/Dexie (real event loop) settle before the screenshot.
      await macrotask(); await macrotask();
      return window.__probe ? window.__probe() : null;
    },
  };

  // Per-frame probe: equity-replay trade dots that are visible (for sound sync).
  window.__probe = () => {
    const svg = document.querySelector('svg[aria-label^="Equity curve"]');
    if (!svg) return { dots: 0, total: 0 };
    const dots = svg.querySelectorAll('circle[r="1.9"]');
    let n = 0; let last = null;
    for (const d of dots) if (d.getAttribute('opacity') !== '0') { n++; last = d; }
    const h = svg.getBoundingClientRect().height || 1;
    return { dots: n, total: dots.length, pos: last ? last.getAttribute('fill') !== '#8A8A8A' : null, level: last ? 1 - (+last.getAttribute('cy')) / h : null };
  };
})();
