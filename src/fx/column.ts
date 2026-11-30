/**
 * Procedurally drawn Corinthian column (SVG). Rendered to an <img>, then to
 * canvas, then dithered — the fallback whenever no photo is present in
 * /public/figures/.
 */

export interface ColumnOptions {
  /** Shaft height in SVG units (width is fixed at 200). */
  shaft?: number;
  /** Number of flutes around the full circumference (24 is canonical). */
  flutes?: number;
  /** Light direction in degrees around the shaft (negative = from the left). */
  lightDeg?: number;
}

const f = (n: number) => n.toFixed(2);

export function columnSvg(opts: ColumnOptions = {}): { svg: string; width: number; height: number } {
  const W = 200;
  const shaftH = opts.shaft ?? 520;
  const flutes = opts.flutes ?? 24;
  const lightDeg = opts.lightDeg ?? -38;
  const capH = 150;
  const baseH = 96;
  const H = capH + shaftH + baseH;
  const cx = W / 2;

  const shaftTop = capH;
  const shaftBot = capH + shaftH;
  const rBot = 62;
  const rTop = 55;

  // --- Gradients -----------------------------------------------------------
  const cyl = `
    <linearGradient id="cyl" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#1a1a1a"/>
      <stop offset="0.1" stop-color="#5a5a5a"/>
      <stop offset="0.3" stop-color="#f2f2f2"/>
      <stop offset="0.46" stop-color="#cfcfcf"/>
      <stop offset="0.7" stop-color="#6c6c6c"/>
      <stop offset="0.9" stop-color="#2a2a2a"/>
      <stop offset="1" stop-color="#121212"/>
    </linearGradient>
    <linearGradient id="flute" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.75"/>
      <stop offset="0.35" stop-color="#000" stop-opacity="0.25"/>
      <stop offset="0.7" stop-color="#fff" stop-opacity="0.05"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.35"/>
    </linearGradient>
    <linearGradient id="torus" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.35"/>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.7"/>
    </linearGradient>
    <linearGradient id="shadeDown" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0.65"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="leaf" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0.3"/>
      <stop offset="0.4" stop-color="#fff" stop-opacity="0.2"/>
      <stop offset="0.56" stop-color="#000" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.32"/>
    </linearGradient>
    <clipPath id="shaftClip"><path d="M${f(cx - rBot)} ${shaftBot} L${f(cx - rTop)} ${shaftTop} L${f(cx + rTop)} ${shaftTop} L${f(cx + rBot)} ${shaftBot} Z"/></clipPath>`;

  // --- Shaft + flutes ------------------------------------------------------
  let shaft = `<path d="M${f(cx - rBot)} ${shaftBot} L${f(cx - rTop)} ${shaftTop} L${f(cx + rTop)} ${shaftTop} L${f(cx + rBot)} ${shaftBot} Z" fill="url(#cyl)"/>`;
  const step = (Math.PI * 2) / flutes;
  const fillet = step * 0.16;
  const rMid = (rBot + rTop) / 2;
  let fl = '';
  for (let k = 0; k < flutes; k++) {
    const a0 = -Math.PI / 2 + k * step + fillet / 2;
    const a1 = a0 + step - fillet;
    if (a1 <= -Math.PI / 2 || a0 >= Math.PI / 2) continue;
    const x0 = cx + rMid * Math.sin(Math.max(-Math.PI / 2, a0));
    const x1 = cx + rMid * Math.sin(Math.min(Math.PI / 2, a1));
    const w = x1 - x0;
    if (w < 0.6) continue;
    // Facing factor: flutes turned away from the light are darker.
    const mid = (a0 + a1) / 2;
    const facing = Math.max(0, Math.cos(mid - (lightDeg * Math.PI) / 180));
    const extra = 0.35 * (1 - facing);
    fl += `<rect x="${f(x0)}" y="${shaftTop + 14}" width="${f(w)}" height="${shaftH - 28}" rx="${f(w / 2)}" fill="url(#flute)"/>`;
    if (extra > 0.02)
      fl += `<rect x="${f(x0)}" y="${shaftTop + 14}" width="${f(w)}" height="${shaftH - 28}" rx="${f(w / 2)}" fill="#000" fill-opacity="${f(extra)}"/>`;
  }
  shaft += `<g clip-path="url(#shaftClip)">${fl}
    <rect x="0" y="${shaftTop}" width="${W}" height="26" fill="url(#shadeDown)"/>
  </g>`;

  // --- Base (Attic) --------------------------------------------------------
  let y = shaftBot;
  const ring = (w: number, h: number, rx: number, shade = 'url(#torus)') => {
    const r = `<rect x="${f(cx - w / 2)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="url(#cyl)"/>
      <rect x="${f(cx - w / 2)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="${shade}"/>`;
    y += h;
    return r;
  };
  let base = '';
  base += ring(rBot * 2 + 6, 6, 2);
  base += ring(rBot * 2 + 24, 18, 9);
  base += ring(rBot * 2 + 10, 10, 2, 'url(#shadeDown)');
  base += ring(rBot * 2 + 42, 24, 12);
  // Plinth (square block)
  const pw = rBot * 2 + 58;
  base += `<rect x="${f(cx - pw / 2)}" y="${f(y)}" width="${f(pw)}" height="${f(H - y)}" fill="url(#cyl)"/>
    <rect x="${f(cx - pw / 2)}" y="${f(y)}" width="${f(pw)}" height="4" fill="#fff" fill-opacity="0.25"/>`;

  // --- Capital (Corinthian) ------------------------------------------------
  let cap = '';
  // Astragal
  cap += `<rect x="${f(cx - rTop - 5)}" y="${shaftTop - 10}" width="${f(rTop * 2 + 10)}" height="10" rx="5" fill="url(#cyl)"/>
    <rect x="${f(cx - rTop - 5)}" y="${shaftTop - 10}" width="${f(rTop * 2 + 10)}" height="10" rx="5" fill="url(#torus)"/>`;
  // Bell (kalathos)
  const bellTop = 34;
  const bellBot = shaftTop - 10;
  cap += `<path d="M${f(cx - rTop)} ${bellBot} L${f(cx - 80)} ${bellTop} L${f(cx + 80)} ${bellTop} L${f(cx + rTop)} ${bellBot} Z" fill="url(#cyl)"/>
    <path d="M${f(cx - rTop)} ${bellBot} L${f(cx - 80)} ${bellTop} L${f(cx + 80)} ${bellTop} L${f(cx + rTop)} ${bellBot} Z" fill="#000" fill-opacity="0.55"/>`;

  const leaf = (lx: number, yb: number, h: number, w: number, lean = 0) => {
    const tipX = lx + lean;
    const tipY = yb - h;
    let s = `<path d="M${f(lx - w / 2)} ${f(yb)}
      C${f(lx - w * 0.62)} ${f(yb - h * 0.5)} ${f(tipX - w * 0.42)} ${f(yb - h * 0.92)} ${f(tipX)} ${f(tipY)}
      C${f(tipX + w * 0.42)} ${f(yb - h * 0.92)} ${f(lx + w * 0.62)} ${f(yb - h * 0.5)} ${f(lx + w / 2)} ${f(yb)} Z"
      fill="url(#cyl)"/>`;
    s += `<path d="M${f(lx - w / 2)} ${f(yb)}
      C${f(lx - w * 0.62)} ${f(yb - h * 0.5)} ${f(tipX - w * 0.42)} ${f(yb - h * 0.92)} ${f(tipX)} ${f(tipY)}
      C${f(tipX + w * 0.42)} ${f(yb - h * 0.92)} ${f(lx + w * 0.62)} ${f(yb - h * 0.5)} ${f(lx + w / 2)} ${f(yb)} Z"
      fill="url(#leaf)"/>`;
    // Lobes (serrated acanthus edge)
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const ly = yb - h * t;
      const lw = (w / 2) * (1 - t * 0.6);
      s += `<ellipse cx="${f(lx - lw)}" cy="${f(ly)}" rx="${f(w * 0.12)}" ry="${f(h * 0.06)}" fill="#000" fill-opacity="0.22"/>`;
      s += `<ellipse cx="${f(lx + lw)}" cy="${f(ly)}" rx="${f(w * 0.12)}" ry="${f(h * 0.06)}" fill="#fff" fill-opacity="0.14"/>`;
    }
    // Midrib + curled tip casting a shadow
    s += `<path d="M${f(lx)} ${f(yb)} Q${f(lx + lean * 0.4)} ${f(yb - h * 0.6)} ${f(tipX)} ${f(tipY + 6)}" stroke="#000" stroke-opacity="0.55" stroke-width="1.6" fill="none"/>`;
    s += `<ellipse cx="${f(tipX)}" cy="${f(tipY + 4)}" rx="${f(w * 0.22)}" ry="5" fill="#fff" fill-opacity="0.55"/>`;
    s += `<ellipse cx="${f(tipX)}" cy="${f(tipY + 9)}" rx="${f(w * 0.2)}" ry="3" fill="#000" fill-opacity="0.55"/>`;
    return s;
  };

  // Upper row (taller, behind)
  const upperBase = bellBot - 6;
  for (const [dx, lean] of [[-48, -6], [0, 0], [48, 6]] as const) cap += leaf(cx + dx, upperBase, 80, 50, lean);
  // Lower row (front)
  for (const [dx, lean] of [[-66, -8], [-22, -2], [22, 2], [66, 8]] as const) cap += leaf(cx + dx, bellBot + 2, 48, 46, lean);

  // Volutes / helices
  const volute = (vx: number, vy: number, dir: 1 | -1) => {
    let s = '';
    let r = 13;
    let d = `M${f(vx)} ${f(vy - r)}`;
    for (let a = 0; a < Math.PI * 5; a += 0.25) {
      r = 13 * (1 - a / (Math.PI * 6));
      const px = vx + dir * Math.sin(a) * r;
      const py = vy - Math.cos(a) * r;
      d += ` L${f(px)} ${f(py)}`;
    }
    s += `<circle cx="${f(vx)}" cy="${f(vy)}" r="14" fill="url(#cyl)"/>`;
    s += `<path d="${d}" stroke="#000" stroke-opacity="0.7" stroke-width="2" fill="none"/>`;
    s += `<circle cx="${f(vx)}" cy="${f(vy)}" r="14" fill="url(#torus)"/>`;
    return s;
  };
  cap += volute(cx - 82, bellTop + 12, -1);
  cap += volute(cx + 82, bellTop + 12, 1);
  cap += volute(cx - 26, bellTop + 16, 1);
  cap += volute(cx + 26, bellTop + 16, -1);

  // Abacus with concave sides and a rosette
  cap += `<path d="M2 ${bellTop} L8 14 Q${cx} 26 ${W - 8} 14 L${W - 2} ${bellTop} Q${cx} ${bellTop - 8} 2 ${bellTop} Z" fill="url(#cyl)"/>
    <path d="M2 ${bellTop} L8 14 Q${cx} 26 ${W - 8} 14 L${W - 2} ${bellTop} Q${cx} ${bellTop - 8} 2 ${bellTop} Z" fill="url(#torus)"/>
    <rect x="6" y="2" width="${W - 12}" height="13" fill="url(#cyl)"/>
    <rect x="6" y="2" width="${W - 12}" height="13" fill="url(#torus)"/>
    <circle cx="${cx}" cy="${bellTop - 6}" r="9" fill="#fff" fill-opacity="0.85"/>
    <circle cx="${cx}" cy="${bellTop - 6}" r="4" fill="#000" fill-opacity="0.45"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <defs>${cyl}</defs>
    ${shaft}${base}${cap}
  </svg>`;
  return { svg, width: W, height: H };
}
