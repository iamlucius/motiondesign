#!/usr/bin/env node
/**
 * Render greyscale SOURCE images for dithering, using the hub's own procedural art:
 *   bust.png    the hub's ray-marched classical bust (src/fx/bust.ts)
 *   column.png  the hub's Corinthian column (src/fx/column.ts)
 *   globe.png   a shaded globe with meridians and parallels (drawn here)
 * Output: content/brand/art/src/*.png (transparent backgrounds). Then run dither.py on them.
 *
 *   node content/brand/kit/figures.mjs
 *
 * Needs Node ≥ 22.18 (imports the hub's .ts files directly; on older Node add
 * --experimental-strip-types) and Playwright (npm i -D playwright && npx playwright install chromium).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(KIT, '../../..');
const OUT = path.join(ROOT, 'content/brand/art/src');
fs.mkdirSync(OUT, { recursive: true });

const { renderBust } = await import(path.join(ROOT, 'src/fx/bust.ts'));
const { columnSvg } = await import(path.join(ROOT, 'src/fx/column.ts'));
const { chromium } = createRequire(import.meta.url)('playwright');

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function shot(html, w, h, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
  await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
  console.log('wrote', path.relative(ROOT, file));
}

// 1. Bust: lum/alpha from the hub's SDF, painted to a canvas.
for (const [name, angle] of [['bust', 0.42], ['bust-left', -0.5]]) {
  const cols = 600, rows = 720;
  const { lum, alpha } = renderBust(cols, rows, angle);
  await page.setViewportSize({ width: cols, height: rows });
  await page.setContent('<html><body style="margin:0;background:transparent"><canvas id="c"></canvas></body></html>');
  await page.evaluate(({ cols, rows, lum, alpha }) => {
    const c = document.getElementById('c');
    c.width = cols;
    c.height = rows;
    const g = c.getContext('2d');
    const im = g.createImageData(cols, rows);
    for (let i = 0; i < cols * rows; i++) {
      const v = Math.round(lum[i] * 255);
      im.data.set([v, v, v, Math.round(alpha[i] * 255)], i * 4);
    }
    g.putImageData(im, 0, 0);
  }, { cols, rows, lum: Array.from(lum), alpha: Array.from(alpha) });
  await page.locator('#c').screenshot({ path: path.join(OUT, `${name}.png`), omitBackground: true });
  console.log('wrote', `content/brand/art/src/${name}.png`);
}

// 2. Column (the hub's SVG), scaled up 3×.
{
  const { svg, width, height } = columnSvg({ shaft: 520, lightDeg: -38 });
  const s = 3;
  const sized = svg.replace('<svg', `<svg width="${width * s}" height="${height * s}"`);
  await shot(sized, width * s, height * s, path.join(OUT, 'column.png'));
}

// 3. Globe: sphere lit from the upper left, meridians and parallels as light lines.
{
  const S = 1000, R = 440, c = S / 2;
  let lines = '';
  for (let lat = -60; lat <= 60; lat += 20) {
    const y = c - R * Math.sin((lat * Math.PI) / 180);
    const rx = R * Math.cos((lat * Math.PI) / 180);
    lines += `<ellipse cx="${c}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${(rx * 0.16).toFixed(1)}"/>`;
  }
  for (let lon = 0; lon < 180; lon += 22.5) {
    const rx = Math.abs(R * Math.cos((lon * Math.PI) / 180));
    lines += `<ellipse cx="${c}" cy="${c}" rx="${rx.toFixed(1)}" ry="${R}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
    <defs><radialGradient id="sh" cx="0.36" cy="0.32" r="0.75">
      <stop offset="0" stop-color="#f4f4f4"/><stop offset="0.45" stop-color="#9a9a9a"/><stop offset="0.85" stop-color="#2a2a2a"/><stop offset="1" stop-color="#111"/></radialGradient>
      <clipPath id="cl"><circle cx="${c}" cy="${c}" r="${R}"/></clipPath></defs>
    <circle cx="${c}" cy="${c}" r="${R}" fill="url(#sh)"/>
    <g clip-path="url(#cl)" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="5">${lines}</g>
    <ellipse cx="${c}" cy="${c + R + 40}" rx="${R * 0.55}" ry="16" fill="#777"/>
  </svg>`;
  await shot(svg, S, S + 80, path.join(OUT, 'globe.png'));
}

await browser.close();
