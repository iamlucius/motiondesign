/*
 * LYCEUM chrome: adds the identical signature, counter, footer and blueprint crosses to
 * every <section class="slide">, so the brand never moves between slides.
 *
 * Per slide you may provide:
 *   <p class="fine">…</p>   direct child: moved into the footer (definitions, n, source)
 *   data-next="…"           replaces the → on that slide (the last slide shows FIN.)
 * Page-level: <body data-signature="LUCIUSTHE3RD"> (default shown).
 */
(function () {
  // Monogram from src/components/Monogram.tsx (circle, serif L, laurel).
  function monogram() {
    let leaves = '';
    for (const side of [1, -1]) {
      for (let i = 0; i < 7; i++) {
        const a = Math.PI / 2 + side * (0.35 + i * 0.2);
        const x = 50 + Math.cos(a) * 37;
        const y = 50 + Math.sin(a) * 37;
        const rot = (a * 180) / Math.PI + (side === 1 ? 60 : 120);
        leaves += `<ellipse cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" rx="4.2" ry="1.5" transform="rotate(${rot.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})" fill="none" stroke="currentColor" stroke-width="0.6"/>`;
      }
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width="1"/>
      <circle cx="50" cy="50" r="43.5" fill="none" stroke="currentColor" stroke-width="0.45" opacity="0.5"/>
      <path d="M43 29 V67 H62" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>
      <path d="M39 29 H47 M62 63.5 V67" fill="none" stroke="currentColor" stroke-width="1.1"/>
      <g opacity="0.85"><path d="M50 87 A37 37 0 0 1 22 70" fill="none" stroke="currentColor" stroke-width="0.6"/>
      <path d="M50 87 A37 37 0 0 0 78 70" fill="none" stroke="currentColor" stroke-width="0.6"/>${leaves}</g></svg>`;
  }

  const sig = document.body.dataset.signature || 'LUCIUSTHE3RD';
  const slides = Array.from(document.querySelectorAll('section.slide'));
  const pad = (n) => String(n).padStart(2, '0');
  const mono = monogram();

  slides.forEach((s, i) => {
    const top = document.createElement('div');
    top.className = 'chrome-top';
    top.innerHTML = `<div class="sig">${mono}<span>${sig}</span></div><div class="count">${pad(i + 1)} / ${pad(slides.length)}</div>`;
    s.prepend(top);

    const bottom = document.createElement('div');
    bottom.className = 'chrome-bottom';
    const fine = s.querySelector(':scope > .fine') || Object.assign(document.createElement('p'), { className: 'fine' });
    fine.style.margin = '0';
    bottom.appendChild(fine);
    const next = document.createElement('div');
    next.className = 'next';
    next.textContent = s.dataset.next || (i === slides.length - 1 ? 'FIN.' : '→');
    bottom.appendChild(next);
    s.appendChild(bottom);

    for (const [x, y] of [[112, 160], [1488, 160], [112, 1840], [1488, 1840]]) {
      const c = document.createElement('i');
      c.className = 'cross';
      c.style.left = x + 'px';
      c.style.top = y + 'px';
      s.appendChild(c);
    }
  });

  const imgs = Array.from(document.images).map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; })));
  Promise.all([document.fonts.ready, ...imgs.filter(Boolean)]).then(() => {
    document.documentElement.dataset.lyceumReady = '1';
  });
})();
