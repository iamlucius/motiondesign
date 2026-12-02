/**
 * Procedural classical bust, defined as a signed distance field and ray-marched
 * into a small greyscale raster. Used by:
 *   - the `ditherBust` preset (slowly rotating, frames cached per angle),
 *   - <DitherFigure fallback="bust"> when no photo is present.
 */

type V3 = [number, number, number];

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

function sdEllipsoid(px: number, py: number, pz: number, rx: number, ry: number, rz: number) {
  const k0 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
  const k1 = Math.sqrt((px / (rx * rx)) ** 2 + (py / (ry * ry)) ** 2 + (pz / (rz * rz)) ** 2);
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

function sdCapsule(px: number, py: number, pz: number, a: V3, b: V3, r: number) {
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
}

function sdCylY(px: number, py: number, pz: number, r: number, y0: number, y1: number, round = 0.01) {
  const dxz = Math.sqrt(px * px + pz * pz) - r + round;
  const cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
  const dy = Math.abs(py - cy) - hy + round;
  const ox = Math.max(dxz, 0), oy = Math.max(dy, 0);
  return Math.min(Math.max(dxz, dy), 0) + Math.sqrt(ox * ox + oy * oy) - round;
}

/** The bust SDF in object space (y up, face toward +z). */
export function bustSdf(x: number, y: number, z: number): number {
  const ax = Math.abs(x);

  // Cranium + face mass
  let d = sdEllipsoid(x, y - 0.7, z + 0.01, 0.255, 0.31, 0.29);
  d = smin(d, sdEllipsoid(x, y - 0.56, z - 0.07, 0.19, 0.24, 0.21), 0.08);
  // Jaw & chin
  d = smin(d, sdEllipsoid(x, y - 0.42, z - 0.12, 0.11, 0.075, 0.09), 0.07);
  // Brow ridge
  d = smin(d, sdCapsule(x, y, z, [-0.11, 0.66, 0.215], [0.11, 0.66, 0.215], 0.03), 0.05);
  // Nose
  d = smin(d, sdCapsule(x, y, z, [0, 0.645, 0.25], [0, 0.545, 0.31], 0.028), 0.04);
  // Lips
  d = smin(d, sdCapsule(x, y, z, [-0.042, 0.47, 0.235], [0.042, 0.47, 0.235], 0.017), 0.025);
  // Eye sockets
  d = smax(d, -sdEllipsoid(ax - 0.08, y - 0.605, z - 0.25, 0.05, 0.032, 0.045), 0.035);
  // Ears
  d = smin(d, sdEllipsoid(ax - 0.245, y - 0.6, z + 0.01, 0.032, 0.07, 0.045), 0.03);

  // Hair: curls on the crown and back
  if (y > 0.6 && z < 0.2) {
    const m = Math.min(1, (y - 0.6) / 0.1) * Math.min(1, (0.2 - z) / 0.1);
    d -= 0.017 * m * Math.sin(x * 40) * Math.sin(y * 38 + 1.3) * Math.sin(z * 42 + 0.7);
    d -= 0.014 * m;
  }

  // Neck
  d = smin(d, sdCapsule(x, y, z, [0, 0.16, -0.01], [0, 0.46, 0.03], 0.105), 0.06);

  // Chest & shoulders, with a classical flat cut at the bottom
  let chest = sdEllipsoid(x, y + 0.04, z + 0.01, 0.48, 0.25, 0.23);
  chest = smin(chest, sdEllipsoid(ax - 0.3, y - 0.05, z + 0.02, 0.17, 0.12, 0.16), 0.12);
  chest = smax(chest, -(y + 0.24), 0.02);
  // Drapery folds across the chest
  if (y < 0.12 && y > -0.24) {
    chest -= 0.008 * Math.sin((x * 0.8 + y) * 30) * Math.max(0, 1 - Math.abs(x) / 0.5);
  }
  d = smin(d, chest, 0.08);

  // Socle / plinth
  const socle = sdCylY(x, y, z, 0.11, -0.36, -0.23, 0.012);
  const base = sdCylY(x, y, z, 0.24, -0.52, -0.36, 0.02);
  const step = sdCylY(x, y, z, 0.28, -0.58, -0.52, 0.012);
  d = Math.min(d, smin(socle, base, 0.04), step);
  return d;
}

/** Bounds of the bust in object space (x/z symmetric). */
export const BUST_BOUNDS = { x: 0.62, yMin: -0.6, yMax: 1.03 };

/**
 * Ray-march the bust into a greyscale buffer (0..1) with an alpha mask.
 * Orthographic camera looking down -z, object rotated by `angle` around y.
 */
export function renderBust(
  cols: number,
  rows: number,
  angle: number,
  out?: { lum: Float32Array; alpha: Float32Array },
  opts: { fit?: 'contain'; padding?: number; light?: V3 } = {},
) {
  const lum = out?.lum ?? new Float32Array(cols * rows);
  const alpha = out?.alpha ?? new Float32Array(cols * rows);
  lum.fill(0);
  alpha.fill(0);

  const pad = opts.padding ?? 0.04;
  const worldW = BUST_BOUNDS.x * 2 * (1 + pad);
  const worldH = (BUST_BOUNDS.yMax - BUST_BOUNDS.yMin) * (1 + pad);
  // Fit (contain) the world box into the raster, accounting for 1:1 cells.
  const scale = Math.min(cols / worldW, rows / worldH);
  const offX = cols / 2;
  const offY = rows; // align bottom
  const cy0 = BUST_BOUNDS.yMin - (worldH - (BUST_BOUNDS.yMax - BUST_BOUNDS.yMin)) / 2;

  const ca = Math.cos(angle), sa = Math.sin(angle);
  let L = opts.light ?? [-0.55, 0.55, 0.65];
  const ll = Math.hypot(L[0], L[1], L[2]);
  L = [L[0] / ll, L[1] / ll, L[2] / ll];
  const eps = 0.004;

  for (let j = 0; j < rows; j++) {
    const wy = cy0 + (offY - (j + 0.5)) / scale;
    if (wy < BUST_BOUNDS.yMin || wy > BUST_BOUNDS.yMax) continue;
    for (let i = 0; i < cols; i++) {
      const wx = (i + 0.5 - offX) / scale;
      if (Math.abs(wx) > BUST_BOUNDS.x) continue;
      // March from z = +1 toward -z in view space.
      let t = 0;
      let hit = false;
      let ox = 0, oy = 0, oz = 0;
      for (let s = 0; s < 48; s++) {
        const vz = 0.9 - t;
        // view -> object: rotate by -angle around y
        ox = ca * wx - sa * vz;
        oz = sa * wx + ca * vz;
        oy = wy;
        const d = bustSdf(ox, oy, oz);
        if (d < 0.0025) {
          hit = true;
          break;
        }
        t += d * 0.92;
        if (t > 1.8) break;
      }
      if (!hit) continue;
      // Normal (tetrahedral), object space
      const k1 = bustSdf(ox + eps, oy - eps, oz - eps);
      const k2 = bustSdf(ox - eps, oy - eps, oz + eps);
      const k3 = bustSdf(ox - eps, oy + eps, oz - eps);
      const k4 = bustSdf(ox + eps, oy + eps, oz + eps);
      let nx = k1 - k2 - k3 + k4;
      let ny = -k1 - k2 + k3 + k4;
      let nz = -k1 + k2 - k3 + k4;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      // object -> view
      const vnx = ca * nx + sa * nz;
      const vnz = -sa * nx + ca * nz;
      const vny = ny;
      const diff = Math.max(0, vnx * L[0] + vny * L[1] + vnz * L[2]);
      const rim = Math.pow(1 - Math.max(0, vnz), 3) * 0.35;
      const top = Math.max(0, vny) * 0.12;
      const v = Math.min(1, 0.06 + diff * 0.92 + rim + top);
      const idx = j * cols + i;
      lum[idx] = v;
      alpha[idx] = 1;
    }
  }
  return { lum, alpha };
}
