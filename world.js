// Stadt Tycoon 3D – 3D-Welt (three.js r160). Liest den Spielzustand nur, ändert ihn nie.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

const CENTERS = [[0, 0], [31, 0], [0, -31], [31, -31]];
const SHOP_X = [-8.5, 0, 8.5];
const FRONT = 8.5, RING = 12;
const SPEED = 2.5, MAX_CUST = 45, CUST_SLOTS = 54, STROLL_SLOTS = 16, STAFF_SLOTS = 60;
const P_CAP = CUST_SLOTS + STROLL_SLOTS + STAFF_SLOTS;
const FH = 2.0;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);
const backOut = t => { const c = 1.9; t = clamp(t, 0, 1) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const rnd = arr => arr[Math.floor(Math.random() * arr.length)];
function seeded(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- Geometrie-Baukasten (zusammengeführt, Vertex-Farben) ----------
const ni = g => { const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose(); n.deleteAttribute('uv'); return n; };
const G = {
  box: ni(new THREE.BoxGeometry(1, 1, 1)),
  cyl: ni(new THREE.CylinderGeometry(1, 1, 1, 12)),
  cyl6: ni(new THREE.CylinderGeometry(1, 1, 1, 6)),
  tri: ni(new THREE.CylinderGeometry(1, 1, 1, 3)),
  cone: ni(new THREE.ConeGeometry(1, 1, 12)),
  sph: ni(new THREE.SphereGeometry(1, 12, 8)),
  ico: ni(new THREE.IcosahedronGeometry(1, 0)),
  tor: ni(new THREE.TorusGeometry(1, 0.3, 8, 20)),
  half: ni(new THREE.TorusGeometry(1, 0.12, 6, 14, Math.PI)),
  pyr: ni(new THREE.ConeGeometry(1, 1, 4)),
  disc: ni(new THREE.CylinderGeometry(1, 1, 1, 24)),
  prism: (() => {
    const A = [-.5, 0, .5], B = [.5, 0, .5], C = [.5, 0, -.5], D = [-.5, 0, -.5], E = [-.5, 1, 0], F = [.5, 1, 0];
    const p = [A, B, F, A, F, E, C, D, E, C, E, F, D, A, E, B, C, F, A, D, C, A, C, B].flat();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  })()
};
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _nm = new THREE.Matrix3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    _nm.getNormalMatrix(_m);
    const P = geo.attributes.position.array, N = geo.attributes.normal.array;
    const c = color instanceof THREE.Color ? color : _c.set(color);
    for (let k = 0; k < P.length; k += 3) {
      _v.fromArray(P, k).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromArray(N, k).applyMatrix3(_nm).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  bx(color, x, y0, z, w, h, d, ry = 0) { return this.add(G.box, color, x, y0 + h / 2, z, w, h, d, 0, ry, 0); }
  // einzelnes Dreieck (für Wimpel/Schnüre, doppelseitiges Material)
  tri(color, a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const col = color instanceof THREE.Color ? color : _c.set(color);
    for (const p of [a, b, c]) { this.p.push(p[0], p[1], p[2]); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// ---------- Canvas-Helfer ----------
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function fit(g, text, maxW, size, weight = 800) { let s = size; for (;;) { g.font = `${weight} ${s}px ${FONT}`; if (s <= 12 || g.measureText(text).width <= maxW) return s; s -= 2; } }
function makeCanvas(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { cv, g: cv.getContext('2d'), tex };
}
function shade(hex, f) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, f); return '#' + c.getHexString(); }

// ---------- Ladenbau: festes Optik-Stufensystem (alle 10 Stufen neue Optik) ----------
export const LOOK_STEP = 10;
export const LOOK_MAX = 10;
export const LOOK_NAMES = ['Einfache Bude', 'Markise', 'Dachschild', 'Blumen & Tische', '1. Obergeschoss', 'Leuchtreklame', 'Schaufenster-Anbau', '2. Obergeschoss', 'Dachterrasse', 'Scheinwerfer & Fahnen', 'Goldene Fassade'];
export function lookTier(level) { return Math.max(0, Math.min(LOOK_MAX, Math.floor((Number(level) || 0) / LOOK_STEP))); }
export function nextLookLevel(level) { const t = lookTier(level); return t >= LOOK_MAX ? null : (t + 1) * LOOK_STEP; }

const SPEC = [
  { W: 3.6, D: 3.0, sym: 'lemon' },
  { W: 4.6, D: 4.0, sym: 'pretzel', gable: '#b5502f' },
  { W: 4.4, D: 3.8, sym: 'ice' },
  { W: 4.8, D: 4.2, sym: 'pizza' },
  { W: 4.6, D: 4.0, sym: 'flower', gable: '#7fcfa8' },
  { W: 4.6, D: 4.2, sym: 'books' },
  { W: 5.4, D: 4.8, sym: 'reel' },
  { W: 5.2, D: 4.6, sym: 'phones' },
  { W: 5.2, D: 4.6, sym: 'dumbbell' },
  { W: 5.6, D: 5.0, sym: 'hotel', base: 1, up: 2 },
  { W: 5.8, D: 5.0, sym: 'mall' },
  { W: 5.4, D: 5.0, sym: 'rocket' }
];
const GLASS = '#a9dcf2', DARKWOOD = '#6b4a3a', WHITE = '#ffffff', GOLD = '#ffc928', WOOD = '#9a7b5a';

function windowAt(b, x, yc, z, w, h, side = 0, frame = WHITE) {
  if (side) { b.bx(frame, x, yc - h / 2 - 0.06, z, 0.06, h + 0.12, w + 0.12); b.bx(GLASS, x + side * 0.03, yc - h / 2, z, 0.06, h, w); }
  else { b.bx(frame, x, yc - h / 2 - 0.06, z, w + 0.12, h + 0.12, 0.06); b.bx(GLASS, x, yc - h / 2, z + 0.03, w, h, 0.06); }
}

function symbol(b, kind, y, s, col) {
  switch (kind) {
    case 'lemon':
      b.add(G.cyl, '#8a6a3a', 0, y + 0.25 * s, 0, 0.07 * s, 0.5 * s, 0.07 * s);
      b.add(G.sph, '#ffd83a', 0, y + 1.05 * s, 0, 1.0 * s, 0.72 * s, 0.72 * s);
      b.add(G.sph, '#f7c600', 1.0 * s, y + 1.05 * s, 0, 0.18 * s, 0.16 * s, 0.16 * s);
      b.add(G.sph, '#f7c600', -1.0 * s, y + 1.05 * s, 0, 0.18 * s, 0.16 * s, 0.16 * s);
      b.add(G.sph, '#4caf50', 0.25 * s, y + 1.78 * s, 0, 0.42 * s, 0.09 * s, 0.2 * s, 0, 0, 0.45);
      b.add(G.box, '#fffbe0', 0, y + 1.05 * s, 0.7 * s, 0.9 * s, 0.05 * s, 0.05 * s);
      return 1.9 * s;
    case 'pretzel':
      b.add(G.tor, '#b5652b', -0.42 * s, y + 0.75 * s, 0, 0.48 * s, 0.48 * s, 0.5 * s);
      b.add(G.tor, '#b5652b', 0.42 * s, y + 0.75 * s, 0, 0.48 * s, 0.48 * s, 0.5 * s);
      b.add(G.cyl, '#b5652b', 0, y + 0.42 * s, 0, 0.13 * s, 0.9 * s, 0.13 * s, 0, 0, Math.PI / 2);
      for (const [x, yy] of [[-0.6, 1.0], [0.3, 1.15], [0.65, 0.5], [-0.3, 0.42], [-0.75, 0.6], [0.8, 0.95]]) b.add(G.box, WHITE, x * s, y + yy * s, 0.15 * s, 0.07 * s, 0.07 * s, 0.07 * s);
      return 1.35 * s;
    case 'ice':
      b.add(G.cone, '#e3a857', 0, y + 0.75 * s, 0, 0.5 * s, 1.5 * s, 0.5 * s, Math.PI, 0, 0);
      b.add(G.sph, '#ff8fc7', 0, y + 1.65 * s, 0, 0.56 * s, 0.5 * s, 0.56 * s);
      b.add(G.sph, '#9be8c8', 0, y + 2.25 * s, 0, 0.46 * s, 0.42 * s, 0.46 * s);
      b.add(G.sph, '#e8202a', 0, y + 2.75 * s, 0, 0.14 * s, 0.14 * s, 0.14 * s);
      return 2.9 * s;
    case 'pizza': {
      const th = 1.15, cy = y + 1.25 * s, S = 1.1 * s;
      const at = (lx, ly, lz) => [lx * S, cy + ly * Math.cos(th) - lz * S * Math.sin(th), ly * Math.sin(th) + lz * S * Math.cos(th)];
      b.add(G.cyl, '#8a6a3a', 0, y + 0.3 * s, -0.3 * s, 0.07 * s, 0.6 * s, 0.07 * s);
      b.add(G.tri, '#d9963f', ...at(0, -0.04, -0.06), S * 1.12, 0.16 * s, S * 1.12, th, 0, 0);
      b.add(G.tri, '#ffcf4a', ...at(0, 0.02, 0.02), S, 0.16 * s, S, th, 0, 0);
      for (const [lx, lz] of [[0, -0.28], [-0.33, -0.35], [0.33, -0.33], [0.02, 0.22]]) b.add(G.cyl, '#d62f22', ...at(lx, 0.12 * s, lz), 0.15 * s, 0.05 * s, 0.15 * s, th, 0, 0);
      return 2.4 * s;
    }
    case 'flower':
      b.add(G.cyl, '#3f9a3a', 0, y + 0.65 * s, 0, 0.07 * s, 1.3 * s, 0.07 * s);
      b.add(G.sph, '#4caf50', 0.3 * s, y + 0.55 * s, 0, 0.32 * s, 0.1 * s, 0.16 * s, 0, 0, 0.5);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.add(G.sph, k % 2 ? '#ff6fae' : '#ff8fc0', Math.cos(a) * 0.5 * s, y + 1.55 * s + Math.sin(a) * 0.5 * s, 0, 0.32 * s, 0.32 * s, 0.14 * s); }
      b.add(G.sph, '#ffd43b', 0, y + 1.55 * s, 0.06 * s, 0.3 * s, 0.3 * s, 0.18 * s);
      return 2.2 * s;
    case 'books': {
      const bk = [['#d64545', 1.7, 0, 0], ['#3b6fd8', 1.55, 0.18, 0.15], ['#3fae4e', 1.45, -0.12, -0.1]];
      let yy = y;
      for (const [c, w, ry, ox] of bk) { b.add(G.box, c, ox * s, yy + 0.17 * s, 0, w * s, 0.34 * s, 1.1 * s, 0, ry, 0); b.add(G.box, '#fffaf0', ox * s, yy + 0.17 * s, 0, (w - 0.12) * s, 0.24 * s, 1.14 * s, 0, ry, 0); yy += 0.34 * s; }
      b.add(G.box, '#f4ecd8', -0.35 * s, yy + 0.12 * s, 0, 0.72 * s, 0.05 * s, 0.9 * s, 0, 0, 0.3);
      b.add(G.box, '#f4ecd8', 0.35 * s, yy + 0.12 * s, 0, 0.72 * s, 0.05 * s, 0.9 * s, 0, 0, -0.3);
      return yy - y + 0.4 * s;
    }
    case 'reel':
      b.add(G.box, '#2a2a33', 0, y + 0.3 * s, 0, 0.3 * s, 0.6 * s, 0.3 * s);
      b.add(G.cyl, '#3b3b48', 0, y + 1.25 * s, 0, 0.95 * s, 0.22 * s, 0.95 * s, Math.PI / 2, 0, 0);
      b.add(G.cyl, '#cfd0e6', 0, y + 1.25 * s, 0.05 * s, 0.18 * s, 0.24 * s, 0.18 * s, Math.PI / 2, 0, 0);
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3; b.add(G.cyl, '#e9e9f5', Math.cos(a) * 0.55 * s, y + 1.25 * s + Math.sin(a) * 0.55 * s, 0.04 * s, 0.22 * s, 0.24 * s, 0.22 * s, Math.PI / 2, 0, 0); }
      b.add(G.box, '#26262e', 1.1 * s, y + 0.5 * s, 0.05 * s, 0.9 * s, 0.32 * s, 0.04 * s, 0, 0, -0.6);
      return 2.3 * s;
    case 'phones':
      b.add(G.half, '#3a3f4a', 0, y + 0.55 * s, 0, 0.85 * s, 0.95 * s, 0.85 * s);
      for (const sx of [-1, 1]) { b.add(G.cyl, '#1e90ff', sx * 0.85 * s, y + 0.5 * s, 0, 0.36 * s, 0.32 * s, 0.36 * s, 0, 0, Math.PI / 2); b.add(G.cyl, '#22252b', sx * 0.68 * s, y + 0.5 * s, 0, 0.28 * s, 0.1 * s, 0.28 * s, 0, 0, Math.PI / 2); }
      return 1.7 * s;
    case 'dumbbell':
      b.add(G.box, '#3a3f4a', -0.9 * s, y, 0, 0.2 * s, 0.6 * s, 0.3 * s); b.add(G.box, '#3a3f4a', 0.9 * s, y, 0, 0.2 * s, 0.6 * s, 0.3 * s);
      b.add(G.cyl, '#c9cdd6', 0, y + 0.75 * s, 0, 0.08 * s, 2.3 * s, 0.08 * s, 0, 0, Math.PI / 2);
      for (const sx of [-1, 1]) { b.add(G.cyl, '#ff7a00', sx * 0.72 * s, y + 0.75 * s, 0, 0.5 * s, 0.2 * s, 0.5 * s, 0, 0, Math.PI / 2); b.add(G.cyl, '#2b2f38', sx * 0.95 * s, y + 0.75 * s, 0, 0.38 * s, 0.2 * s, 0.38 * s, 0, 0, Math.PI / 2); }
      return 1.4 * s;
    case 'hotel':
      b.bx('#00a396', 0, y, 0, 2.6 * s, 1.5 * s, 0.25 * s);
      b.bx(WHITE, -0.55 * s, y + 0.25 * s, 0.13 * s, 0.25 * s, 1.0 * s, 0.05);
      b.bx(WHITE, 0.55 * s, y + 0.25 * s, 0.13 * s, 0.25 * s, 1.0 * s, 0.05);
      b.bx(WHITE, 0, y + 0.65 * s, 0.13 * s, 0.9 * s, 0.22 * s, 0.05);
      for (const sx of [-1, 0, 1]) b.add(G.ico, GOLD, sx * 0.55 * s, y + 1.8 * s, 0, 0.18 * s, 0.18 * s, 0.08 * s);
      return 2.0 * s;
    case 'mall':
      b.bx('#e0218a', 0, y + 0.1 * s, 0, 1.4 * s, 1.3 * s, 0.6 * s);
      b.add(G.half, '#a8156a', 0, y + 1.4 * s, 0, 0.42 * s, 0.6 * s, 0.6 * s);
      b.bx(WHITE, 0, y + 0.55 * s, 0.31 * s, 0.5 * s, 0.5 * s, 0.03);
      return 2.0 * s;
    case 'rocket':
      b.bx('#9aa0ad', 0, y, 0, 1.8 * s, 0.25 * s, 1.8 * s);
      b.add(G.cone, '#ff9d2e', 0, y + 0.45 * s, 0, 0.3 * s, 0.4 * s, 0.3 * s, Math.PI, 0, 0);
      b.add(G.cyl, '#f5f7ff', 0, y + 1.7 * s, 0, 0.42 * s, 2.3 * s, 0.42 * s);
      b.add(G.cone, '#e8303a', 0, y + 3.25 * s, 0, 0.42 * s, 0.8 * s, 0.42 * s);
      for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; b.add(G.box, '#e8303a', Math.sin(a) * 0.5 * s, y + 0.85 * s, Math.cos(a) * 0.5 * s, 0.08 * s, 0.7 * s, 0.45 * s, 0, a, 0); }
      b.add(G.sph, '#56b4ff', 0, y + 2.1 * s, 0.38 * s, 0.17 * s, 0.17 * s, 0.08 * s);
      b.add(G.cyl, WHITE, 0, y + 2.1 * s, 0.34 * s, 0.22 * s, 0.05 * s, 0.22 * s, Math.PI / 2, 0, 0);
      return 3.7 * s;
  }
  return 0;
}

const _white = new THREE.Color('#ffffff'), _muted = new THREE.Color('#cdbfa8');
// Liefert Hauptgeometrie (Vertex-Farben), Leucht-Geometrie (ab Tier 5) und Lichtkegel (ab Tier 9)
function buildShopGeo(i, t, shopColor) {
  const S = SPEC[i], b = new Builder(), gl = new Builder(), bm = new Builder();
  const W = S.W, D = S.D, z0 = -D / 2, col = shopColor, gold = t >= 10;
  const wall = t >= 1 ? col.clone().lerp(_white, 0.14) : col.clone().lerp(_muted, 0.7);
  const wall2 = wall.clone().multiplyScalar(0.93);
  const trim = gold ? GOLD : t >= 1 ? '#fff6e6' : WOOD;
  const dark = col.clone().multiplyScalar(0.62);
  const frame = gold ? GOLD : WHITE;
  const ups = (S.base || 0) + (t >= 4 ? S.up || 1 : 0) + (t >= 7 ? S.up || 1 : 0);
  const wings = t >= 6, Wf = wings ? W + 1.7 : W;
  // Sockel + Erdgeschoss
  b.bx(t >= 1 ? '#d9cfbf' : '#b8ad9c', 0, 0, z0, W + 0.3, 0.2, D + 0.3);
  b.bx(wall, 0, 0.2, z0, W, 2.8, D);
  if (t === 0) for (const sx of [-1, 1]) b.bx(WOOD, sx * (W / 2 - 0.05), 0.2, -0.05, 0.16, 2.8, 0.16);
  // Tür
  if (gold) b.bx(GOLD, 0, 0.2, 0.0, 1.25, 1.95, 0.08);
  b.bx(DARKWOOD, 0, 0.2, 0.02, 1.05, 1.8, 0.1);
  b.bx(GLASS, 0, 0.9, 0.06, 0.6, 0.8, 0.06);
  if (t === 0) windowAt(b, -W / 4 - 0.35, 1.55, -0.02, 0.75, 0.65, 0, WOOD);
  else {
    for (const sx of [-1, 1]) {
      const ww = W / 2 - 1.3, xx = sx * (0.65 + ww / 2 + 0.05);
      b.bx(dark, xx, 0.2, 0.02, ww + 0.15, 0.5, 0.12); b.bx(frame, xx, 0.7, 0.0, ww + 0.15, 1.25, 0.08); b.bx(GLASS, xx, 0.76, 0.04, ww, 1.12, 0.06);
    }
    for (let k = 0; k < 2; k++) { const m = Math.max(1, Math.floor(D / 1.8)); for (let j = 0; j < m; j++) windowAt(b, (k ? 1 : -1) * (W / 2 - 0.05), 1.55, -D / m * (j + 0.5), 0.7, 1.0, k ? 1 : -1, frame); }
    b.bx(trim, 0, 2.88, z0, W + 0.06, 0.12, D + 0.06);
  }
  // Obergeschosse
  let y = 3.0;
  for (let f = 0; f < ups; f++) {
    b.bx(f % 2 ? wall : wall2, 0, y, z0, W - 0.1, 2.4, D - 0.1);
    if (t >= 1) b.bx(trim, 0, y + 2.28, z0, W + 0.05, 0.12, D + 0.05);
    const n = Math.max(1, Math.floor(W / 1.45)), sp = W / n;
    for (let k = 0; k < n; k++) windowAt(b, -W / 2 + sp * (k + 0.5), y + 1.25, -0.05, 0.72, 1.1, 0, frame);
    const m = Math.max(1, Math.floor(D / 1.6)), sq = D / m;
    for (let k = 0; k < m; k++) for (const sx of [-1, 1]) windowAt(b, sx * (W / 2 - 0.05), y + 1.25, -sq * (k + 0.5), 0.72, 1.1, sx, frame);
    y += 2.4;
  }
  // Schild
  const signW = t === 0 ? Math.min(W - 1.0, 2.5) : Math.min(W - 0.5, 4.4);
  const signH = signW * 88 / 512, signY = t === 0 ? 2.45 : 2.66;
  b.bx(t === 0 ? '#7a5a3e' : col.clone().multiplyScalar(0.8), 0, signY - signH / 2 - 0.07, 0.03, signW + 0.16, signH + 0.14, 0.06);
  // Tresen (funktional, immer da)
  if (t === 0) { b.bx('#b08a62', 0, 0.2, 1.1, 3.4, 0.58, 0.42); b.bx('#8a6a4a', 0, 0.78, 1.1, 3.5, 0.08, 0.5); }
  else { b.bx('#f3ead8', 0, 0.2, 1.1, 3.4, 0.58, 0.42); b.bx(col, 0, 0.2, 1.32, 3.42, 0.42, 0.02); b.bx(gold ? GOLD : dark, 0, 0.78, 1.1, 3.55, 0.08, 0.52); }
  // Tier 1: Markise
  if (t >= 1) {
    const n = Math.max(5, Math.round(W / 0.55)), sw = W / n;
    for (let k = 0; k < n; k++) {
      const x = -W / 2 + sw * (k + 0.5), c = k % 2 ? WHITE : col;
      b.add(G.box, c, x, 2.12, 0.4, sw + 0.002, 0.06, 0.86, 0.36, 0, 0);
      b.add(G.cyl, c, x, 1.97, 0.81, sw / 2, 0.06, sw / 2, Math.PI / 2, 0, 0);
    }
  }
  // Tier 3: Blumenkästen + Bistrotisch
  if (t >= 3) {
    for (const sx of [-1, 1]) {
      const x = sx * (wings ? W / 2 + 0.45 : W / 2 + 0.15), z = wings ? 0.42 : 0.55;
      b.bx('#8d5a3b', x, 0.2, z, 0.5, 0.42, 0.5);
      for (let k = 0; k < 3; k++) b.add(G.ico, ['#ff6b8a', '#ffd43b', '#b197fc'][k], x + (k - 1) * 0.14, 0.72, z + (k % 2) * 0.08, 0.14, 0.14, 0.14);
      b.add(G.ico, '#58b947', x, 0.66, z, 0.26, 0.16, 0.26);
    }
    const tx = -2.45, tz = 2.15;
    b.add(G.cyl, gold ? GOLD : WHITE, tx, 0.95, tz, 0.36, 0.05, 0.36); b.add(G.cyl, '#555', tx, 0.58, tz, 0.04, 0.72, 0.04); b.add(G.cyl, '#555', tx, 0.23, tz, 0.2, 0.04, 0.2);
    for (const dx of [-0.55, 0.55]) { b.bx(col, tx + dx, 0.2, tz, 0.08, 0.46, 0.08); b.bx(col, tx + dx, 0.62, tz, 0.34, 0.06, 0.34); b.bx(col, tx + dx * 1.3, 0.62, tz, 0.05, 0.45, 0.34); }
  }
  // Tier 6: Schaufenster-Anbau (Seitenflügel)
  if (wings) for (const sx of [-1, 1]) {
    const x = sx * (W / 2 + 0.42), wd = D * 0.82, wz = -wd / 2;
    b.bx(wall2, x, 0.2, wz, 0.85, 2.3, wd);
    b.bx(gold ? GOLD : col, x, 2.5, wz, 0.95, 0.16, wd + 0.1);
    b.bx(frame, x, 0.45, 0.0, 0.7, 1.75, 0.06); b.bx(GLASS, x, 0.53, 0.03, 0.56, 1.6, 0.06);
    b.add(G.ico, ['#ff6b8a', '#ffd43b'][sx > 0 ? 1 : 0], x, 0.85, -0.2, 0.18, 0.18, 0.18);
  }
  // Dach
  const terrace = t >= 8, gable = S.gable && t >= 2 && !terrace;
  let top;
  if (gable) { b.add(G.prism, S.gable, 0, y, z0, W + 0.5, 1.7, D + 0.6); if (S.sym === 'pretzel') b.bx('#9a8a80', W / 2 - 1.0, y + 0.4, z0 - 0.6, 0.5, 1.6, 0.5); top = y + 1.7; }
  else if (t === 0) { b.bx('#8f8a84', 0, y, z0, W + 0.3, 0.18, D + 0.3); top = y + 0.18; }
  else { b.bx(trim, 0, y, z0, W + 0.3, 0.32, D + 0.3); b.bx(t >= 8 ? '#c9b79a' : wall, 0, y + 0.32, z0, W - 0.2, 0.08, D - 0.2); top = y + 0.4; }
  // Tier 8: Dachterrasse
  if (terrace) {
    const rc = gold ? GOLD : WHITE, hw = W / 2 + 0.05, hd = D / 2 + 0.05;
    for (let k = 0; k <= 6; k++) { const x = -hw + 2 * hw * k / 6; b.bx(rc, x, top, 0.05, 0.06, 0.6, 0.06); b.bx(rc, x, top, -D - 0.05, 0.06, 0.6, 0.06); }
    for (let k = 1; k < 5; k++) { const z = 0.05 - (D + 0.1) * k / 5; b.bx(rc, -hw, top, z, 0.06, 0.6, 0.06); b.bx(rc, hw, top, z, 0.06, 0.6, 0.06); }
    b.bx(rc, 0, top + 0.55, 0.05, 2 * hw, 0.06, 0.06); b.bx(rc, 0, top + 0.55, -D - 0.05, 2 * hw, 0.06, 0.06);
    b.bx(rc, -hw, top + 0.55, z0, 0.06, 0.06, 2 * hd); b.bx(rc, hw, top + 0.55, z0, 0.06, 0.06, 2 * hd);
    for (const [x, z] of [[-hw + 0.35, -0.35], [hw - 0.35, -0.35], [hw - 0.35, -D + 0.4]]) { b.add(G.cyl, '#c46a3c', x, top + 0.2, z, 0.2, 0.4, 0.2); b.add(G.ico, '#4caf50', x, top + 0.62, z, 0.32, 0.36, 0.32); }
    const px = -hw + 1.0, pz = -0.9;
    b.add(G.cyl, '#777', px, top + 0.75, pz, 0.04, 1.5, 0.04);
    for (let k = 0; k < 8; k++) b.add(G.cone, k % 2 ? WHITE : col, px, top + 1.65, pz, 0.95, 0.4, 0.95, 0, k * Math.PI / 4, 0);
    b.add(G.cyl, WHITE, px, top + 0.55, pz, 0.3, 0.04, 0.3);
  }
  // Tier 2: Dachsymbol
  let symTop = top;
  if (t >= 2) {
    const symBase = gable && (S.sym === 'pretzel' || S.sym === 'flower') ? top - 0.15 : top;
    const oz = gable ? 0 : terrace ? -D * 0.28 : -0.4;
    const b2 = new Builder(); const h = symbol(b2, S.sym, symBase, gold ? 1.12 : 1, col);
    for (let k = 2; k < b2.p.length; k += 3) b2.p[k] += oz;
    b.p.push(...b2.p); b.n.push(...b2.n); b.c.push(...b2.c);
    symTop = Math.max(top, symBase + h);
  }
  // Tier 5: Leuchtreklame + Lichterkette (sanft leuchtend)
  if (t >= 5) {
    const nc = ['#ff4fa3', '#48e5ff'][i % 2];
    gl.bx(nc, 0, signY + signH / 2 + 0.06, 0.09, signW + 0.4, 0.11, 0.06); gl.bx(nc, 0, signY - signH / 2 - 0.17, 0.09, signW + 0.4, 0.11, 0.06);
    gl.bx(nc, -signW / 2 - 0.17, signY - signH / 2 - 0.17, 0.09, 0.11, signH + 0.34, 0.06); gl.bx(nc, signW / 2 + 0.17, signY - signH / 2 - 0.17, 0.09, 0.11, signH + 0.34, 0.06);
    const n = Math.round(Wf / 0.42), bulbs = ['#fff1a8', '#ffb3d1', '#b8f0ff', '#ffd27a'];
    for (let k = 0; k <= n; k++) { const x = -Wf / 2 + Wf * k / n, sag = Math.sin(k / n * Math.PI * 4) * 0.06; gl.add(G.sph, bulbs[k % 4], x, 1.86 - Math.abs(sag), 0.92, 0.095, 0.095, 0.095); }
    const m = Math.round((W + 0.3) / 0.45);
    for (let k = 0; k <= m; k++) gl.add(G.sph, bulbs[(k + 2) % 4], -W / 2 - 0.15 + (W + 0.3) * k / m, y + 0.38, 0.17, 0.095, 0.095, 0.095);
  }
  // Tier 9: Scheinwerfer + Fahnen
  let flagTop = symTop;
  if (t >= 9) {
    const fy = top + (terrace ? 0 : 0);
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 - 0.25), z = -D + 0.3;
      b.add(G.cyl, '#d9d9d9', x, fy + 1.6, z, 0.06, 3.2, 0.06);
      b.add(G.box, sx < 0 ? col : (gold ? GOLD : WHITE), x - sx * 0.65, fy + 2.75, z, 1.3, 0.8, 0.04); b.add(G.box, sx < 0 ? WHITE : col, x - sx * 0.65, fy + 2.75, z, 1.32, 0.18, 0.05);
      b.add(G.sph, GOLD, x, fy + 3.25, z, 0.1, 0.1, 0.1);
      const lx = sx * (W / 2 - 0.3), lz = -0.35;
      b.add(G.box, '#3a3f4a', lx, fy + 0.15, lz, 0.3, 0.3, 0.3);
      b.add(G.cyl, '#2b2f38', lx, fy + 0.45, lz, 0.17, 0.35, 0.17, 0, 0, sx * 0.35);
      gl.add(G.cyl, '#fff6c8', lx - sx * 0.07, fy + 0.62, lz, 0.13, 0.03, 0.13, 0, 0, sx * 0.35);
      bm.add(G.cone, '#fff4c0', lx - sx * 1.2, fy + 3.9, lz - 0.4, 0.9, 6.6, 0.9, -0.12, 0, Math.PI + sx * 0.35);
    }
    flagTop = Math.max(symTop, fy + 3.3);
  }
  // Tier 10: goldene Akzente an der Fassade
  if (gold) {
    for (const sx of [-1, 1]) b.bx(GOLD, sx * (W / 2 + 0.02), 0.2, -0.02, 0.14, y - 0.2, 0.14);
    b.bx(GOLD, 0, 2.94, 0.02, W + 0.1, 0.08, 0.08);
    b.add(G.ico, GOLD, 0, y + 0.55, 0.1, 0.22, 0.22, 0.08);
  }
  return { geo: b.build(), glow: gl.p.length ? gl.build() : null, beam: bm.p.length ? bm.build() : null, top: Math.max(flagTop, top), signW, signH, signY, W: Wf, D };
}

function buildLotGeo(W) {
  const b = new Builder(), w = 6.6, d = 5.0;
  b.bx('#b9946a', 0, 0.0, -d / 2, w, 0.2, d);
  for (let k = 0; k < 7; k++) b.add(G.ico, '#a07f58', -2.4 + k * 0.8, 0.22, -1.5 - (k % 3) * 0.9, 0.35, 0.12, 0.3);
  b.add(G.cone, '#d8b77f', -1.6, 0.55, -3.3, 1.0, 0.7, 0.8);
  b.bx('#c79a6a', 1.6, 0.2, -3.4, 1.4, 0.18, 1.0); b.bx('#d26b4a', 1.6, 0.38, -3.4, 1.2, 0.4, 0.8);
  // Absperrung
  const posts = [];
  for (let k = 0; k <= 6; k++) posts.push([-w / 2 + k * w / 6, 0.15]);
  for (let k = 1; k <= 4; k++) posts.push([w / 2, 0.15 - k * d / 4]), posts.push([-w / 2, 0.15 - k * d / 4]);
  for (const [x, z] of posts) b.bx('#666', x, 0.2, z, 0.1, 0.8, 0.1);
  for (let k = 0; k < 6; k++) for (let s = 0; s < 3; s++) b.bx(s % 2 ? WHITE : '#ff5a3c', -w / 2 + k * w / 6 + (s + 0.5) * w / 18, 0.62, 0.15, w / 18, 0.16, 0.05);
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) for (let s = 0; s < 3; s++) b.bx(s % 2 ? WHITE : '#ff5a3c', sx * w / 2, 0.62, 0.15 - k * d / 4 - (s + 0.5) * d / 12, 0.05, 0.16, d / 12);
  for (const x of [-2.9, 2.9]) { b.add(G.cone, '#ff7a1a', x, 0.55, 0.9, 0.22, 0.7, 0.22); b.add(G.cyl, WHITE, x, 0.6, 0.9, 0.14, 0.1, 0.14); b.bx('#ff7a1a', x, 0.15, 0.9, 0.45, 0.06, 0.45); }
  return b.build();
}

// ---------- Rathaus & Stadtprojekte (feste, kollisionsfreie Plätze) ----------
const HALL = { x: 0, z: -9.2 }, SCHOOL = { x: -5.25, z: -9.05 }, BANK = { x: 5.25, z: -9.05 };
const HALL_TOP = 13.3;
const BUS_STOPS = [{ x: 7.5, z: 19.15, d: 0 }, { x: 38.6, z: 19.15, d: 1 }];
// Werbeflächen außerhalb der Straßen (Grünstreifen): b = Plakatwand, c = Litfaßsäule
const AD_SLOTS = [
  [-1.6, 19.7, 'b', 0, 0], [-5.3, 19.5, 'c', 0, 0], [-9.2, 19.7, 'b', 0, 0], [2.9, 19.7, 'b', 0, 0], [11.3, 19.5, 'c', 0, 0],
  [-20.3, -5, 'b', Math.PI / 2, 0], [-20.3, 1, 'c', 0, 0], [-20.3, 7, 'b', Math.PI / 2, 0],
  [22.4, 19.7, 'b', 0, 1], [26.5, 19.5, 'c', 0, 1], [30.6, 19.7, 'b', 0, 1], [34.6, 19.5, 'c', 0, 1], [42.6, 19.5, 'c', 0, 1],
  [-20.3, -26, 'b', Math.PI / 2, 2], [-20.3, -31, 'c', 0, 2], [-20.3, -36, 'b', Math.PI / 2, 2], [-20.3, -41, 'c', 0, 2]
].map(([x, z, k, ry, d], n) => ({ x, z, k, ry, d, n }));
const PROJ_IDS = ['ads', 'bus', 'park', 'school', 'bank'];
// Textur-Atlas (512²) für Schilder, Plakate, Preisschilder, Noten
const ATLAS = 512;
const REG = { hall: [0, 0, 512, 64], school: [0, 64, 256, 64], bank: [256, 64, 256, 64], coin: [0, 128, 64, 64], bus: [64, 128, 64, 64], note: [128, 128, 64, 64], cheap: [256, 128, 128, 64], premium: [384, 128, 128, 64] };
const POSTERS = [[0, 256, 256, 128], [256, 256, 256, 128], [0, 384, 256, 128], [256, 384, 256, 128]];
function quad(q, reg, cx, cy, cz, w, h, ry = 0) {
  const [rx, ry0, rw, rh] = reg, e = 1.5 / ATLAS;
  const u0 = rx / ATLAS + e, u1 = (rx + rw) / ATLAS - e, v1 = 1 - ry0 / ATLAS - e, v0 = 1 - (ry0 + rh) / ATLAS + e;
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, ly) => [cx + lx * c, cy + ly, cz - lx * s];
  const A = P(-w / 2, -h / 2), B = P(w / 2, -h / 2), C = P(w / 2, h / 2), D = P(-w / 2, h / 2);
  q.p.push(...A, ...B, ...C, ...A, ...C, ...D); q.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  return q;
}
function quadGeo(q) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2));
  g.computeBoundingSphere(); return g;
}
function clock(b, x, y, z, side) {
  const ax = side ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
  const o = d => (side ? [x + side * d, y, z] : [x, y, z + d]);
  b.add(G.disc, '#3b3f48', ...o(0.02), 0.74, 0.05, 0.74, ...ax);
  b.add(G.disc, '#fffdf4', ...o(0.05), 0.64, 0.04, 0.64, ...ax);
  const ink = '#2b2d42';
  const bar = (len, w, a, r0 = 0) => {
    const u = -Math.sin(a), v = Math.cos(a), m = r0 + len / 2;
    if (side) b.add(G.box, ink, x + side * 0.085, y + v * m, z - side * u * m, 0.03, len, w, side * a, 0, 0);
    else b.add(G.box, ink, x + u * m, y + v * m, z + 0.085, w, len, 0.03, 0, 0, a);
  };
  for (let k = 0; k < 4; k++) bar(0.12, 0.06, k * Math.PI / 2, 0.44);
  bar(0.5, 0.05, 0.12); bar(0.34, 0.07, Math.PI / 3);
}
function buildHall(b) {
  const X = HALL.x, Z = HALL.z, y0 = 0.13, yb = y0 + 0.3, fz = Z + 1.5;
  const WALL = '#f6e7c8', TRIM = '#ffffff', STONE = '#d6ccbb', ROOF = '#5b6b82', COPPER = '#5fae98';
  b.bx(STONE, X, y0, Z, 7.4, 0.3, 3.4);
  b.bx(WALL, X, yb, Z, 7.0, 4.8, 3.0);
  b.bx(TRIM, X, yb + 2.3, Z, 7.08, 0.14, 3.08);
  b.bx(TRIM, X, yb + 4.62, Z, 7.24, 0.24, 3.24);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.bx(TRIM, X + sx * 3.42, yb, Z + sz * 1.42, 0.24, 4.7, 0.24);
  for (const sx of [-1, 1]) {
    for (const yc of [yb + 1.3, yb + 3.5]) {
      windowAt(b, X + sx * 2.6, yc, fz + 0.02, 0.85, 1.3, 0, TRIM);
      for (const zz of [-0.7, 0.7]) windowAt(b, X + sx * 3.52, yc, Z + zz, 0.8, 1.2, sx, TRIM);
      for (const xx of [1.0, 2.6]) b.bx(GLASS, X + sx * xx, yc - 0.6, Z - 1.53, 0.8, 1.2, 0.05);
    }
    windowAt(b, X + sx * 1.1, yb + 1.3, fz + 0.02, 0.5, 1.5, 0, TRIM);
    b.bx('#c0563a', X + sx * 2.6, yb + 0.36, fz + 0.14, 1.0, 0.2, 0.24);
    for (let k = 0; k < 4; k++) b.add(G.ico, ['#ff6b8a', '#ffd43b', '#ff922b', '#b197fc'][k], X + sx * 2.6 + (k - 1.5) * 0.24, yb + 0.62, fz + 0.15, 0.13, 0.12, 0.13);
  }
  // Tür
  b.bx(GOLD, X, yb, fz + 0.01, 1.4, 2.25, 0.06);
  b.bx(DARKWOOD, X, yb, fz + 0.03, 1.2, 2.1, 0.08);
  b.bx('#4a3226', X, yb, fz + 0.075, 0.04, 2.1, 0.02);
  // Säulenvorbau mit Giebel
  b.bx(STONE, X, y0, fz + 0.3, 4.0, 0.3, 0.8);
  b.bx(STONE, X, y0, fz + 0.88, 3.0, 0.15, 0.36);
  for (const x of [-1.6, -0.55, 0.55, 1.6]) {
    b.bx(TRIM, X + x, yb, fz + 0.4, 0.36, 0.14, 0.36);
    b.add(G.cyl, TRIM, X + x, yb + 1.35, fz + 0.4, 0.14, 2.7, 0.14);
    b.bx(TRIM, X + x, yb + 2.56, fz + 0.4, 0.34, 0.14, 0.34);
  }
  b.bx('#efe6d2', X, yb + 2.7, fz + 0.35, 3.9, 0.5, 0.85);
  b.add(G.prism, TRIM, X, yb + 3.2, fz + 0.35, 0.8, 0.85, 4.1, 0, Math.PI / 2, 0);
  b.add(G.disc, GOLD, X, yb + 3.5, fz + 0.76, 0.2, 0.04, 0.2, Math.PI / 2, 0, 0);
  // Dach + Uhrturm
  b.add(G.prism, ROOF, X, yb + 4.86, Z, 7.3, 1.5, 3.3);
  const tz = Z - 0.1, tf = tz + 0.95;
  b.bx(WALL, X, yb + 4.6, tz, 1.9, 3.8, 1.9);
  b.bx(TRIM, X, yb + 6.2, tz, 2.0, 0.12, 2.0);
  b.bx(TRIM, X, yb + 8.4, tz, 2.15, 0.2, 2.15);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.bx(TRIM, X + sx * 0.86, yb + 4.6, tz + sz * 0.86, 0.2, 3.8, 0.2);
  clock(b, X, yb + 7.3, tf + 0.01, 0);
  clock(b, X + 0.96, yb + 7.3, tz, 1);
  clock(b, X - 0.96, yb + 7.3, tz, -1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.bx(TRIM, X + sx * 0.82, yb + 8.6, tz + sz * 0.82, 0.24, 1.0, 0.24);
  b.add(G.cone, GOLD, X, yb + 9.1, tz, 0.3, 0.45, 0.3);
  b.add(G.sph, GOLD, X, yb + 8.82, tz, 0.09, 0.09, 0.09);
  b.bx(TRIM, X, yb + 9.6, tz, 2.05, 0.18, 2.05);
  b.add(G.pyr, COPPER, X, yb + 10.68, tz, 1.42, 1.8, 1.42, 0, Math.PI / 4, 0);
  b.add(G.sph, GOLD, X, yb + 11.62, tz, 0.13, 0.13, 0.13);
  b.add(G.cyl, '#d9d9d9', X, yb + 12.2, tz, 0.035, 1.2, 0.035);
  b.bx('#e8303a', X + 0.5, yb + 12.42, tz, 0.95, 0.36, 0.04);
  b.bx(WHITE, X + 0.5, yb + 12.06, tz, 0.95, 0.36, 0.04);
}
function hallSign(q) { const fz = HALL.z + 1.5; return quad(q, REG.hall, HALL.x, 0.43 + 2.95, fz + 0.79, 3.2, 0.4); }
function buildSchool(b, q) {
  const X = SCHOOL.x, Z = SCHOOL.z, y0 = 0.13, fz = Z + 1.3, BR = '#c8694c', TR = '#fff6e6';
  b.bx('#cfc5b4', X, y0, Z, 2.6, 0.2, 2.8);
  b.bx(BR, X, y0 + 0.2, Z, 2.4, 3.7, 2.6);
  b.bx(TR, X, y0 + 2.05, Z, 2.46, 0.12, 2.66);
  b.bx(TR, X, y0 + 3.85, Z, 2.5, 0.14, 2.7);
  b.add(G.prism, '#8a4b3a', X, y0 + 3.99, Z, 2.9, 1.3, 2.7, 0, Math.PI / 2, 0);
  b.add(G.disc, TR, X, y0 + 4.5, fz + 0.16, 0.24, 0.04, 0.24, Math.PI / 2, 0, 0);
  b.add(G.disc, GLASS, X, y0 + 4.5, fz + 0.19, 0.17, 0.04, 0.17, Math.PI / 2, 0, 0);
  b.bx('#2f6b4f', X, y0 + 0.2, fz + 0.02, 0.8, 1.35, 0.08);
  b.bx(GLASS, X, y0 + 0.9, fz + 0.07, 0.4, 0.45, 0.03);
  for (const sx of [-1, 1]) {
    windowAt(b, X + sx * 0.8, y0 + 1.05, fz + 0.02, 0.45, 0.8, 0, TR);
    for (const yc of [y0 + 1.1, y0 + 3.0]) for (const zz of [-0.6, 0.6]) windowAt(b, X + sx * 1.22, yc, Z + zz, 0.6, 0.9, sx, TR);
  }
  for (const x of [-0.75, 0, 0.75]) windowAt(b, X + x, y0 + 3.0, fz + 0.02, 0.5, 0.9, 0, TR);
  // Dachreiter mit Glocke
  b.bx(TR, X, y0 + 4.9, Z - 0.3, 0.44, 0.6, 0.44);
  b.add(G.sph, GOLD, X, y0 + 5.2, Z - 0.08, 0.1, 0.12, 0.06);
  b.add(G.pyr, '#5fae98', X, y0 + 5.8, Z - 0.3, 0.38, 0.6, 0.38, 0, Math.PI / 4, 0);
  quad(q, REG.school, X, y0 + 1.82, fz + 0.06, 1.5, 0.375);
}
function buildBank(b, q) {
  const X = BANK.x, Z = BANK.z, y0 = 0.13, fz = Z + 1.3, RED = '#e2001a', WL = '#eef0f3';
  b.bx('#cfc5b4', X, y0, Z, 2.6, 0.25, 2.8);
  b.bx(WL, X, y0 + 0.25, Z, 2.4, 3.1, 2.6);
  b.bx(RED, X, y0 + 3.35, Z, 2.5, 0.6, 2.7);
  b.bx('#d9dde3', X, y0 + 3.95, Z, 2.3, 0.08, 2.5);
  for (const sx of [-1, 1]) {
    b.bx('#3b3f48', X + sx * 0.75, y0 + 0.25, fz + 0.02, 0.7, 1.75, 0.06); b.bx(GLASS, X + sx * 0.75, y0 + 0.35, fz + 0.06, 0.58, 1.55, 0.04);
    b.bx('#d9dde3', X + sx * 1.17, y0 + 0.25, fz - 0.01, 0.16, 3.1, 0.1);
    for (const yc of [y0 + 1.2, y0 + 2.7]) for (const zz of [-0.6, 0.6]) windowAt(b, X + sx * 1.22, yc, Z + zz, 0.6, 0.8, sx, '#c9ced6');
  }
  b.bx('#3b3f48', X, y0 + 0.25, fz + 0.02, 0.62, 1.8, 0.06); b.bx('#bfe7f7', X, y0 + 0.3, fz + 0.06, 0.5, 1.65, 0.04);
  for (const x of [-0.75, 0, 0.75]) windowAt(b, X + x, y0 + 2.7, fz + 0.02, 0.5, 0.8, 0, '#c9ced6');
  b.bx('#b9bec6', X, y0 + 4.03, Z + 0.4, 0.5, 0.22, 0.3);
  b.add(G.disc, '#c99200', X, y0 + 4.85, Z + 0.4, 0.66, 0.16, 0.66, Math.PI / 2, 0, 0);
  b.add(G.disc, GOLD, X, y0 + 4.85, Z + 0.4, 0.58, 0.18, 0.58, Math.PI / 2, 0, 0);
  quad(q, REG.bank, X, y0 + 3.65, fz + 0.07, 2.0, 0.5);
  quad(q, REG.coin, X, y0 + 4.85, Z + 0.5, 1.02, 1.02);
}
function buildBusStop(b, q, X, Z) {
  b.bx('#cfc8ba', X, -0.02, Z, 3.4, 0.08, 1.7);
  for (const sx of [-1, 1]) for (const dz of [-0.6, 0.6]) b.bx('#3b4a5c', X + sx * 1.45, 0.06, Z + dz, 0.08, 2.3, 0.08);
  b.bx('#2d6cdf', X, 2.36, Z, 3.3, 0.12, 1.55);
  b.bx('#ffd400', X, 2.3, Z - 0.77, 3.3, 0.08, 0.04);
  b.bx('#bfe3f5', X, 0.35, Z + 0.6, 2.8, 1.7, 0.05);
  b.bx('#3b4a5c', X, 0.3, Z + 0.6, 2.9, 0.06, 0.08); b.bx('#3b4a5c', X, 2.05, Z + 0.6, 2.9, 0.06, 0.08);
  for (const sx of [-1, 1]) b.bx('#bfe3f5', X + sx * 1.45, 0.35, Z + 0.05, 0.05, 1.7, 1.0);
  b.bx('#c8874a', X, 0.48, Z + 0.3, 2.2, 0.08, 0.38);
  for (const sx of [-1, 1]) b.bx('#3b4a5c', X + sx * 0.9, 0.06, Z + 0.3, 0.06, 0.42, 0.3);
  const px = X + 2.05, pz = Z - 0.55;
  b.add(G.cyl, '#9aa0ad', px, 1.36, pz, 0.05, 2.6, 0.05);
  b.add(G.disc, '#ffd400', px, 2.35, pz, 0.32, 0.04, 0.32, Math.PI / 2, 0, 0);
  b.bx(WHITE, px, 1.0, pz + 0.04, 0.34, 0.5, 0.04);
  quad(q, REG.bus, px, 2.35, pz + 0.025, 0.62, 0.62);
}
function buildBillboard(b, q, s) {
  const { x, z, ry } = s, c = Math.cos(ry), sn = Math.sin(ry);
  const P = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  for (const lx of [-1.15, 1.15]) { const [px, pz] = P(lx, -0.05); b.add(G.box, '#5b6270', px, 0.85, pz, 0.14, 1.7, 0.14, 0, ry, 0); }
  { const [px, pz] = P(0, 0); b.add(G.box, '#f4f4f4', px, 2.55, pz, 3.6, 1.9, 0.14, 0, ry, 0); }
  { const [px, pz] = P(0, -0.08); b.add(G.box, '#7a8291', px, 2.55, pz, 3.5, 1.8, 0.04, 0, ry, 0); }
  for (const lx of [-0.9, 0.9]) { const [px, pz] = P(lx, 0.22); b.add(G.box, '#3b3f48', px, 3.56, pz, 0.3, 0.08, 0.45, 0, ry, 0); }
  const [qx, qz] = P(0, 0.075); quad(q, POSTERS[s.n % POSTERS.length], qx, 2.55, qz, 3.36, 1.68, ry);
}
function buildAdColumn(b, s) {
  const { x, z } = s, G2 = '#2f5d4a';
  const cols = [['#ff6b6b', '#ffd43b', '#4dabf7'], ['#69db7c', '#f783ac', '#ff922b'], ['#b197fc', '#3bc9db', '#ffd43b']][s.n % 3];
  b.add(G.cyl, G2, x, 0.15, z, 0.52, 0.3, 0.52);
  b.add(G.cyl, '#efe8d6', x, 1.4, z, 0.42, 2.2, 0.42);
  for (let j = 0; j < 3; j++) for (let a = 0; a < 5; a++) { const ang = a / 5 * Math.PI * 2 + j * 0.6; b.add(G.box, cols[(a + j) % 3], x + Math.sin(ang) * 0.42, 0.8 + j * 0.6, z + Math.cos(ang) * 0.42, 0.42, 0.5, 0.03, 0, ang, 0); }
  b.add(G.cyl, G2, x, 2.58, z, 0.52, 0.16, 0.52);
  b.add(G.sph, G2, x, 2.66, z, 0.46, 0.3, 0.46);
  b.add(G.sph, GOLD, x, 3.0, z, 0.08, 0.08, 0.08);
}
function benchB(b, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), p = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  let [a, bq] = p(0, 0); b.add(G.box, '#c8874a', a, 0.55, bq, 1.6, 0.08, 0.45, 0, ry, 0);
  [a, bq] = p(0, -0.22); b.add(G.box, '#c8874a', a, 0.82, bq, 1.6, 0.3, 0.06, 0, ry, 0);
  for (const lx of [-0.65, 0.65]) { [a, bq] = p(lx, 0); b.add(G.box, '#4b4f58', a, 0.35, bq, 0.08, 0.42, 0.42, 0, ry, 0); }
}
const FLOWERS = ['#ff6b8a', '#ffd43b', '#b197fc', '#ff922b', '#ffffff', '#f06595'];
function buildPark(b, lv) {
  const bed = (x, z, w, d, n, seed) => {
    const r = seeded(seed);
    b.bx('#d8cfbf', x, 0.13, z, w + 0.18, 0.14, d + 0.18); b.bx('#7a4e33', x, 0.15, z, w, 0.14, d);
    for (let k = 0; k < n; k++) b.add(G.ico, '#4caf50', x + (r() - 0.5) * (w - 0.3), 0.32, z + (r() - 0.5) * (d - 0.3), 0.2, 0.12, 0.2);
    for (let k = 0; k < n; k++) b.add(G.ico, FLOWERS[k % FLOWERS.length], x + (r() - 0.5) * (w - 0.25), 0.4, z + (r() - 0.5) * (d - 0.25), 0.15, 0.13, 0.15);
  };
  const round = (x, z, r0, n, seed) => {
    const r = seeded(seed);
    b.add(G.cyl, '#d8cfbf', x, 0.2, z, r0 + 0.09, 0.14, r0 + 0.09); b.add(G.cyl, '#7a4e33', x, 0.22, z, r0, 0.14, r0);
    b.add(G.ico, '#3f9a3a', x, 0.5, z, 0.26, 0.3, 0.26);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + r(), rr0 = r0 * (0.55 + r() * 0.3); b.add(G.ico, FLOWERS[(k + seed) % FLOWERS.length], x + Math.cos(a) * rr0, 0.4, z + Math.sin(a) * rr0, 0.14, 0.12, 0.14); }
  };
  const tree = (x, z, h, r, c) => { b.add(G.cyl, '#8a5a3b', x, 0.13 + h / 2, z, 0.14, h, 0.14); b.add(G.ico, c, x, 0.13 + h + r * 0.7, z, r, r * 0.95, r); };
  if (lv >= 1) bed(0, 1.75, 3.6, 0.9, 16, 11);
  if (lv >= 2) { round(-2.6, -6.75, 0.5, 7, 12); round(2.6, -6.75, 0.5, 7, 13); }
  if (lv >= 3) { benchB(b, -7.6, 2.25, 0); benchB(b, 7.6, 2.25, 0); tree(-10.0, 2.1, 1.3, 0.9, '#5fae4a'); tree(10.0, 2.1, 1.3, 0.9, '#6cbf52'); }
  if (lv >= 4) {
    for (let k = 0; k < 20; k++) {
      const a = k / 20 * Math.PI * 2, x = Math.cos(a) * 3.75, z = -3.5 + Math.sin(a) * 3.75;
      if ((z < -6.5 && Math.abs(x) < 1.9) || [[-2.6, -6.75], [2.6, -6.75]].some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 0.8) || [[-3.6, -0.3], [3.6, -0.3]].some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 1.1)) continue;
      b.add(G.ico, '#4caf50', x, 0.27, z, 0.22, 0.12, 0.22);
      b.add(G.ico, FLOWERS[k % FLOWERS.length], x, 0.36, z, 0.17, 0.14, 0.17);
    }
    round(-6.3, 1.9, 0.42, 6, 14); round(6.3, 1.9, 0.42, 6, 15);
  }
  if (lv >= 5) {
    for (const sx of [-1, 1]) {
      b.bx('#3f8f3a', sx * 4.1, 0.15, 2.62, 2.0, 0.42, 0.5);
      for (let k = 0; k < 5; k++) b.add(G.ico, k % 2 ? '#4caf50' : '#46a046', sx * 4.1 + (k - 2) * 0.42, 0.6, 2.62, 0.3, 0.22, 0.3);
      // Rosenbogen-Pfosten am Mittelbeet
      b.add(G.cyl, WHITE, sx * 2.05, 1.1, 1.75, 0.05, 2.0, 0.05);
      for (let k = 0; k < 4; k++) b.add(G.ico, k % 2 ? '#ff6b8a' : '#3f9a3a', sx * 2.05, 0.5 + k * 0.45, 1.75 + (k % 2 ? 0.08 : -0.08), 0.14, 0.14, 0.14);
    }
    b.add(G.half, WHITE, 0, 2.08, 1.75, 2.05, 0.9, 0.5);
    for (let k = 0; k < 9; k++) { const a = k / 8 * Math.PI; b.add(G.ico, k % 2 ? '#ff6b8a' : '#f06595', Math.cos(a) * 2.05, 2.08 + Math.sin(a) * 0.9, 1.75, 0.15, 0.15, 0.15); }
  }
}
function buildSmiley(mood) {
  const b = new Builder(), face = ['#43d17a', '#ffd43b', '#ff5b5b'][mood], ink = '#3a2a1a';
  b.add(G.disc, '#ffffff', 0, 0, -0.02, 0.6, 0.04, 0.6, Math.PI / 2, 0, 0);
  b.add(G.disc, face, 0, 0, 0.01, 0.5, 0.04, 0.5, Math.PI / 2, 0, 0);
  for (const sx of [-1, 1]) b.add(G.sph, ink, sx * 0.17, 0.13, 0.04, 0.065, 0.095, 0.02);
  if (mood === 0) b.add(G.half, ink, 0, 0.02, 0.04, 0.27, 0.27, 0.15, 0, 0, Math.PI);
  else if (mood === 1) b.bx(ink, 0, -0.22, 0.04, 0.32, 0.07, 0.02);
  else b.add(G.half, ink, 0, -0.32, 0.04, 0.22, 0.22, 0.15);
  return b.build();
}

// ---------- Welt ----------
export function createWorld(canvas, L, hooks = {}) {
  const H = { arrive: () => false, tapShop() {}, tapLot() {}, tapDistrict() {}, tapEmpty() {}, ...hooks };
  const SHOPS = L.SHOPS, DISTRICTS = L.DISTRICTS, NS = SHOPS.length;
  const NOWEBGL = 'Dein Gerät oder Browser unterstützt leider kein WebGL. Die 3D-Stadt kann nicht angezeigt werden – bitte einen aktuellen Browser verwenden oder die Hardwarebeschleunigung aktivieren.';
  {
    let ok = false;
    try { const t = document.createElement('canvas'); const gl = t.getContext('webgl2') || t.getContext('webgl'); ok = !!gl; gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { ok = false; }
    if (!ok) throw new Error(NOWEBGL);
  }
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { throw new Error(NOWEBGL); }
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const MOT = reduced ? 0.3 : 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const SKY = '#bfe6ff';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 110, 260);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 500);
  const hemi = new THREE.HemisphereLight('#fff6e6', '#9ccf7a', 1.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
  sun.position.set(15.5 + 32, 70, -15.5 + 40);
  sun.target.position.set(15.5, 0, -15.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 10, far: 180 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const matV = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const disposables = [matV, glowMat, beamMat];

  // ---------- Boden, Straßen, Wasser ----------
  const ground = new Builder();
  const GRASS = '#93d36b', WALK = '#efe3c8', PLAZA = '#e6d3ad', CURB = '#d4c8ae', ASPH = '#626a78';
  const land = [[-150, 52, -52, 150], [52, 150, -10, 150], [-150, 14, -150, -52]];
  for (const [x0, x1, z0, z1] of land) ground.bx(GRASS, (x0 + x1) / 2, -2, (z0 + z1) / 2, x1 - x0, 2, z1 - z0);
  ground.bx(ASPH, 15.5, 0, -15.5, 67, 0.03, 67);
  for (const x of [-15.5, 15.5, 46.5]) ground.bx(ASPH, x, 0, 56, 5, 0.03, 76);
  ground.bx(ASPH, -56.5, 0, 15.5, 77, 0.03, 5); ground.bx(ASPH, 99.5, 0, 15.5, 101, 0.03, 5);
  const inter = v => [-15.5, 15.5, 46.5].some(c => Math.abs(v - c) < 3) || [15.5, -15.5, -46.5].some(c => Math.abs(v - c) < 3);
  for (const x of [-15.5, 15.5, 46.5]) for (let z = -48; z < 92; z += 3) if (!inter(z)) ground.bx('#f4f1e6', x, 0.03, z, 0.16, 0.01, 1.3);
  for (const z of [15.5, -15.5, -46.5]) for (let x = (z === 15.5 ? -104 : -17); x < (z === 15.5 ? 148 : 48); x += 3) if (!inter(x)) ground.bx('#f4f1e6', x, 0.03, z, 1.3, 0.01, 0.16);
  CENTERS.forEach(([cx, cz]) => {
    ground.bx(CURB, cx, 0, cz, 26, 0.13, 26);
    ground.bx(WALK, cx, 0.13, cz, 25.5, 0.01, 25.5);
    ground.bx(PLAZA, cx, 0.13, cz + 7.25, 22.5, 0.02, 8.5);
    for (let k = -5; k <= 5; k++) ground.bx('#dcc89f', cx + k * 2, 0.15, cz + 7.25, 0.06, 0.005, 8.5);
    ground.bx(GRASS, cx, 0.13, cz - 4, 22, 0.04, 14);
  });
  // Zebrastreifen
  const zebra = (x0, z0, x1, z1) => {
    const hx = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let k = -1.5; k <= 1.5; k++) hx ? ground.bx(WHITE, (x0 + x1) / 2, 0.03, z0 + k * 0.55, Math.abs(x1 - x0) - 0.4, 0.01, 0.32) : ground.bx(WHITE, x0 + k * 0.55, 0.03, (z0 + z1) / 2, 0.32, 0.01, Math.abs(z1 - z0) - 0.4);
  };
  for (const [a, bb] of [[0, 1], [2, 3]]) for (const dz of [12, -12]) zebra(CENTERS[a][0] + 13, CENTERS[a][1] + dz, CENTERS[bb][0] - 13, CENTERS[bb][1] + dz);
  for (const [a, bb] of [[0, 2], [1, 3]]) for (const dx of [12, -12]) zebra(CENTERS[a][0] + dx, CENTERS[a][1] - 13, CENTERS[bb][0] + dx, CENTERS[bb][1] + 13);
  // Kai
  ground.bx('#c9c2b4', 51.2, -0.6, -31, 1.6, 0.85, 42); ground.bx('#c9c2b4', 33, -0.6, -51.2, 38, 0.85, 1.6);
  const groundMesh = new THREE.Mesh(ground.build(), matV);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  const waterMat = new THREE.MeshLambertMaterial({ color: '#58bde3' });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = -0.45; water.receiveShadow = true;
  scene.add(water);
  disposables.push(waterMat, water.geometry);

  // ---------- Requisiten (Bänke, Brunnen, Hafen, Hügel) ----------
  const props = new Builder();
  const bench = (x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), p = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    props.add(G.box, '#c8874a', ...[p(0, 0)].map(([a, bq]) => [a, 0.55, bq])[0], 1.6, 0.08, 0.45, 0, ry, 0);
    props.add(G.box, '#c8874a', ...[p(0, -0.22)].map(([a, bq]) => [a, 0.82, bq])[0], 1.6, 0.3, 0.06, 0, ry, 0);
    for (const lx of [-0.65, 0.65]) props.add(G.box, '#4b4f58', ...[p(lx, 0)].map(([a, bq]) => [a, 0.35, bq])[0], 0.08, 0.42, 0.42, 0, ry, 0);
  };
  CENTERS.forEach(([cx, cz]) => { for (const dx of [-4.25, 4.25]) bench(cx + dx, cz + 10.9, 0); });
  // Altstadt-Park mit Brunnen
  props.add(G.cyl, '#d8d2c6', 0, 0.35, -3.5, 2.3, 0.45, 2.3);
  props.add(G.cyl, '#7fd3f0', 0, 0.55, -3.5, 2.0, 0.08, 2.0);
  props.add(G.cyl, '#d8d2c6', 0, 1.0, -3.5, 0.3, 1.3, 0.3);
  props.add(G.cyl, '#d8d2c6', 0, 1.65, -3.5, 0.85, 0.18, 0.85);
  props.add(G.cyl, '#7fd3f0', 0, 1.75, -3.5, 0.72, 0.05, 0.72);
  for (let k = 0; k < 8; k++) { if (k === 6) continue; const a = k / 8 * Math.PI * 2; props.add(G.ico, ['#ff6b8a', '#ffd43b', '#b197fc', '#ff922b'][k % 4], Math.cos(a) * 3.1, 0.3, -3.5 + Math.sin(a) * 3.1, 0.3, 0.25, 0.3); }
  bench(-3.6, -0.3, 0.5); bench(3.6, -0.3, -0.5);
  // Rathaus (statisch, hinter dem Brunnen)
  buildHall(props);
  // Kurse in den anderen Höfen: Spielplatz/Beete
  props.add(G.cyl, '#ff6b6b', 31, 0.4, -3.5, 1.0, 0.5, 1.0); props.add(G.cone, '#ffd43b', 31, 1.1, -3.5, 1.1, 0.9, 1.1);
  props.add(G.box, '#69db7c', 0, 0.3, -34.5, 4, 0.3, 1.2); props.add(G.box, '#ff922b', 0, 0.3, -32.5, 4, 0.3, 1.2);
  // Hafen: Container, Steg, Kran, Poller
  const cont = ['#e8303a', '#1e90ff', '#ffb000', '#2fbf71', '#7b3fe4', '#ff7a00'];
  for (let k = 0; k < 9; k++) { const x = 19 + k * 3.2; props.bx(cont[k % 6], x, 0, -50.5, 2.9, 1.1, 1.2); if (k % 3 !== 1) props.bx(cont[(k + 2) % 6], x, 1.1, -50.5, 2.9, 1.1, 1.2); }
  for (let z = -48; z <= -14; z += 4) props.add(G.cyl, '#3b3f48', 51.4, 0.35, z, 0.18, 0.4, 0.18);
  props.bx('#b98a5a', 58, -0.1, -28, 12, 0.22, 3.2);
  for (let x = 53; x <= 63; x += 2.5) for (const dz of [-1.4, 1.4]) props.add(G.cyl, '#7a5a3a', x, -0.6, -28 + dz, 0.15, 1.2, 0.15);
  props.bx('#ffb000', 61, 0.1, -28, 0.6, 6, 0.6); props.add(G.box, '#ffb000', 59, 6.3, -28, 6.5, 0.5, 0.5); props.bx('#3b3f48', 57, 4.0, -28, 0.08, 2.3, 0.08);
  props.bx('#3b3f48', 63, 5.3, -28, 1.4, 1.2, 1.0);
  // Leuchtturm
  for (let k = 0; k < 5; k++) props.add(G.cyl, k % 2 ? '#e8303a' : WHITE, 82, 0.9 + k * 1.6, -78, 1.3 - k * 0.12, 1.6, 1.3 - k * 0.12);
  props.add(G.cyl, '#ffe27a', 82, 9.2, -78, 0.7, 1.0, 0.7); props.add(G.cone, '#e8303a', 82, 10.2, -78, 0.9, 1.0, 0.9);
  props.add(G.ico, '#b7b0a2', 82, -0.2, -78, 4, 1.2, 4);
  // Hügel in der Ferne
  const rnd0 = seeded(7);
  for (let k = 0; k < 18; k++) {
    const a = k / 18 * Math.PI * 2, r = 120 + rnd0() * 30, x = 15 + Math.cos(a) * r, z = -15 + Math.sin(a) * r;
    if (x > 52 && z < -10 || x > 14 && z < -52) continue;
    props.add(G.ico, ['#86c75f', '#93d16a', '#7cbf58'][k % 3], x, -1.5, z, 20 + rnd0() * 14, 3.5 + rnd0() * 4, 16 + rnd0() * 10, 0, rnd0() * 3, 0);
  }
  for (const [fx, fz, fw, fd] of [[-3, 30, 16, 9], [30, 32, 14, 10], [-36, -6, 9, 16], [-34, 34, 12, 8]]) { props.bx('#a8794f', fx, 0, fz, fw, 0.08, fd); const n = Math.floor(fd / 1.2), c = fw > fd ? ['#f2d14b', '#7cc957', '#ff9fc4', '#b197fc'][Math.abs(fx + fz) % 4] : '#7cc957'; for (let k = 0; k < n; k++) props.bx(c, fx, 0.08, fz - fd / 2 + 0.6 + k * 1.2, fw - 0.6, 0.18, 0.7); }
  const propsMesh = new THREE.Mesh(props.build(), matV);
  propsMesh.castShadow = propsMesh.receiveShadow = true;
  scene.add(propsMesh);
  const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 1, 8), new THREE.MeshLambertMaterial({ color: '#bfefff', transparent: true, opacity: 0.8 }));
  plume.position.set(0, 2.2, -3.5); scene.add(plume);
  disposables.push(plume.geometry, plume.material);

  // Boote
  const boats = [];
  for (const [x, z, c, sail] of [[68, -22, '#e8303a', false], [62, -40, '#1e90ff', true], [36, -62, '#ffb000', true]]) {
    const b = new Builder();
    b.add(G.box, c, 0, 0.35, 0, 1.6, 0.7, 4.0); b.add(G.cone, c, 0, 0.35, 2.4, 0.8, 0.8, 0.5, Math.PI / 2, 0, 0);
    b.bx(WHITE, 0, 0.7, -0.4, 1.4, 0.06, 3.0);
    if (sail) { b.add(G.cyl, '#8d6e63', 0, 2.7, 0, 0.05, 4.0, 0.05); b.add(G.tri, WHITE, 0, 2.6, 0.6, 1.2, 0.05, 1.4, Math.PI / 2, 0, Math.PI / 2); }
    else { b.bx(WHITE, 0, 0.7, -0.6, 1.2, 0.9, 1.4); b.bx('#56b4ff', 0, 1.1, 0.12, 1.0, 0.3, 0.02); }
    const m = new THREE.Mesh(b.build(), matV); m.position.set(x, -0.45, z); m.castShadow = true; scene.add(m);
    boats.push({ m, x, z, ph: Math.random() * 6, sail });
  }

  // ---------- Wohnhäuser (instanziert) ----------
  const winCv = makeCanvas(64, 64);
  { const g = winCv.g; g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e9e4da'; g.fillRect(0, 58, 64, 6); for (const x of [9, 37]) { g.fillStyle = '#6fa6cc'; g.fillRect(x, 16, 18, 26); g.fillStyle = '#9fd0ee'; g.fillRect(x + 2, 18, 7, 22); g.fillStyle = '#d8d2c8'; g.fillRect(x - 2, 42, 22, 3); } }
  const houseSide = new THREE.MeshLambertMaterial({ map: winCv.tex });
  const houseTop = new THREE.MeshLambertMaterial({ color: '#e8e2d8' });
  disposables.push(winCv.tex, houseSide, houseTop);
  const HCOL = [['#fbe3b8', '#f9c4a8', '#fff1c1', '#cdeccf', '#cfe3f7', '#f6b98a', '#ffd9e1'], ['#f6d2a8', '#e9b38c', '#fff1c1', '#d7e9c8', '#f2c9b6', '#c98a6a'], ['#f4f4f0', '#dfe7ef', '#cfe3f7', '#e9e2f5', '#f7efe0', '#d6dde4'], ['#c96a4f', '#b85b45', '#dfe7ef', '#a9c6e0', '#e9e3d6', '#8fb3cf']];
  const RCOL = ['#c45a3c', '#a8492f', '#d9733f', '#8a5a45', '#5d7a9a'];
  const houses = [];
  const rH = seeded(42);
  CENTERS.forEach(([cx, cz], d) => {
    const slots = [];
    for (const x of [-8.4, -4.2, 0, 4.2, 8.4]) slots.push([cx + x, cz - 9.0, 3.6, 3.3, 0]);
    for (const sx of [-1, 1]) for (const z of [-4.6, -0.7]) slots.push([cx + sx * 9.0, cz + z, 3.4, 3.4, Math.PI / 2]);
    const order = d === 0 ? [2, 0, 4, 5, 7, 1, 3, 6, 8] : [0, 4, 2, 5, 7, 1, 3, 6, 8];
    order.forEach((si, k) => {
      const [x, z, w, dd, ry] = slots[si];
      const base = [1, 2, 3, 3][d] + (rH() < 0.4 ? 1 : 0), extra = [2, 2, 4, 6][d];
      const gable = d <= 1 ? rH() < 0.85 : d === 3 && k % 3 === 0;
      const h = { x, z, w: w * (0.92 + rH() * 0.08), d: dd * (0.92 + rH() * 0.08), ry, dist: d, rank: k, base, extra, gable, col: new THREE.Color(rnd2(HCOL[d], rH)), roof: new THREE.Color(rnd2(RCOL, rH)) };
      // Altstadt: mittlere hintere Plätze gehören Rathaus, Schule und Sparkasse
      if (!(d === 0 && si >= 1 && si <= 3)) houses.push(h);
    });
  });
  function rnd2(a, r) { return a[Math.floor(r() * a.length)]; }
  let floorCap = 0;
  for (const h of houses) { h.first = floorCap; floorCap += h.base + h.extra; }
  const floorMesh = new THREE.InstancedMesh(G.box, [houseSide, houseSide, houseTop, houseTop, houseSide, houseSide], floorCap);
  // BoxGeometry ohne UV/Gruppen ist ni() – für Häuser eine echte Box mit Gruppen
  const hbox = new THREE.BoxGeometry(1, 1, 1); floorMesh.geometry = hbox; disposables.push(hbox);
  const roofG = new THREE.InstancedMesh(G.prism, new THREE.MeshLambertMaterial({ flatShading: true }), houses.length);
  const roofF = new THREE.InstancedMesh(G.box, new THREE.MeshLambertMaterial(), houses.length);
  disposables.push(roofG.material, roofF.material);
  for (const m of [floorMesh, roofG, roofF]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  for (let k = 0; k < floorCap; k++) floorMesh.setMatrixAt(k, ZERO);
  houses.forEach((h, k) => { for (let f = 0; f < h.base + h.extra; f++) floorMesh.setColorAt(h.first + f, f === 0 ? _c.copy(h.col).multiplyScalar(0.96) : h.col); roofG.setColorAt(k, h.roof); roofF.setColorAt(k, _c.copy(h.col).multiplyScalar(0.85)); roofG.setMatrixAt(k, ZERO); roofF.setMatrixAt(k, ZERO); });

  // ---------- Bäume & Laternen ----------
  const trees = [];
  const fields = [[-3, 30, 16, 9], [30, 32, 14, 10], [-36, -6, 9, 16], [-34, 34, 12, 8]];
  const rT = seeded(99);
  CENTERS.forEach(([cx, cz], d) => {
    for (const o of [-9.5, -2.5, 2.5, 9.5]) { if (o < 9) { trees.push([cx + 12.3, cz + o * 0.9 - 1, d]); trees.push([cx - 12.3, cz + o * 0.9 - 1, d]); } trees.push([cx + o, cz - 12.3, d]); }
    const court = d === 0 ? [[-5.5, 0.5], [5.5, 0.5]] : [[-4, -5], [4, -2], [-3.5, 1], [4.5, -6], [0, -6.5]];
    for (const [x, z] of court) trees.push([cx + x, cz + z, d]);
  });
  for (let k = 0; k < 900 && trees.length < 340; k++) {
    const near = k % 2 === 0, x = near ? -45 + rT() * 110 : -90 + rT() * 230, z = near ? -75 + rT() * 125 : -110 + rT() * 200;
    if (fields.some(([fx, fz, fw, fd]) => Math.abs(x - fx) < fw / 2 + 1 && Math.abs(z - fz) < fd / 2 + 1)) continue;
    if (x > -23 && x < 52 && z > -53 && z < 23) continue;
    if (x > 51 && z < -9 || x > 13 && z < -51) continue;
    if ([-15.5, 15.5, 46.5].some(c => Math.abs(x - c) < 4) && z > 17 || Math.abs(z - 15.5) < 4) continue;
    trees.push([x, z, -1]);
  }
  const treeData = trees.map(([x, z, d]) => ({ x, z, d, h: 0.9 + rT() * 0.8, r: 0.9 + rT() * 0.6, pine: d < 0 ? rT() < 0.45 : (rT(), false), c: new THREE.Color().setHSL(0.25 + rT() * 0.08, 0.5 + rT() * 0.15, 0.36 + rT() * 0.12) }));
  const trunkG = new THREE.CylinderGeometry(0.12, 0.18, 1, 6).translate(0, 0.5, 0);
  const crownG = new THREE.IcosahedronGeometry(1, 0), pineG = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
  disposables.push(trunkG, crownG, pineG);
  const leafMat = new THREE.MeshLambertMaterial({ flatShading: true });
  const trunkM = new THREE.InstancedMesh(trunkG, new THREE.MeshLambertMaterial({ color: '#8a5a3b' }), treeData.length);
  const crownM = new THREE.InstancedMesh(crownG, leafMat, treeData.length);
  const pineM = new THREE.InstancedMesh(pineG, leafMat, treeData.length);
  disposables.push(leafMat, trunkM.material);
  for (const m of [trunkM, crownM, pineM]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  treeData.forEach((t, k) => { crownM.setColorAt(k, t.c); pineM.setColorAt(k, t.c); });

  const lampPos = [];
  CENTERS.forEach(([cx, cz]) => { for (const o of [-6, 6]) lampPos.push([cx + o, cz + 12.8], [cx + o, cz - 12.8], [cx + 12.8, cz + o], [cx - 12.8, cz + o]); });
  const poleG = new THREE.CylinderGeometry(0.06, 0.09, 2.6, 6).translate(0, 1.3, 0);
  const headG = new THREE.SphereGeometry(0.22, 8, 6).translate(0, 2.7, 0);
  const poleM = new THREE.InstancedMesh(poleG, new THREE.MeshLambertMaterial({ color: '#2f4f4a' }), lampPos.length);
  const headM = new THREE.InstancedMesh(headG, new THREE.MeshLambertMaterial({ color: '#fff3c4', emissive: '#ffdf80', emissiveIntensity: 0.5 }), lampPos.length);
  lampPos.forEach(([x, z], k) => { _m.makeTranslation(x, 0.13, z); poleM.setMatrixAt(k, _m); headM.setMatrixAt(k, _m); });
  poleM.castShadow = true;
  scene.add(poleM, headM);
  disposables.push(poleG, headG, poleM.material, headM.material);

  // ---------- Autos ----------
  const CARS = 6;
  const carBodyG = new Builder().bx(WHITE, 0, 0.18, 0, 0.95, 0.5, 1.9).build();
  const carTopG = new Builder().bx('#dff3ff', 0, 0.68, -0.1, 0.85, 0.42, 1.0).build();
  const wb = new Builder(); for (const sx of [-0.45, 0.45]) for (const sz of [-0.6, 0.6]) wb.add(G.cyl, '#2b2f38', sx, 0.2, sz, 0.2, 0.14, 0.2, 0, 0, Math.PI / 2);
  const carWheelG = wb.build();
  const carBody = new THREE.InstancedMesh(carBodyG, new THREE.MeshLambertMaterial(), CARS);
  const carTop = new THREE.InstancedMesh(carTopG, matV, CARS);
  const carWheel = new THREE.InstancedMesh(carWheelG, matV, CARS);
  disposables.push(carBodyG, carTopG, carWheelG, carBody.material);
  const cars = [];
  for (let k = 0; k < CARS; k++) { cars.push({ u: Math.floor(k / 2) / 3 + (k % 2) * 0.17, dir: k % 2 ? 1 : -1, sp: 4.5, yaw: 0 }); carBody.setColorAt(k, _c.set(['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#ffffff', '#f783ac'][k])); }
  for (const m of [carBody, carTop, carWheel]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  // Busse (Buslinie): fahren die Autorunde, Bus 1 hält an den Haltestellen
  const busG = (() => {
    const b = new Builder(), Y = '#ffc21a';
    b.bx(Y, 0, 0.28, 0, 1.2, 1.3, 3.9);
    b.bx('#e8303a', 0, 0.42, 0, 1.22, 0.16, 3.92);
    for (const sx of [-1, 1]) b.bx('#2b3a4a', sx * 0.57, 0.98, -0.15, 0.08, 0.45, 3.2);
    b.bx('#9fd0ee', 0, 0.92, 1.93, 1.05, 0.55, 0.06);
    b.bx('#1f2430', 0, 1.42, 1.94, 0.8, 0.12, 0.04);
    b.bx('#ffffff', 0, 1.58, 0, 1.08, 0.08, 3.7);
    b.bx('#2b3a4a', 0, 0.98, -1.93, 0.9, 0.4, 0.06);
    for (const sx of [-0.62, 0.62]) for (const sz of [-1.25, 1.25]) b.add(G.cyl, '#2b2f38', sx, 0.24, sz, 0.24, 0.16, 0.24, 0, 0, Math.PI / 2);
    for (const sx of [-0.4, 0.4]) b.bx('#fff6c8', sx, 0.5, 1.95, 0.22, 0.12, 0.04);
    return b.build();
  })();
  const busM = new THREE.InstancedMesh(busG, matV, 2);
  busM.castShadow = true; busM.frustumCulled = false; busM.count = 0; busM.visible = false; scene.add(busM);
  disposables.push(busG);
  const buses = [{ u: 1 / 6, dir: -1, yaw: 0, wait: 0, stops: true, lastX: null }, { u: 0.335, dir: 1, yaw: 0, wait: 0, stops: false, lastX: null }];
  let busCount = 0;

  // ---------- Menschen (instanziert) ----------
  const legG = new THREE.BoxGeometry(0.13, 0.42, 0.15).translate(0, -0.21, 0);
  const armG = new THREE.BoxGeometry(0.09, 0.38, 0.1).translate(0, -0.19, 0);
  const bodyG = new THREE.CylinderGeometry(0.16, 0.21, 0.48, 7);
  const headPG = new THREE.SphereGeometry(0.17, 8, 6);
  const hairG = new THREE.SphereGeometry(0.182, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const bagG = new THREE.BoxGeometry(0.24, 0.26, 0.11);
  const apronG = new THREE.BoxGeometry(0.3, 0.42, 0.04);
  disposables.push(legG, armG, bodyG, headPG, hairG, bagG, apronG);
  const pMat = new THREE.MeshLambertMaterial({ flatShading: true });
  disposables.push(pMat);
  const mk = (g, n) => { const m = new THREE.InstancedMesh(g, pMat, n); m.castShadow = true; m.frustumCulled = false; for (let k = 0; k < n; k++) { m.setMatrixAt(k, ZERO); m.setColorAt(k, _c.set(WHITE)); } scene.add(m); return m; };
  const PM = { leg: mk(legG, P_CAP * 2), arm: mk(armG, P_CAP * 2), body: mk(bodyG, P_CAP), head: mk(headPG, P_CAP), hair: mk(hairG, P_CAP), bag: mk(bagG, P_CAP), apron: mk(apronG, P_CAP) };
  const SKIN = ['#f5d0b0', '#e8b896', '#c68e64', '#8d5a3b', '#f1c7a0', '#5e3b26'];
  const SHIRT = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#b197fc', '#ff922b', '#f783ac', '#3bc9db', '#ffffff', '#748ffc', '#e64980'];
  const PANTS = ['#3b4a6b', '#5c4033', '#2f3e46', '#6c757d', '#1e3a5f', '#8d6e63', '#495057'];
  const HAIR = ['#2b1d14', '#5a3825', '#e0c068', '#a0522d', '#1c1c1c', '#d9d9d9', '#b5651d'];
  const people = [];
  for (let k = 0; k < P_CAP; k++) people.push({ k, active: false, x: 0, z: 0, yaw: 0, tyaw: 0, fade: 0, size: 1, phase: 0, moving: false, bag: false, apron: false, wave: 0, hop: 0, path: null, pi: 0, st: '', speed: SPEED, lane: 0, wait: 0, shop: -1, node: -1, icon: null });
  function dress(p, shirt, pants) {
    const k = p.k;
    _c.set(shirt); PM.body.setColorAt(k, _c); PM.arm.setColorAt(2 * k, _c); PM.arm.setColorAt(2 * k + 1, _c);
    _c.set(pants); PM.leg.setColorAt(2 * k, _c); PM.leg.setColorAt(2 * k + 1, _c);
    PM.head.setColorAt(k, _c.set(rnd(SKIN))); PM.hair.setColorAt(k, _c.set(rnd(HAIR)));
    for (const m of Object.values(PM)) m.instanceColor.needsUpdate = true;
  }
  function alloc(from, to) {
    for (let k = from; k < to; k++) if (!people[k].active) {
      const p = people[k];
      Object.assign(p, { active: true, fade: 0, bag: false, apron: false, wave: 0, hop: 0, path: null, pi: 0, wait: 0, shop: -1, node: -1, moving: false, gone: false, size: Math.random() < 0.1 ? 0.74 : 0.92 + Math.random() * 0.2, phase: Math.random() * 6, lane: (Math.random() - 0.5) * 0.9 });
      dress(p, rnd(SHIRT), rnd(PANTS));
      return p;
    }
    return null;
  }
  let custCount = 0, toCount = 0;
  const MAX_TO = 22;

  // ---------- Wegegraph ----------
  const nodes = [], adj = [], nkey = new Map();
  const addNode = (x, z, d, spawn, ix, iz) => { const key = Math.round(x * 4) + ',' + Math.round(z * 4); if (nkey.has(key)) return nkey.get(key); nodes.push({ x, z, d, spawn, ix, iz }); adj.push([]); nkey.set(key, nodes.length - 1); return nodes.length - 1; };
  const link = (a, b) => { if (a === b || adj[a].some(e => e[0] === b)) return; const w = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); adj[a].push([b, w]); adj[b].push([a, w]); };
  const nodeAt = (x, z) => nkey.get(Math.round(x * 4) + ',' + Math.round(z * 4));
  CENTERS.forEach(([cx, cz], d) => {
    const ring = [];
    for (const x of [-12, -8.5, -4.25, 0, 4.25, 8.5]) ring.push(addNode(cx + x, cz + RING, d, false, 0, 0));
    for (const z of [12, 6, 0, -6]) ring.push(addNode(cx + RING, cz + z, d, z <= 0, -1, 0));
    for (const x of [12, 6, 0, -6]) ring.push(addNode(cx + x, cz - RING, d, Math.abs(x) < 12, 0, 1));
    for (const z of [-12, -6, 0, 6]) ring.push(addNode(cx - RING, cz + z, d, z <= 0 && z > -12, 1, 0));
    ring.forEach((n, k) => link(n, ring[(k + 1) % ring.length]));
  });
  for (const [a, b] of [[0, 1], [2, 3]]) for (const dz of [12, -12]) link(nodeAt(CENTERS[a][0] + 12, CENTERS[a][1] + dz), nodeAt(CENTERS[b][0] - 12, CENTERS[b][1] + dz));
  for (const [a, b] of [[0, 2], [1, 3]]) for (const dx of [12, -12]) link(nodeAt(CENTERS[a][0] + dx, CENTERS[a][1] - 12), nodeAt(CENTERS[b][0] + dx, CENTERS[b][1] + 12));
  const shopPos = SHOPS.map((s, i) => { const d = s.district, k = DISTRICTS[d].shops.indexOf(i); return { x: CENTERS[d][0] + SHOP_X[k], z: CENTERS[d][1] + FRONT, d }; });
  const doorNode = shopPos.map(p => nodeAt(p.x, p.z + RING - FRONT));
  function dijkstra(src, open) {
    const n = nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    dist[src] = 0;
    for (;;) {
      let u = -1, best = Infinity;
      for (let k = 0; k < n; k++) if (!done[k] && dist[k] < best) { best = dist[k]; u = k; }
      if (u < 0) break;
      done[u] = 1;
      for (const [v, w] of adj[u]) if (nodes[v].d < open && dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
    }
    return { dist, prev };
  }
  const gCache = new Map();
  const graphFrom = (src, open) => { const key = src + ':' + open; let g = gCache.get(key); if (!g) { g = dijkstra(src, open); gCache.set(key, g); } return g; };
  const chainTo = (g, from) => { const c = []; for (let n = from; n !== -1 && c.length < 200; n = g.prev[n]) c.push(n); return c; };
  function lanePts(chain, lane) {
    const out = [];
    for (let k = 0; k < chain.length; k++) {
      const a = nodes[chain[k]]; let nx = 0, nz = 0;
      for (const j of [k - 1, k + 1]) {
        if (j < 0 || j >= chain.length) continue;
        const o = nodes[chain[j]], s = j < k ? 1 : -1, dx = (a.x - o.x) * s, dz = (a.z - o.z) * s, l = Math.hypot(dx, dz) || 1;
        nx += -dz / l; nz += dx / l;
      }
      const l = Math.hypot(nx, nz) || 1;
      out.push({ x: a.x + nx / l * lane, z: a.z + nz / l * lane });
    }
    return out;
  }
  const housePt = n => { const o = nodes[n]; return o.spawn ? { x: o.x + o.ix * 1.5, z: o.z + o.iz * 1.5 } : null; };
  function pickNode(g, lo, hi, preferHouse = true) {
    const a = [], b = [];
    for (let n = 0; n < nodes.length; n++) { const d = g.dist[n]; if (d >= lo && d <= hi) (nodes[n].spawn ? a : b).push(n); }
    if (preferHouse && a.length && (Math.random() < 0.8 || !b.length)) return rnd(a);
    if (a.length + b.length) return rnd(a.concat(b));
    let best = -1, bd = -1; for (let n = 0; n < nodes.length; n++) if (g.dist[n] < Infinity && g.dist[n] > bd) { bd = g.dist[n]; best = n; }
    return best;
  }

  // ---------- Läden, Bauplätze, Stadtteile ----------
  const shopColors = SHOPS.map(s => new THREE.Color(s.color));
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const plusOn = new THREE.MeshLambertMaterial({ color: '#2fd36b', emissive: '#1f9a4a', emissiveIntensity: 0.6 });
  const plusOff = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#777777', emissiveIntensity: 0.3 });
  const plusG = new Builder().bx(WHITE, 0, -0.55, 0, 0.36, 1.1, 0.36).bx(WHITE, 0, -0.18, 0, 1.1, 0.36, 0.36).build();
  const lotG = buildLotGeo();
  const iconCv = makeCanvas(128, 128);
  { const g = iconCv.g; g.fillStyle = '#9aa3ad'; for (const [x, y, r] of [[40, 70, 28], [70, 55, 34], [96, 74, 24], [64, 82, 26]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.font = `900 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 66, 70); }
  disposables.push(hitMat, plusOn, plusOff, plusG, lotG, iconCv.tex);
  const shops = SHOPS.map((S, i) => {
    const p = shopPos[i];
    const group = new THREE.Group(); group.position.set(p.x, 0.13, p.z); scene.add(group);
    const lot = new THREE.Group(); lot.position.set(p.x, 0.13, p.z); scene.add(lot);
    const lotMesh = new THREE.Mesh(lotG, matV); lotMesh.receiveShadow = true; lot.add(lotMesh);
    const plus = new THREE.Mesh(plusG, plusOff); plus.position.set(0, 2.2, -2.5); plus.castShadow = true; lot.add(plus);
    const lotLabel = makeCanvas(512, 176);
    const lotSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: lotLabel.tex, transparent: true, depthWrite: false })); lotSpr.position.set(0, 3.45, -2.5); lotSpr.center.set(0.5, 0); lotSpr.scale.set(5.2, 1.79, 1); lot.add(lotSpr);
    const signC = makeCanvas(512, 88);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: signC.tex })); sign.position.set(0, 2.66, 0.07); group.add(sign);
    const badgeC = makeCanvas(256, 80);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeC.tex, transparent: true, depthWrite: false })); badge.scale.set(2.9, 0.9, 1); badge.center.set(0.5, 0); badge.renderOrder = 5; group.add(badge);
    const hit = new THREE.Mesh(G.box, hitMat); hit.userData = { i }; scene.add(hit);
    disposables.push(lotLabel.tex, lotSpr.material, signC.tex, sign.geometry, sign.material, badgeC.tex, badge.material);
    return { i, p, group, lot, plus, lotLabel, lotSpr, sign, signC, badge, badgeC, hit, mesh: null, top: 4, built: null, tier: -1, level: -1, unlocked: null, afford: null, queue: [], pending: 0, textCd: 0, anim: { pop: 1, bt: 1, ba: 0, st: 1, lotSt: 1, grow: 1 }, info: null, glow: null, beam: null, signStyle: -1, lookAt: -1e9, sparkT: 0, mood: -1, moodPop: 1, price: -1 };
  });
  const lockMat = new THREE.MeshLambertMaterial({ color: '#a7b59c' });
  disposables.push(lockMat);
  const dists = DISTRICTS.map((D, d) => {
    const [cx, cz] = CENTERS[d];
    const g = new THREE.Group(); scene.add(g);
    const fb = new Builder();
    fb.bx('#a7b59c', cx, 0.13, cz, 25.2, 0.12, 25.2);
    const rr2 = seeded(d * 13 + 5);
    for (let k = 0; k < 14; k++) fb.add(G.ico, k % 2 ? '#8fa384' : '#9bb08c', cx + (rr2() - 0.5) * 20, 0.3, cz + (rr2() - 0.5) * 20, 0.5 + rr2() * 0.6, 0.35, 0.5 + rr2() * 0.6);
    for (let k = 0; k <= 24; k += 2) for (const [x, z] of [[cx - 12.2 + k * 1.016, cz + 12.2], [cx - 12.2 + k * 1.016, cz - 12.2], [cx - 12.2, cz - 12.2 + k * 1.016], [cx + 12.2, cz - 12.2 + k * 1.016]]) fb.bx('#b48a5a', x, 0.2, z, 0.16, 1.1, 0.16);
    for (const y of [0.5, 0.95]) { fb.bx('#c9a06e', cx, y + 0.13, cz + 12.2, 24.4, 0.1, 0.06); fb.bx('#c9a06e', cx, y + 0.13, cz - 12.2, 24.4, 0.1, 0.06); fb.bx('#c9a06e', cx - 12.2, y + 0.13, cz, 0.06, 0.1, 24.4); fb.bx('#c9a06e', cx + 12.2, y + 0.13, cz, 0.06, 0.1, 24.4); }
    for (const sx of [-2.6, 2.6]) fb.bx('#8d6040', cx + sx, 0.2, cz + 2, 0.25, 2.3, 0.25);
    const fence = new THREE.Mesh(fb.build(), matV); fence.receiveShadow = fence.castShadow = true; g.add(fence);
    const lab = makeCanvas(512, 224);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: lab.tex, transparent: true, depthWrite: false })); spr.position.set(cx, 2.35, cz + 2); spr.center.set(0.5, 0); spr.scale.set(8.4, 3.67, 1); g.add(spr);
    const hit = new THREE.Mesh(G.box, hitMat); hit.position.set(cx, 2, cz); hit.scale.set(26, 5, 26); hit.userData = { d }; scene.add(hit);
    disposables.push(fence.geometry, lab.tex, spr.material);
    return { d, g, spr, lab, hit, key: '', grow: 1, growT: 9, st: 1 };
  });

  const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.0, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  disposables.push(ring.geometry, ring.material);
  let selected = null;

  const regM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.3, 0.3), new THREE.MeshLambertMaterial({ emissive: '#000000' }), NS);
  regM.frustumCulled = false; scene.add(regM);
  disposables.push(regM.geometry, regM.material);
  shops.forEach((s, i) => { regM.setMatrixAt(i, ZERO); regM.setColorAt(i, _c.set('#555')); });

  // ---------- Textur-Atlas (Schilder, Plakate, Preisschilder, Noten) ----------
  const atlas = makeCanvas(ATLAS, ATLAS);
  {
    const g = atlas.g; g.textAlign = 'center'; g.textBaseline = 'middle';
    const board = ([x, y, w, h], bg, border, fg, text, size) => {
      rr(g, x + 3, y + 3, w - 6, h - 6, 10); g.fillStyle = bg; g.fill(); g.lineWidth = 4; g.strokeStyle = border; g.stroke();
      g.fillStyle = fg; fit(g, text, w - 34, size, 900); g.fillText(text, x + w / 2, y + h / 2 + 2);
    };
    board(REG.hall, '#24406e', GOLD, GOLD, 'RATHAUS', 44);
    board(REG.school, '#2f7d4f', '#ffffff', '#ffffff', 'Schule', 40);
    board(REG.bank, '#e2001a', '#ffffff', '#ffffff', 'Sparkasse', 40);
    const disc = ([x, y], bg, ring, fg, text) => { g.beginPath(); g.arc(x + 32, y + 32, 28, 0, 7); g.fillStyle = bg; g.fill(); g.lineWidth = 5; g.strokeStyle = ring; g.stroke(); g.fillStyle = fg; g.font = `900 38px ${FONT}`; g.fillText(text, x + 32, y + 34); };
    disc(REG.coin, '#ffd43b', '#b07d00', '#9a6a00', '€');
    disc(REG.bus, '#ffd400', '#1e9e4a', '#1e9e4a', 'H');
    { // Musiknoten (zwei verbundene Achtel)
      const [x, y] = REG.note;
      const shape = () => { g.beginPath(); g.ellipse(x + 18, y + 48, 10, 7.5, -0.45, 0, 7); g.ellipse(x + 46, y + 42, 10, 7.5, -0.45, 0, 7); g.rect(x + 25, y + 12, 5, 36); g.rect(x + 53, y + 6, 5, 36); g.moveTo(x + 25, y + 12); g.lineTo(x + 58, y + 5); g.lineTo(x + 58, y + 14); g.lineTo(x + 25, y + 21); g.closePath(); };
      shape(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(40,30,70,0.9)'; g.stroke(); shape(); g.fillStyle = '#ffffff'; g.fill('nonzero');
    }
    { const [x, y, w, h] = REG.cheap; rr(g, x + 8, y + 6, w - 16, h - 12, 14); g.fillStyle = '#2fbf71'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.stroke(); g.fillStyle = '#ffffff'; g.font = `900 40px ${FONT}`; g.fillText('€', x + w / 2, y + h / 2 + 2); }
    { const [x, y, w, h] = REG.premium; rr(g, x + 6, y + 6, w - 12, h - 12, 14); const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#ffe680'); gr.addColorStop(1, '#e0a800'); g.fillStyle = gr; g.fill(); g.lineWidth = 4; g.strokeStyle = '#8a5a00'; g.stroke(); g.fillStyle = '#6b4300'; fit(g, '€€€', w - 26, 38, 900); g.fillText('€€€', x + w / 2, y + h / 2 + 2); }
    const poster = ([x, y, w, h], bg, bg2, fg, l1, l2, deco) => {
      const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, bg); gr.addColorStop(1, bg2); g.fillStyle = gr; g.fillRect(x + 2, y + 2, w - 4, h - 4);
      deco(x, y, w, h);
      g.fillStyle = fg; g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 4;
      fit(g, l1, w - 90, 40, 900); g.fillText(l1, x + w / 2 + 34, y + 50);
      fit(g, l2, w - 90, 26, 800); g.fillText(l2, x + w / 2 + 34, y + 92); g.shadowColor = 'transparent';
    };
    const circ = (cx, cy, r, c) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = c; g.fill(); };
    poster(POSTERS[0], '#fff3a0', '#ffd43b', '#6b4a00', 'Limonade!', 'eiskalt & frisch', (x, y) => { circ(x + 46, y + 64, 32, '#f7c600'); circ(x + 46, y + 64, 26, '#fff27a'); g.fillStyle = '#4caf50'; g.fillRect(x + 40, y + 24, 14, 10); });
    poster(POSTERS[1], '#74c0fc', '#1c7ed6', '#ffffff', 'Kauf lokal!', 'in deiner Stadt', (x, y) => { g.fillStyle = '#ffffff'; rr(g, x + 22, y + 44, 48, 44, 6); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(x + 46, y + 44, 13, Math.PI, 0); g.stroke(); });
    poster(POSTERS[2], '#ffc9e3', '#ff8fc7', '#7a1f4f', 'Eis-Sommer', '2 Kugeln, 1 Preis', (x, y) => { g.fillStyle = '#d9a066'; g.beginPath(); g.moveTo(x + 30, y + 58); g.lineTo(x + 62, y + 58); g.lineTo(x + 46, y + 112); g.closePath(); g.fill(); circ(x + 38, y + 50, 14, '#ffffff'); circ(x + 54, y + 46, 14, '#ff6fae'); });
    poster(POSTERS[3], '#9775fa', '#5f3dc4', '#fff3bf', 'Kino-Premiere', 'heute Abend!', (x, y) => { for (const [sx, sy, r] of [[34, 40, 12], [58, 70, 9], [30, 92, 7], [62, 32, 6]]) { g.fillStyle = '#ffd43b'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, rr0 = k % 2 ? r * 0.45 : r; g.lineTo(x + sx + Math.cos(a) * rr0, y + sy + Math.sin(a) * rr0); } g.closePath(); g.fill(); } });
    atlas.tex.needsUpdate = true;
  }
  const decalMat = new THREE.MeshBasicMaterial({ map: atlas.tex, alphaTest: 0.5 });
  disposables.push(atlas.tex, decalMat);

  // ---------- Stadtprojekte (zusammengeführt, bei Änderung neu gebaut) ----------
  let projMesh = null, decalMesh = null, projKey = '';
  const projLv = { ads: 0, bus: 0, park: 0, school: 0, bank: 0 };
  function adSlots(st) { const out = []; for (const s of AD_SLOTS) { if (out.length >= projLv.ads) break; if (s.d < st.districts) out.push(s); } return out; }
  function rebuildProjects(st) {
    const b = new Builder(), q = { p: [], uv: [] };
    hallSign(q);
    for (const s of adSlots(st)) { if (s.k === 'b') buildBillboard(b, q, s); else buildAdColumn(b, s); }
    if (projLv.bus >= 1) for (const s of BUS_STOPS) if (s.d < st.districts) buildBusStop(b, q, s.x, s.z);
    buildPark(b, projLv.park);
    if (projLv.school >= 1) buildSchool(b, q);
    if (projLv.bank >= 1) buildBank(b, q);
    if (projMesh) { scene.remove(projMesh); projMesh.geometry.dispose(); projMesh = null; }
    if (decalMesh) { scene.remove(decalMesh); decalMesh.geometry.dispose(); decalMesh = null; }
    if (b.p.length) { projMesh = new THREE.Mesh(b.build(), matV); projMesh.castShadow = projMesh.receiveShadow = true; scene.add(projMesh); }
    decalMesh = new THREE.Mesh(quadGeo(q), decalMat); scene.add(decalMesh);
  }

  // ---------- Rathaus: Trefferbox + Symbol „Projekt bezahlbar“ ----------
  // zwei Boxen (Gebäude + Uhrturm/Symbol), damit dahinterliegende Bauplätze antippbar bleiben
  const hallHit = new THREE.Mesh(G.box, hitMat); hallHit.position.set(HALL.x, 3.6, HALL.z + 0.4); hallHit.scale.set(8.8, 7.2, 6.0); hallHit.userData = { hall: true }; scene.add(hallHit);
  const hallHit2 = new THREE.Mesh(G.box, hitMat); hallHit2.position.set(HALL.x, 10.8, HALL.z - 0.1); hallHit2.scale.set(3.0, 7.6, 3.0); hallHit2.userData = { hall: true }; scene.add(hallHit2);
  const civicHits = [SCHOOL, BANK].map(P => { const m = new THREE.Mesh(G.box, hitMat); m.position.set(P.x, 2.8, P.z + 0.3); m.scale.set(2.8, 5.6, 3.2); m.userData = { hall: true }; scene.add(m); return m; });
  const hallIconC = makeCanvas(128, 128);
  {
    const g = hallIconC.g;
    g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
    g.beginPath(); g.arc(64, 60, 50, 0, 7); g.fillStyle = '#2fbf71'; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.stroke();
    g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 14 : 32; g.lineTo(64 + Math.cos(a) * r, 62 + Math.sin(a) * r); } g.closePath(); g.fillStyle = '#fff6c8'; g.fill();
  }
  const hallIcon = new THREE.Sprite(new THREE.SpriteMaterial({ map: hallIconC.tex, transparent: true, depthWrite: false }));
  hallIcon.center.set(0.5, 0); hallIcon.visible = false; hallIcon.renderOrder = 6; scene.add(hallIcon);
  disposables.push(hallIconC.tex, hallIcon.material);
  let hallAfford = false, hallPop = 1;

  // ---------- Zufriedenheits-Smileys + Preisschilder (instanziert) ----------
  const moodG = [0, 1, 2].map(buildSmiley);
  const moodMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const moodM = moodG.map(g => { const m = new THREE.InstancedMesh(g, moodMat, NS); m.frustumCulled = false; for (let k = 0; k < NS; k++) m.setMatrixAt(k, ZERO); scene.add(m); return m; });
  const tagG = [quadGeo(quad({ p: [], uv: [] }, REG.cheap, 0, 0, 0, 0.5, 0.25)), quadGeo(quad({ p: [], uv: [] }, REG.premium, 0, 0, 0, 0.62, 0.31))];
  const tagM = tagG.map(g => { const m = new THREE.InstancedMesh(g, decalMat, NS); m.frustumCulled = false; for (let k = 0; k < NS; k++) m.setMatrixAt(k, ZERO); scene.add(m); return m; });
  disposables.push(...moodG, moodMat, ...tagG);
  const _camR = new THREE.Vector3(), _camU = new THREE.Vector3(), _v3 = new THREE.Vector3();

  // ---------- Stadtfest: Wimpelketten, Ballons, Musiknoten, warmes Licht ----------
  const PENN = ['#ff4d4d', '#ffd43b', '#4dabf7', '#69db7c', '#ff922b', '#b197fc', '#ffffff', '#f783ac'];
  const festMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0 });
  disposables.push(festMat);
  let festMesh = null, festKey = '', festK = 0, festOn = false, festConfT = 0, noteT = 0, lightK = -1;
  function festChain(b, a, c, sag, seed) {
    const dx = c[0] - a[0], dz = c[2] - a[2], len = Math.hypot(dx, dz) || 1, n = Math.max(3, Math.round(len / 0.6)), ux = dx / len, uz = dz / len;
    const pt = t => [a[0] + dx * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + dz * t];
    let prev = pt(0);
    for (let k = 1; k <= n; k++) {
      const cur = pt(k / n), cd = [cur[0], cur[1] - 0.045, cur[2]], pd = [prev[0], prev[1] - 0.045, prev[2]];
      b.tri('#fafafa', prev, cur, cd); b.tri('#fafafa', prev, cd, pd);
      prev = cur;
    }
    for (let k = 0; k < n; k++) { const p = pt((k + 0.5) / n), w = 0.2; b.tri(PENN[(k + seed) % PENN.length], [p[0] - ux * w, p[1], p[2] - uz * w], [p[0] + ux * w, p[1], p[2] + uz * w], [p[0], p[1] - 0.46, p[2]]); }
  }
  const BAL = 72;
  const balloonG = (() => { const b = new Builder(); b.add(G.cyl, '#ffffff', 0, 0.6, 0, 0.012, 1.2, 0.012); b.add(G.cone, '#ffffff', 0, 1.2, 0, 0.06, 0.1, 0.06, Math.PI, 0, 0); b.add(G.sph, '#ffffff', 0, 1.56, 0, 0.3, 0.38, 0.3); return b.build(); })();
  const balloonM = new THREE.InstancedMesh(balloonG, new THREE.MeshLambertMaterial({ vertexColors: true }), BAL);
  balloonM.frustumCulled = false; balloonM.visible = false; scene.add(balloonM);
  for (let k = 0; k < BAL; k++) { balloonM.setMatrixAt(k, ZERO); balloonM.setColorAt(k, _c.set(WHITE)); }
  disposables.push(balloonG, balloonM.material);
  let balloons = [];
  function rebuildFest(D) {
    if (festMesh) { scene.remove(festMesh); festMesh.geometry.dispose(); festMesh = null; }
    const b = new Builder(), bal = [], E = 12.95, TOP = 5.55, open = d => d < D;
    for (let d = 0; d < Math.min(D, CENTERS.length); d++) {
      const [cx, cz] = CENTERS[d];
      const cs = [[-E, E], [E, E], [E, -E], [-E, -E]].map(([x, z]) => [cx + x, TOP, cz + z]);
      for (const [x, , z] of cs) { b.add(G.cyl, '#f1ead8', x, 0.13 + TOP / 2, z, 0.07, TOP, 0.07); b.add(G.sph, GOLD, x, TOP + 0.1, z, 0.12, 0.12, 0.12); b.bx('#8d8577', x, 0.13, z, 0.3, 0.2, 0.3); }
      cs.forEach((p, k) => festChain(b, p, cs[(k + 1) % 4], 0.75, k * 3 + d));
      cs.forEach(([x, y, z], k) => { for (let j = 0; j < 4; j++) bal.push({ x, y: y + 0.1, z, a: j / 4 * Math.PI * 2 + k * 0.7, c: PENN[(j + k * 2 + d) % PENN.length] }); });
    }
    for (const [a, c] of [[0, 1], [2, 3]]) if (open(a) && open(c)) for (const oz of [E, -E]) festChain(b, [CENTERS[a][0] + E, TOP, CENTERS[a][1] + oz], [CENTERS[c][0] - E, TOP, CENTERS[c][1] + oz], 0.3, a + 5);
    for (const [a, c] of [[0, 2], [1, 3]]) if (open(a) && open(c)) for (const ox of [E, -E]) festChain(b, [CENTERS[a][0] + ox, TOP, CENTERS[a][1] - E], [CENTERS[c][0] + ox, TOP, CENTERS[c][1] + E], 0.3, a + 7);
    // Rathaus: Ketten vom Uhrturm zu den Dachecken
    for (const sx of [-1, 1]) {
      festChain(b, [HALL.x + sx * 1.0, 8.85, HALL.z + 0.95], [HALL.x + sx * 3.55, 5.3, HALL.z + 1.65], 0.35, sx > 0 ? 2 : 5);
      for (let j = 0; j < 3; j++) bal.push({ x: HALL.x + sx * 3.55, y: 5.3, z: HALL.z + 1.65, a: j / 3 * Math.PI * 2 + sx, c: PENN[(j * 3 + (sx > 0 ? 1 : 4)) % PENN.length] });
    }
    festMesh = new THREE.Mesh(b.build(), festMat); festMesh.renderOrder = 2; festMesh.visible = false; scene.add(festMesh);
    balloons = bal.slice(0, BAL);
    for (let k = 0; k < BAL; k++) { balloonM.setMatrixAt(k, ZERO); if (balloons[k]) balloonM.setColorAt(k, _c.set(balloons[k].c)); }
    balloonM.instanceMatrix.needsUpdate = true; balloonM.instanceColor.needsUpdate = true;
  }
  const NOTES = 14;
  const noteG = quadGeo(quad({ p: [], uv: [] }, REG.note, 0, 0, 0, 0.75, 0.75));
  const noteM = new THREE.InstancedMesh(noteG, decalMat, NOTES);
  noteM.frustumCulled = false; noteM.visible = false; scene.add(noteM);
  for (let k = 0; k < NOTES; k++) { noteM.setMatrixAt(k, ZERO); noteM.setColorAt(k, _c.set(WHITE)); }
  disposables.push(noteG);
  const notes = Array.from({ length: NOTES }, () => ({ t: 9, life: 2.8, x: 0, y: 0, z: 0, ph: 0 }));
  const hemiCol0 = hemi.color.clone(), sunCol0 = sun.color.clone(), sky0 = new THREE.Color(SKY);
  const hemiWarm = new THREE.Color('#ffdcb5'), sunWarm = new THREE.Color('#ffc58a'), skyWarm = new THREE.Color('#ffd7c2');
  // zeitversetzte Effekte (Feuerwerk, Funken)
  const fxq = [];
  const schedule = (t, fn) => { if (fxq.length < 200) fxq.push({ t, fn }); };

  // ---------- Effekte ----------
  const CONF = 600;
  const confM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 0.15), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), CONF);
  confM.frustumCulled = false; scene.add(confM);
  const conf = []; for (let k = 0; k < CONF; k++) { conf.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rv: 0 }); confM.setMatrixAt(k, ZERO); confM.setColorAt(k, _c.set(WHITE)); }
  const COINS = 48;
  const coinM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 14), new THREE.MeshLambertMaterial({ color: '#ffcc33', emissive: '#7a5200', emissiveIntensity: 0.5 }), COINS);
  coinM.frustumCulled = false; scene.add(coinM);
  const coins = []; for (let k = 0; k < COINS; k++) { coins.push({ life: 0 }); coinM.setMatrixAt(k, ZERO); }
  disposables.push(confM.geometry, confM.material, coinM.geometry, coinM.material);
  let confI = 0, coinI = 0;
  function burst(x, y, z, n, colors, power = 1) {
    n = Math.round(n * (reduced ? 0.4 : 1));
    for (let k = 0; k < n; k++) {
      const c = conf[confI], a = Math.random() * Math.PI * 2, sp = (1.5 + Math.random() * 3) * power;
      Object.assign(c, { life: 1.2 + Math.random() * 0.8, x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: (3 + Math.random() * 4) * power, rx: Math.random() * 6, ry: Math.random() * 6, rv: 4 + Math.random() * 8, sz: 1 });
      confM.setColorAt(confI, _c.set(rnd(colors)));
      confI = (confI + 1) % CONF;
    }
    confM.instanceColor.needsUpdate = true;
  }
  function coinBurst(x, y, z, n) {
    for (let k = 0; k < n; k++) { const c = coins[coinI], a = Math.random() * Math.PI * 2; Object.assign(c, { life: 1.1, x, y, z, vx: Math.cos(a) * 1.4, vz: Math.sin(a) * 1.4 + 0.6, vy: 4.5 + Math.random() * 2, r: Math.random() * 6 }); coinI = (coinI + 1) % COINS; }
  }
  const waves = [];
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); waves.push({ m, t: 9 }); disposables.push(m.geometry, m.material); }
  let waveI = 0;
  const wave = (x, z, color, size = 6) => { const w = waves[waveI]; waveI = (waveI + 1) % waves.length; w.t = 0; w.size = size; w.m.position.set(x, 0.25, z); w.m.material.color.set(color); w.m.visible = true; };
  // schwebende Texte
  const texts = [];
  for (let k = 0; k < 16; k++) { const c = makeCanvas(320, 80); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.tex, transparent: true, depthWrite: false, depthTest: false })); s.visible = false; s.renderOrder = 10; scene.add(s); texts.push({ c, s, t: 9, x: 0, y: 0, z: 0 }); disposables.push(c.tex, s.material); }
  let textI = 0;
  function floatText(x, y, z, str, color = '#ffe066', coin = true) {
    const T = texts[textI]; textI = (textI + 1) % texts.length;
    const g = T.c.g; g.clearRect(0, 0, 320, 80); g.textAlign = 'center'; g.textBaseline = 'middle';
    const size = fit(g, str, coin ? 250 : 300, 50, 900); const tw = g.measureText(str).width; const cx = coin ? 160 + 22 : 160;
    g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(60,40,0,0.85)'; g.strokeText(str, cx, 42); g.fillStyle = color; g.fillText(str, cx, 42);
    const ix = cx - tw / 2 - 30; if (coin) { g.beginPath(); g.arc(ix, 41, 20, 0, 7); g.fillStyle = '#ffcc33'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#a86f00'; g.stroke(); g.fillStyle = '#a86f00'; g.font = `900 24px ${FONT}`; g.fillText('$', ix, 42); }
    void size; T.c.tex.needsUpdate = true;
    Object.assign(T, { t: 0, x, y, z }); T.s.visible = true; return T;
  }
  const icons = [];
  for (let k = 0; k < 10; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconCv.tex, transparent: true, depthWrite: false })); s.visible = false; s.scale.set(0.8, 0.8, 1); scene.add(s); icons.push({ s, t: 9, p: null }); disposables.push(s.material); }

  // ---------- Kamera & Steuerung ----------
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.12, screenSpacePanning: false, minDistance: 14, maxDistance: 110, minPolarAngle: 0.3, maxPolarAngle: 1.2, zoomToCursor: true, rotateSpeed: 0.6, panSpeed: 1.0 });
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.target.set(-0.5, 0, 0);
  const bounds = { x0: -14, x1: 14, z0: -14, z1: 14 };
  let viewW = 1, viewH = 1;
  function idealDist() { const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect); return clamp(34 / (2 * Math.tan(hf / 2)) * 1.05, 30, 80); }
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    viewW = w; viewH = h;
    camera.aspect = w / Math.max(1, h);
    camera.fov = camera.aspect < 0.8 ? 52 : 40;
    camera.updateProjectionMatrix();
  }
  resize();
  {
    const r = idealDist(), phi = 0.92, th = 0.38;
    camera.position.set(controls.target.x + r * Math.sin(phi) * Math.sin(th), r * Math.cos(phi), controls.target.z + r * Math.sin(phi) * Math.cos(th));
    controls.update();
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(canvas);
  window.addEventListener('resize', resize);
  let focusAnim = null;
  // px/py: der Punkt (x, h, z) erscheint um px Bildpunkte nach rechts bzw. py nach unten versetzt (z. B. neben der Karte am linken Rand)
  function startFocus(x, z, dist, px = 0, py = 0, h = 0) {
    const off = camera.position.clone().sub(controls.target);
    const d1 = dist ?? clamp(off.length(), 22, 48), to = new THREE.Vector3(x, 0, z);
    if (px || py) {
      // Sehstrahl durch den Wunschpunkt (Blickrichtung bleibt gleich) -> Zielpunkt am Boden so wählen, dass (x, h, z) dort erscheint
      const tn = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), o1 = off.clone().multiplyScalar(d1 / Math.max(1e-6, off.length()));
      const dir = new THREE.Vector3(2 * px / Math.max(1, viewW) * tn * camera.aspect, -2 * py / Math.max(1, viewH) * tn, -1).applyQuaternion(camera.quaternion);
      if (dir.y < -1e-3 && o1.y > h) { const t = (h - o1.y) / dir.y; to.y = h; to.sub(o1).addScaledVector(dir, -t); to.y = 0; }
    }
    focusAnim = { t: 0, from: controls.target.clone(), to, off, d0: off.length(), d1 };
  }
  function clampTarget() {
    const t = controls.target, nx = clamp(t.x, bounds.x0, bounds.x1), nz = clamp(t.z, bounds.z0, bounds.z1), ny = clamp(t.y, 0, 4);
    if (nx !== t.x || nz !== t.z || ny !== t.y) { camera.position.x += nx - t.x; camera.position.z += nz - t.z; camera.position.y += ny - t.y; t.set(nx, ny, nz); }
  }

  // ---------- Eingabe (Tippen vs. Ziehen) ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const downs = new Map(); let multi = false, lastDistTap = { d: -1, t: 0 };
  const onDown = e => { focusAnim = null; downs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() }); if (downs.size > 1) multi = true; };
  const onUp = e => {
    const d = downs.get(e.pointerId); downs.delete(e.pointerId);
    if (!d) return;
    const wasMulti = multi; if (downs.size === 0) multi = false;
    if (wasMulti || e.type === 'pointercancel') return;
    if (e.button > 0) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8 && performance.now() - d.t < 350) tap(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  let lastState = null;
  const hitList = [];
  function tap(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    scene.updateMatrixWorld();
    const hit = ray.intersectObjects(hitList, false)[0];
    if (!hit || !lastState) return H.tapEmpty();
    const u = hit.object.userData;
    if (u.hall) return H.tapCityHall?.();
    if (u.d !== undefined) { lastDistTap = { d: u.d, t: performance.now() }; return H.tapDistrict(u.d); }
    const s = lastState.shops[u.i];
    if (s.level > 0) return H.tapShop(u.i);
    if (L.shopUnlocked(lastState, u.i)) return H.tapLot(u.i);
    return H.tapDistrict(SHOPS[u.i].district);
  }

  // ---------- Zeichnen von Schildern ----------
  function drawSign(s, style) {
    const g = s.signC.g, S = SHOPS[s.i];
    g.clearRect(0, 0, 512, 88); g.shadowColor = 'transparent';
    rr(g, 4, 4, 504, 80, style ? 18 : 8);
    if (style) { g.fillStyle = S.color; g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke(); }
    else { const gr = g.createLinearGradient(0, 0, 0, 88); gr.addColorStop(0, '#b8875a'); gr.addColorStop(1, '#9a6e46'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(80,50,25,0.5)'; g.lineWidth = 3; for (const y of [30, 58]) { g.beginPath(); g.moveTo(12, y); g.lineTo(500, y); g.stroke(); } g.lineWidth = 6; g.strokeStyle = '#6e4a2c'; rr(g, 4, 4, 504, 80, 8); g.stroke(); }
    g.fillStyle = style ? '#fff' : '#fff4dc'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, S.name, 460, style ? 52 : 50, style ? 800 : 700);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 4; g.fillText(S.name, 256, 47); g.shadowColor = 'transparent';
    s.signC.tex.needsUpdate = true;
  }
  function drawBadge(s, level) {
    const g = s.badgeC.g, S = SHOPS[s.i], gold = level >= 100;
    g.clearRect(0, 0, 256, 80);
    rr(g, 6, 8, 244, 64, 32); g.fillStyle = gold ? '#ffd43b' : '#ffffff'; g.fill(); g.lineWidth = 7; g.strokeStyle = S.color; g.stroke();
    g.fillStyle = '#2b2d42'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const str = 'Stufe ' + L.format(level); fit(g, str, 210, 40, 900); g.fillText(str, 128, 42);
    s.badgeC.tex.needsUpdate = true;
  }
  function drawLot(s, afford, state) {
    const g = s.lotLabel.g, S = SHOPS[s.i];
    g.clearRect(0, 0, 512, 176);
    g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    rr(g, 12, 10, 488, 150, 30); g.fillStyle = afford ? '#2fbf71' : 'rgba(255,255,255,0.96)'; g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = 6; g.strokeStyle = afford ? '#ffffff' : S.color; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = afford ? '#ffffff' : '#3a3d4d'; const l1 = S.name + ' bauen'; fit(g, l1, 450, 46, 800); g.fillText(l1, 256, 58);
    g.fillStyle = afford ? '#fffbe0' : '#e08a00'; const l2 = '$ ' + L.format(L.buildCost(state, s.i), true); fit(g, l2, 450, 52, 900); g.fillText(l2, 256, 116);
    s.lotLabel.tex.needsUpdate = true;
  }
  function drawDistrict(D, next, afford, state, doneN, allN) {
    const g = D.lab.g, name = DISTRICTS[D.d].name;
    g.clearRect(0, 0, 512, 224);
    g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 12; g.shadowOffsetY = 5;
    rr(g, 14, 12, 484, 196, 34); g.fillStyle = afford ? '#2fbf71' : next ? '#c98f4e' : '#a99a88'; g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = 8; g.strokeStyle = afford ? '#fffbe0' : 'rgba(255,255,255,0.75)'; g.stroke();
    const ny = next ? 62 : 82;
    // Schloss
    if (!afford) { g.fillStyle = 'rgba(255,255,255,0.9)'; rr(g, 46, ny - 16, 50, 40, 8); g.fill(); g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(71, ny - 16, 15, Math.PI, 0); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    fit(g, name, afford ? 440 : 360, next ? 58 : 62, 900); g.fillText(name, afford ? 256 : 280, ny);
    if (next) {
      const l2 = '$ ' + L.format(L.districtCost(state), true);
      g.fillStyle = '#fff6c8'; fit(g, l2, 440, 50, 900); g.fillText(l2, 256, 122);
      rr(g, 86, 152, 340, 44, 22); g.fillStyle = afford ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.16)'; g.fill();
      const l3 = `${doneN}/${allN} Bedingungen` + (afford ? ' ✓' : '');
      g.fillStyle = '#ffffff'; fit(g, l3, 310, 32, 800); g.fillText(l3, 256, 175);
    } else { g.fillStyle = 'rgba(255,255,255,0.85)'; fit(g, 'Bald verfügbar', 440, 44, 900); g.fillText('Bald verfügbar', 256, 156); }
    D.lab.tex.needsUpdate = true;
  }

  // ---------- Häuser-/Baum-Matrizen ----------
  let envDirty = true;
  function writeEnv() {
    houses.forEach((h, k) => {
      const D = dists[h.dist], open = lastState && h.dist < lastState.districts;
      const vis = open && h.rank < 5 + Math.round(4 * D.grow);
      const floors = h.base + Math.round(h.extra * D.grow);
      let a = vis ? 1 : 0;
      if (vis && D.growT < 3) a = backOut((D.growT - h.rank * 0.12) / 0.7);
      for (let f = 0; f < h.base + h.extra; f++) {
        if (!vis || f >= floors || a <= 0.001) { floorMesh.setMatrixAt(h.first + f, ZERO); continue; }
        _m.compose(_v.set(h.x, 0.17 + (f + 0.5) * FH * a, h.z), _q.setFromAxisAngle(UP, h.ry), _s.set(h.w, FH * a, h.d));
        floorMesh.setMatrixAt(h.first + f, _m);
      }
      const ty = 0.17 + floors * FH * a;
      if (!vis || a <= 0.001) { roofG.setMatrixAt(k, ZERO); roofF.setMatrixAt(k, ZERO); return; }
      _q.setFromAxisAngle(UP, h.ry);
      if (h.gable) { roofG.setMatrixAt(k, _m.compose(_v.set(h.x, ty, h.z), _q, _s.set(h.w + 0.3, 1.4 * a, h.d + 0.3))); roofF.setMatrixAt(k, ZERO); }
      else { roofF.setMatrixAt(k, _m.compose(_v.set(h.x, ty + 0.12 * a, h.z), _q, _s.set(h.w + 0.2, 0.24 * a, h.d + 0.2))); roofG.setMatrixAt(k, ZERO); }
    });
    treeData.forEach((t, k) => {
      const open = t.d < 0 || (lastState && t.d < lastState.districts);
      let a = open ? 1 : 0;
      if (open && t.d >= 0 && dists[t.d].growT < 3) a = backOut((dists[t.d].growT - 0.3 - (k % 7) * 0.08) / 0.6);
      if (a <= 0.001) { trunkM.setMatrixAt(k, ZERO); crownM.setMatrixAt(k, ZERO); pineM.setMatrixAt(k, ZERO); return; }
      const y = t.d >= 0 ? 0.15 : 0;
      trunkM.setMatrixAt(k, _m.compose(_v.set(t.x, y, t.z), _q.identity(), _s.set(a, t.h * 1.1 * a, a)));
      if (t.pine) { pineM.setMatrixAt(k, _m.compose(_v.set(t.x, y + t.h * 0.8 * a, t.z), _q, _s.set(t.r * 0.9 * a, t.r * 2.6 * a, t.r * 0.9 * a))); crownM.setMatrixAt(k, ZERO); }
      else { crownM.setMatrixAt(k, _m.compose(_v.set(t.x, y + (t.h + t.r * 0.8) * a, t.z), _q.setFromAxisAngle(UP, k), _s.set(t.r * a, t.r * 0.95 * a, t.r * a))); pineM.setMatrixAt(k, ZERO); }
    });
    for (const m of [floorMesh, roofG, roofF, trunkM, crownM, pineM]) m.instanceMatrix.needsUpdate = true;
  }

  // ---------- sync ----------
  let synced = false, curDistricts = -1;
  function sync(state) {
    if (!state) return;
    lastState = state;
    const D = state.districts;
    let hitsChanged = false;
    if (D !== curDistricts) {
      if (synced && D > curDistricts) for (let d = curDistricts; d < D; d++) if (dists[d] && dists[d].growT > 3) dists[d].growT = 0;
      curDistricts = D; envDirty = true; hitsChanged = true;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let d = 0; d < Math.min(DISTRICTS.length, D + 1); d++) { const [cx, cz] = CENTERS[d]; x0 = Math.min(x0, cx - 16); x1 = Math.max(x1, cx + 16); z0 = Math.min(z0, cz - 16); z1 = Math.max(z1, cz + 16); }
      Object.assign(bounds, { x0, x1, z0, z1 });
    }
    // Wachstum je Stadtteil
    for (let d = 0; d < DISTRICTS.length; d++) {
      let sum = 0; for (const i of DISTRICTS[d].shops) sum += state.shops[i].level;
      const g = Math.round(clamp(Math.log10(1 + sum) / 2.7, 0, 1) * 20) / 20;
      if (g !== dists[d].grow) { dists[d].grow = g; envDirty = true; }
      const locked = d >= D, next = d === D;
      let doneN = 0, allN = 0;
      if (next) { const req = L.districtRequirements ? L.districtRequirements(state) : null; if (req && Array.isArray(req.items)) { allN = req.items.length; for (const it of req.items) if (it.done) doneN++; } }
      const afford = next && (L.canUnlockDistrict ? !!L.canUnlockDistrict(state) : allN > 0 && doneN === allN);
      const key = locked ? `${next}|${afford}|${next ? L.format(L.districtCost(state), true) + '|' + doneN + '/' + allN : ''}` : 'open';
      if (key !== dists[d].key) { dists[d].key = key; dists[d].g.visible = locked; dists[d].afford = afford; if (locked) drawDistrict(dists[d], next, afford, state, doneN, allN); }
    }
    for (const s of shops) {
      const st = state.shops[s.i], built = st.level > 0, unlocked = L.shopUnlocked(state, s.i), tier = lookTier(st.level);
      if (built !== s.built || (built && tier !== s.tier)) {
        for (const k of ['mesh', 'glow', 'beam']) if (s[k]) { s.group.remove(s[k]); s[k].geometry.dispose(); s[k] = null; }
        if (built) {
          const info = buildShopGeo(s.i, tier, shopColors[s.i]);
          s.mesh = new THREE.Mesh(info.geo, matV); s.mesh.castShadow = s.mesh.receiveShadow = true; s.group.add(s.mesh);
          s.info = info; s.top = info.top;
          if (info.glow) { s.glow = new THREE.Mesh(info.glow, glowMat); s.group.add(s.glow); }
          if (info.beam) { s.beam = new THREE.Mesh(info.beam, beamMat); s.beam.renderOrder = 3; s.group.add(s.beam); }
          s.sign.scale.set(info.signW, info.signH, 1); s.sign.position.y = info.signY;
          const style = tier >= 1 ? 1 : 0; if (style !== s.signStyle) { s.signStyle = style; drawSign(s, style); }
          s.badge.position.set(0, info.top + 0.45, -info.D / 2);
          const hh = info.top + 1.5; s.hit.position.set(s.p.x, hh / 2, s.p.z - info.D / 2 + 1.3); s.hit.scale.set(info.W + 1.6, hh, info.D + 3.2);
          if (synced && s.built === false) { s.anim.pop = 0; }
          else if (synced && s.tier >= 0 && tier > s.tier) playLook(s.i, tier);
        }
        s.tier = built ? tier : -1; s.built = built; hitsChanged = true;
      }
      if (built && st.level !== s.level) { s.level = st.level; drawBadge(s, st.level); }
      s.group.visible = built;
      const showLot = unlocked && !built;
      if (showLot !== s.unlocked) { s.unlocked = showLot; s.lot.visible = showLot; hitsChanged = true; if (showLot) { s.hit.position.set(s.p.x, 2.5, s.p.z - 1.8); s.hit.scale.set(7.4, 5, 7.6); } }
      if (showLot) { const af = !!L.canBuild(state, s.i); if (af !== s.afford) { s.afford = af; drawLot(s, af, state); s.plus.material = af ? plusOn : plusOff; } }
      else s.afford = null;
      // Zufriedenheit (Smiley-Stufe) + Preisstrategie
      const h = st.happy, mood = built && Number.isFinite(h) ? (h >= 0.7 ? 0 : h >= 0.45 ? 1 : 2) : -1;
      if (mood !== s.mood) { if (synced && s.mood >= 0 && mood >= 0) s.moodPop = 0; s.mood = mood; }
      s.price = built ? (st.price === 0 ? 0 : st.price === 2 ? 1 : -1) : -1;
    }
    // Stadtprojekte
    let pk = String(D);
    for (const id of PROJ_IDS) { const v = Math.max(0, (L.projectLevel ? L.projectLevel(state, id) : state.projects?.[id]) | 0); projLv[id] = v; pk += '|' + v; }
    if (pk !== projKey) { projKey = pk; rebuildProjects(state); hitsChanged = true; }
    busCount = projLv.bus >= 3 ? 2 : projLv.bus >= 1 ? 1 : 0;
    // Rathaus-Symbol: irgendein Projekt bezahlbar?
    let hallAf = false;
    if (L.projectCost) for (const id of PROJ_IDS) { const c = L.projectCost(state, id); if (Number.isFinite(c) && c <= state.money) { hallAf = true; break; } }
    if (hallAf !== hallAfford) { hallAfford = hallAf; hallIcon.visible = hallAf; hallPop = synced && hallAf ? 0 : 1; }
    // Stadtfest
    festOn = !!state.fest && state.fest.left > 0;
    if (hitsChanged || !hitList.length) {
      hitList.length = 0;
      hitList.push(hallHit, hallHit2);
      if (projLv.school >= 1) hitList.push(civicHits[0]);
      if (projLv.bank >= 1) hitList.push(civicHits[1]);
      for (const s of shops) if (s.built || s.unlocked) hitList.push(s.hit);
      for (const d of dists) if (d.d >= D) hitList.push(d.hit);
    }
    synced = true;
  }

  // ---------- Kunden & Spaziergänger ----------
  function setPath(p, pts, speed = SPEED) { p.path = pts; p.pi = 0; p.speed = speed; }
  function recycle() {
    let best = null; for (let k = 0; k < CUST_SLOTS; k++) { const q = people[k]; if (q.active && !q.gone && (q.st === 'leave' || q.st === 'sad') && (!best || q.path.length - q.pi < best.path.length - best.pi)) best = q; }
    if (!best) return false;
    best.gone = true; custCount--; return true;
  }
  function spawnCustomer(i, state) {
    if (!state || toCount >= MAX_TO) return void H.arrive(i);
    if (custCount >= MAX_CUST && !recycle()) return void H.arrive(i);
    const g = graphFrom(doorNode[i], state.districts);
    const first = state.shops[i].sold === 0 && !people.some(q => q.active && !q.gone && q.kind === 'cust' && q.shop === i && q.st !== 'leave' && q.st !== 'sad');
    const n = first ? pickNode(g, 3, 7) : pickNode(g, 8, 19);
    const p = n >= 0 ? alloc(0, CUST_SLOTS) : null;
    if (!p) return void H.arrive(i);
    custCount++; toCount++;
    const pts = lanePts(chainTo(g, n), p.lane);
    const hp = housePt(n);
    if (hp) pts.unshift(hp);
    p.x = pts[0].x; p.z = pts[0].z; p.kind = 'cust'; p.st = 'to'; p.shop = i;
    setPath(p, pts.slice(1), SPEED * (0.9 + Math.random() * 0.2));
  }
  function exitPath(p, i, state) {
    const g = graphFrom(doorNode[i], state ? state.districts : 1);
    const n = pickNode(g, 4, 11);
    const pts = lanePts(chainTo(g, n).reverse(), p.lane);
    const hp = housePt(n); if (hp) pts.push(hp);
    return pts;
  }
  function slotPos(i, k) { const p = shopPos[i], row = Math.floor(k / 4), col = k % 4; return { x: p.x + (row % 2 ? 3 - col : col) * 0.62, z: p.z + 1.85 + row * 0.7 }; }
  function relayout(i) { shops[i].queue.forEach((p, k) => { const t = slotPos(i, k); if (Math.hypot(t.x - p.x, t.z - p.z) > 0.05) setPath(p, [t], 1.7); }); }
  function release(p, bag, state) {
    const i = p.shop;
    if (bag) { p.bag = true; PM.bag.setColorAt(p.k, shopColors[i]); PM.bag.instanceColor.needsUpdate = true; }
    p.st = 'leave';
    const door = nodes[doorNode[i]];
    setPath(p, [{ x: p.x + 0.4, z: door.z - 0.3 }, ...exitPath(p, i, state)], SPEED);
  }
  function fillQueue(i) {
    const p = alloc(0, CUST_SLOTS); if (!p) return;
    custCount++;
    const door = nodes[doorNode[i]], k = shops[i].queue.length;
    p.x = door.x + (Math.random() < 0.5 ? -1.5 : 3); p.z = door.z + (Math.random() - 0.5) * 0.6; p.kind = 'cust'; p.st = 'queue'; p.shop = i;
    shops[i].queue.push(p); const t = slotPos(i, k); setPath(p, [t], SPEED);
  }
  function showIcon(p) { const ic = icons.find(c => c.t > 1.8) || icons[0]; ic.t = 0; ic.p = p; ic.s.visible = true; }
  function onPathEnd(p, state) {
    if (p.st === 'to') {
      const ok = H.arrive(p.shop);
      if (ok) { p.st = 'queue'; shops[p.shop].queue.push(p); relayout(p.shop); }
      else { p.st = 'sad'; showIcon(p); setPath(p, exitPath(p, p.shop, state), SPEED * 0.85); }
    } else if (p.st === 'queue') { p.tyaw = Math.PI; }
    else if (p.st === 'leave' || p.st === 'sad') p.gone = true;
    else if (p.st === 'stroll') p.wait = 1 + Math.random() * 3.5;
  }
  function strollNext(p, state) {
    const g = graphFrom(p.node, state.districts);
    const n = pickNode(g, 10, 34, false);
    if (n < 0 || n === p.node) { p.wait = 2; return; }
    const pts = lanePts(chainTo(g, n).reverse(), p.lane); pts.shift();
    p.node = n; setPath(p, pts, SPEED * 0.7);
  }
  function maintainStrollers(state) {
    const target = Math.min(STROLL_SLOTS, 3 + 3 * state.districts);
    let n = 0; for (let k = CUST_SLOTS; k < CUST_SLOTS + STROLL_SLOTS; k++) if (people[k].active) n++;
    if (n < target) {
      const cand = []; for (let k = 0; k < nodes.length; k++) if (nodes[k].d < state.districts && nodes[k].spawn) cand.push(k);
      const p = alloc(CUST_SLOTS, CUST_SLOTS + STROLL_SLOTS); if (!p || !cand.length) return;
      const nd = rnd(cand), hp = housePt(nd);
      p.kind = 'stroll'; p.st = 'stroll'; p.node = nd; p.x = hp.x; p.z = hp.z; setPath(p, [{ x: nodes[nd].x, z: nodes[nd].z }], SPEED * 0.7);
      if (Math.random() < 0.3) { p.bag = true; PM.bag.setColorAt(p.k, _c.set(rnd(SHIRT))); PM.bag.instanceColor.needsUpdate = true; }
    }
  }
  // Mitarbeiter
  const STAFF_X = [0, -0.72, 0.72, -1.44, 1.44];
  for (let i = 0; i < NS; i++) for (let j = 0; j < 5; j++) {
    const p = people[CUST_SLOTS + STROLL_SLOTS + i * 5 + j];
    Object.assign(p, { kind: 'staff', apron: true, x: shopPos[i].x + STAFF_X[j], z: shopPos[i].z + 0.62, yaw: 0, tyaw: 0, size: 0.95 + (j % 2) * 0.06, phase: Math.random() * 6 });
    dress(p, SHOPS[i].color, '#3b4a6b');
    PM.apron.setColorAt(p.k, _c.set('#ffffff'));
  }

  // ---------- Feedback ----------
  const pal = i => [SHOPS[i].color, '#ffffff', '#ffd43b', '#ff6b8a', '#4dabf7', '#69db7c'];
  const shopTop = (i, extra = 0) => { const s = shops[i]; return { x: s.p.x, y: (s.built ? s.top : 2.5) + extra, z: s.p.z - (s.info ? s.info.D / 2 : 2.5) }; };
  const flashes = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff8d8', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; scene.add(m); disposables.push(m.geometry, m.material); return { m, t: 9, size: 1 }; });
  let flashI = 0;
  function flash(x, y, z, size) { const F = flashes[flashI]; flashI = (flashI + 1) % flashes.length; F.t = 0; F.size = size; F.m.position.set(x, y, z); F.m.visible = true; }
  function playLook(i, tier) {
    const s = shops[i], now = performance.now();
    if (now - s.lookAt < 1500) return;
    s.lookAt = now;
    if (tier === undefined) tier = lastState ? lookTier(lastState.shops[i].level) : 0;
    s.anim.grow = 0;
    const t = shopTop(i), D = s.info ? s.info.D : 4;
    burst(t.x, t.y * 0.7 + 0.8, t.z, 150, pal(i).concat([GOLD, GOLD]), 1.4);
    burst(t.x, 1.5, s.p.z + 0.6, 40, [GOLD, '#ffffff', SHOPS[i].color], 0.9);
    coinBurst(t.x, 2.4, s.p.z + 0.8, 10);
    wave(s.p.x, s.p.z - D / 2, GOLD, 12); schedule(0.18, () => wave(s.p.x, s.p.z - D / 2, '#ffffff', 8));
    flash(s.p.x, Math.max(2, t.y * 0.5), s.p.z - D / 2, Math.max(5, t.y * 0.75));
    floatText(t.x, t.y + 3.8, t.z, (LOOK_NAMES[tier] || 'Neuer Look') + '!', '#ff9f1c', false);
  }
  function bounce(i, a) { const an = shops[i].anim; an.bt = 0; an.ba = a * MOT; }
  // Einzelfunke / Feuerwerkskugel (nutzen den Konfetti-Pool)
  function spark(x, y, z, vx, vy, vz, color, life = 1.2, sz = 1) {
    const c = conf[confI];
    Object.assign(c, { life, x, y, z, vx, vy, vz, rx: Math.random() * 6, ry: Math.random() * 6, rv: 6 + Math.random() * 8, sz });
    confM.setColorAt(confI, _c.set(color)); confI = (confI + 1) % CONF; confM.instanceColor.needsUpdate = true;
  }
  function shell(x, y, z, n, colors) {
    n = Math.round(n * (reduced ? 0.45 : 1));
    for (let k = 0; k < n; k++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), sp = 5 + Math.random() * 2.5;
      spark(x, y, z, r * Math.cos(a) * sp, u * sp + 1.5, r * Math.sin(a) * sp, colors[k % colors.length], 1.6 + Math.random() * 0.9, 2.4);
    }
  }
  function fireworks() {
    const cols = [['#ff4d4d', '#ffd43b'], ['#4dabf7', '#ffffff'], ['#69db7c', '#ffd43b'], ['#f783ac', '#b197fc'], ['#ff922b', '#fff3bf'], [GOLD, '#ffffff']];
    const N = reduced ? 4 : 9;
    for (let k = 0; k < N; k++) {
      const x = HALL.x + (Math.random() - 0.5) * 16, y = 10.5 + Math.random() * 4, z = HALL.z + 4 + (Math.random() - 0.5) * 6, c = cols[k % cols.length];
      schedule(k * 0.33, () => { burst(HALL.x + (x - HALL.x) * 0.3, HALL_TOP - 1, HALL.z, 6, [c[0], '#fff6c8'], 0.6); });
      schedule(k * 0.33 + 0.45, () => { shell(x, y, z, 70, c); flash(x, y, z, 5); });
      schedule(k * 0.33 + 0.75, () => { burst(x, y - 0.5, z, 12, [GOLD, '#ffffff'], 0.4); });
    }
    wave(HALL.x, HALL.z + 2.5, GOLD, 14);
    burst(HALL.x, HALL_TOP - 1, HALL.z, 60, PENN, 1.3);
  }
  function projectSpot(idx) {
    const st = lastState, id = PROJ_IDS[idx];
    if (!st || !id) return null;
    if (id === 'ads') { const s = adSlots(st), last = s[s.length - 1]; return last ? { x: last.x, y: last.k === 'b' ? 3.6 : 3.1, z: last.z } : null; }
    if (id === 'bus') return projLv.bus >= 1 ? { x: BUS_STOPS[0].x, y: 2.6, z: BUS_STOPS[0].z } : null;
    if (id === 'park') return { x: 0, y: 2.2, z: -3.5 };
    if (id === 'school') return projLv.school >= 1 ? { x: SCHOOL.x, y: 5.8, z: SCHOOL.z } : null;
    return projLv.bank >= 1 ? { x: BANK.x, y: 5.6, z: BANK.z } : null;
  }
  function feedback(type, i, kind) {
    const valid = Number.isInteger(i) && i >= 0 && i < NS;
    if (type === 'fest') { fireworks(); return; }
    if (type === 'project') {
      if (lastState) sync(lastState);
      const id = PROJ_IDS[i], sp = projectSpot(i) || { x: HALL.x, y: HALL_TOP - 1, z: HALL.z };
      const cols = ['#ffd43b', '#ff6b8a', '#4dabf7', '#69db7c', '#ffffff', GOLD];
      burst(sp.x, sp.y, sp.z, 90, cols, 1.2); wave(sp.x, sp.z, GOLD, 9); flash(sp.x, Math.max(1.5, sp.y * 0.6), sp.z, 4);
      schedule(0.2, () => wave(sp.x, sp.z, '#ffffff', 6));
      if (id === 'bank') coinBurst(sp.x, sp.y, sp.z + 0.5, 16);
      if (id === 'park') for (let k = 0; k < 4; k++) burst((Math.random() - 0.5) * 9, 1.2, -3.5 + (Math.random() - 0.5) * 7, 18, FLOWERS.concat(['#69db7c']), 0.7);
      if (id === 'ads') for (const s of shops) if (s.built) bounce(s.i, 0.06);
      burst(HALL.x, HALL_TOP - 1.5, HALL.z, 24, [GOLD, '#ffffff', '#69db7c'], 0.7);
      return;
    }
    if (type === 'ads') { for (const s of shops) if (s.built) { const t = shopTop(s.i, 0.5); burst(t.x, t.y, t.z, 14, pal(s.i), 0.8); bounce(s.i, 0.06); } return; }
    if (type === 'district' || (type === 'deny' && (kind === 'district' || (kind === undefined && lastDistTap.d === i && performance.now() - lastDistTap.t < 1000)))) {
      const D = dists[i]; if (!D) return;
      if (type === 'deny') { D.st = 0; return; }
      if (D.growT > 3) D.growT = 0;
      envDirty = true;
      const [cx, cz] = CENTERS[i];
      for (let k = 0; k < 5; k++) burst(cx + (Math.random() - 0.5) * 18, 3, cz + (Math.random() - 0.5) * 18, 24, ['#ffd43b', '#ff6b8a', '#4dabf7', '#69db7c', '#ffffff', '#b197fc'], 1.1);
      wave(cx, cz, '#ffffff', 22);
      return;
    }
    if (!valid) return;
    const t = shopTop(i), s = shops[i];
    switch (type) {
      case 'build': s.anim.pop = 0; burst(t.x, t.y, t.z, 70, pal(i), 1.1); wave(s.p.x, s.p.z - 2, SHOPS[i].color, 8); break;
      case 'upgrade': bounce(i, 0.08); burst(t.x, t.y + 0.5, t.z, 16, ['#ffffff', '#ffd43b', SHOPS[i].color], 0.6); break;
      case 'speedup': bounce(i, 0.16); burst(t.x, t.y + 0.5, t.z, 80, pal(i), 1.25); wave(s.p.x, s.p.z - 2, GOLD, 9); floatText(t.x, t.y + 2.2, t.z, 'Schneller!', '#ff9f1c'); break;
      case 'staff': bounce(i, 0.07); burst(t.x, 1.6, s.p.z + 0.5, 20, [SHOPS[i].color, '#ffffff'], 0.6); for (let j = 0; j < 5; j++) people[CUST_SLOTS + STROLL_SLOTS + i * 5 + j].hopT = 0; break;
      case 'tip': bounce(i, 0.05); coinBurst(t.x, 2.2, s.p.z + 0.8, 6); break;
      case 'boost': bounce(i, 0.05); burst(t.x, 1.8, s.p.z + 0.9, 10, ['#ffffff', '#ffd43b'], 0.5); for (let j = 0; j < 5; j++) people[CUST_SLOTS + STROLL_SLOTS + i * 5 + j].hopT = 0; break;
      case 'deny': s.anim.st = 0; break;
      case 'look': playLook(i); break;
      case 'perk': {
        bounce(i, 0.12);
        const D = s.info ? s.info.D : 4, W = s.info ? s.info.W : 4, cz = s.p.z - D / 2, n = reduced ? 16 : 44;
        flash(s.p.x, Math.max(2, t.y * 0.5), cz, Math.max(4.5, t.y * 0.6));
        wave(s.p.x, cz, '#b197fc', 10); schedule(0.18, () => wave(s.p.x, cz, GOLD, 7));
        const cols = [GOLD, '#fff6c8', '#b197fc', '#ffffff', SHOPS[i].color];
        for (let k = 0; k < n; k++) schedule(k * 0.022, () => {
          const a = k * 0.62, r = W * 0.6, x = s.p.x + Math.cos(a) * r, z = cz + Math.sin(a) * (D * 0.5 + 0.6), y = 0.4 + (t.y + 0.6) * k / n;
          spark(x, y, z, Math.cos(a) * 0.9, 2.2 + Math.random(), Math.sin(a) * 0.9, cols[k % cols.length], 1.1);
        });
        schedule(n * 0.022, () => { burst(t.x, t.y + 0.6, t.z, 60, cols, 1.2); coinBurst(t.x, t.y, t.z + 0.4, 8); });
        break;
      }
    }
  }
  function select(i) { selected = Number.isInteger(i) && i >= 0 && i < NS ? i : null; ring.visible = selected !== null; if (selected !== null) { ring.position.set(shopPos[selected].x, 0.2, shopPos[selected].z - 1.2); ring.material.color.set(SHOPS[selected].color).lerp(_c.set('#ffffff'), 0.15); } }
  function focus(i, px = 0, py = 0) { if (!(i >= 0 && i < NS)) return; const p = shopPos[i], s = shops[i]; startFocus(p.x, p.z - (px || py ? (s.info ? s.info.D / 2 : 2.5) : 1), undefined, px, py, (s.built ? s.top : 3) * 0.5); }
  function focusDistrict(d, px = 0, py = 0) { if (!(d >= 0 && d < CENTERS.length)) return; startFocus(CENTERS[d][0], CENTERS[d][1] + (px || py ? 2 : 1), Math.max(idealDist(), 34), px, py, px || py ? 3 : 0); }
  function focusHall(px = 0, py = 0) { const d = camera.position.distanceTo(controls.target); startFocus(HALL.x, HALL.z + (px || py ? 0 : 2), (px || py ? clamp(d, 50, 56) : clamp(d, 28, 48)), px, py, 8); }
  const _p = new THREE.Vector3();
  function toScreen(v) {
    v.project(camera);
    const x = (v.x + 1) / 2 * viewW, y = (1 - v.y) / 2 * viewH;
    return { x, y, visible: v.z > -1 && v.z < 1 && x >= 0 && x <= viewW && y >= 0 && y <= viewH };
  }
  function hallScreenPos() {
    _p.set(HALL.x, hallIcon.visible ? hallIcon.position.y + hallIcon.scale.y : HALL_TOP + 0.3, HALL.z - 0.1);
    return toScreen(_p);
  }
  // base = true: Fußpunkt vorne am Laden statt Oberkante des Stufen-Schilds
  function shopScreenPos(i, base) {
    if (i === 'hall') return hallScreenPos();
    if (!(i >= 0 && i < NS)) return { x: 0, y: 0, visible: false };
    const s = shops[i];
    if (base) _p.set(s.p.x, 0.6, s.p.z + 0.6);
    else if (s.built) _p.set(s.p.x, s.top + 0.45 + s.badge.scale.y, s.p.z - s.info.D / 2); else _p.set(s.p.x, s.unlocked ? 3.45 + s.lotSpr.scale.y : 3, s.p.z - 2.5);
    _p.project(camera);
    const x = (_p.x + 1) / 2 * viewW, y = (1 - _p.y) / 2 * viewH;
    return { x, y, visible: _p.z > -1 && _p.z < 1 && x >= 0 && x <= viewW && y >= 0 && y <= viewH };
  }

  // ---------- update ----------
  let time = 0, fps = 60, calls = 0;
  const lp = new THREE.Matrix4();
  function update(dtRaw, state, events) {
    const dt = clamp(Number.isFinite(dtRaw) ? dtRaw : 0, 0, 0.1);
    if (dtRaw > 0) fps += (Math.min(240, 1 / Math.max(dtRaw, 1e-3)) - fps) * 0.05;
    time += dt;
    if (state) sync(state);
    state = lastState;
    if (events && state) for (const e of events) {
      if (!e || !(e.shop >= 0 && e.shop < NS)) continue;
      if (e.type === 'spawn') spawnCustomer(e.shop, state);
      else if (e.type === 'sale') { const s = shops[e.shop]; s.pending += e.amount || 0; const p = s.queue.shift(); if (p) { release(p, true, state); relayout(e.shop); } }
    }
    if (state) {
      for (const s of shops) {
        while (s.queue.length > state.shops[s.i].queue) { release(s.queue.shift(), true, state); relayout(s.i); }
        s.textCd -= dt;
        if (s.pending > 0 && s.textCd <= 0) { const t = shopTop(s.i, 0.9); if (s.lastText && s.lastText.t < 1.15) s.lastText.t = 1.15; s.lastText = floatText(t.x, t.y + 0.9 + 0.9 * Math.min(lblPx(26, 0.9), 2.1), t.z, '+' + L.format(s.pending)); s.pending = 0; s.textCd = 0.6; }
      }
      for (const s of shops) if (s.queue.length < Math.min(8, state.shops[s.i].queue) && (custCount < MAX_CUST || recycle())) fillQueue(s.i);
      maintainStrollers(state);
    }
    // Personen bewegen
    custCount = 0; toCount = 0;
    for (let k = 0; k < CUST_SLOTS + STROLL_SLOTS; k++) {
      const p = people[k];
      if (!p.active) continue;
      if (k < CUST_SLOTS && !p.gone) { custCount++; if (p.st === 'to') toCount++; }
      if (p.gone) { p.fade -= dt * 3; p.moving = false; if (p.fade <= 0) { p.active = false; p.bag = false; } continue; }
      p.fade = Math.min(1, p.fade + dt * 3);
      if (p.wait > 0) { p.wait -= dt; p.moving = false; if (p.wait <= 0 && p.st === 'stroll' && state) strollNext(p, state); }
      else if (p.path && p.pi < p.path.length) {
        let step = p.speed * dt;
        while (step > 0 && p.pi < p.path.length) {
          const t = p.path[p.pi], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
          if (d > 0.02) p.tyaw = Math.atan2(dx, dz);
          if (d <= step) { p.x = t.x; p.z = t.z; step -= d; p.pi++; if (p.pi >= p.path.length) { onPathEnd(p, state); break; } }
          else { p.x += dx / d * step; p.z += dz / d * step; step = 0; }
        }
        p.moving = true; p.phase += dt * p.speed * 4.4;
      } else p.moving = false;
      let dy = p.tyaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 10);
    }
    // Mitarbeiter
    for (let i = 0; i < NS; i++) {
      const st = state ? state.shops[i] : null, s = shops[i];
      for (let j = 0; j < 5; j++) {
        const p = people[CUST_SLOTS + STROLL_SLOTS + i * 5 + j];
        const on = !!st && st.level > 0 && j < st.staff;
        if (on && !p.active) { p.active = true; p.fade = 0; }
        if (!on) { p.fade = Math.max(0, p.fade - dt * 4); if (p.fade <= 0) p.active = false; continue; }
        p.fade = Math.min(1, p.fade + dt * 2.5);
        const busy = st.queue > 0;
        p.wave = busy && j === 0 ? 0.5 + 0.5 * Math.sin(time * 7 + i) : Math.max(0, p.wave - dt * 3);
        if (p.hopT !== undefined && p.hopT < 0.5) { p.hopT += dt; p.hop = Math.sin(p.hopT / 0.5 * Math.PI) * 0.35 * MOT; } else p.hop = busy && j > 0 ? Math.abs(Math.sin(time * 6 + j)) * 0.05 * MOT : 0;
        p.yaw = busy ? 0 : Math.sin(time * 0.7 + j * 2 + i) * 0.5;
      }
      // Kasse
      if (st && st.level > 0) {
        regM.setMatrixAt(i, _m.makeTranslation(shopPos[i].x + 1.25, 1.09, shopPos[i].z + 1.1));
        const on = st.queue > 0 && Math.sin(time * 12 + i) > 0;
        regM.setColorAt(i, _c.set(on ? '#7dff9a' : '#4a4f5a'));
      } else regM.setMatrixAt(i, ZERO);
      // Laden-Animation
      const an = s.anim;
      let sx = 1, sy = 1, ox = 0;
      if (an.pop < 1) { an.pop = Math.min(1, an.pop + dt / 0.7); const v = backOut(an.pop); sx = sy = Math.max(0.001, v); }
      if (an.grow < 1) { an.grow = Math.min(1, an.grow + dt / 1.0); const v = backOut(an.grow); sy *= 0.3 + 0.7 * v; sx *= 0.85 + 0.15 * v; }
      if (s.built && s.tier >= 10 && s.info) { s.sparkT -= dt; if (s.sparkT <= 0) { s.sparkT = reduced ? 1.2 : 0.28; burst(s.p.x + (Math.random() - 0.5) * s.info.W, 0.6 + Math.random() * (s.top - 0.6), s.p.z + 0.25, 3, [GOLD, '#fff6c8', '#ffe066'], 0.3); } }
      if (an.bt < 0.7) { an.bt += dt; const u = an.bt / 0.7, w = Math.sin(u * Math.PI * 3) * (1 - u) * an.ba; sy *= 1 + w; sx *= 1 - w * 0.5; }
      if (an.st < 0.45) { an.st += dt; ox = Math.sin(an.st * 45) * 0.18 * (1 - an.st / 0.45); }
      s.group.scale.set(sx, sy, sx); s.group.position.x = s.p.x + ox; s.lot.position.x = s.p.x + ox;
      if (s.lot.visible) {
        const af = s.afford;
        s.plus.rotation.y = time * (af ? 2.2 : 0.8) * MOT;
        s.plus.position.y = 2.2 + (af ? Math.abs(Math.sin(time * 3.2)) * 0.45 : Math.sin(time * 1.5) * 0.12) * MOT;
        const k = af ? 1 + Math.sin(time * 4) * 0.04 * MOT : 1; const ls = Math.min(lblPx(46, 1.79), 1.35); s.lotSpr.scale.set(5.2 * k * ls, 1.79 * k * ls, 1);
      }
      if (s.built) { const bs = Math.min(lblPx(26, 0.9), 2.1); s.badge.scale.set(2.9 * bs, 0.9 * bs, 1); }
    }
    regM.instanceMatrix.needsUpdate = true; regM.instanceColor.needsUpdate = true;
    for (const D of dists) {
      if (D.growT < 3) { D.growT += dt; envDirty = true; }
      if (D.g.visible) {
        let ox = 0; if (D.st < 0.45) { D.st += dt; ox = Math.sin(D.st * 45) * 0.25 * (1 - D.st / 0.45); }
        const k = D.afford ? 1 + Math.abs(Math.sin(time * 3)) * 0.06 * MOT : 1;
        const ds = Math.min(lblPx(84, 3.67), 2.6); D.spr.scale.set(8.4 * k * ds, 3.67 * k * ds, 1);
        D.spr.position.set(CENTERS[D.d][0] + ox, 2.35 + (D.afford ? Math.abs(Math.sin(time * 3)) * 0.4 * MOT : 0), CENTERS[D.d][1] + 2);
      }
    }
    if (envDirty) { envDirty = false; writeEnv(); }
    writePeople();
    // zeitversetzte Effekte
    for (let k = fxq.length - 1; k >= 0; k--) { const f = fxq[k]; f.t -= dt; if (f.t <= 0) { fxq.splice(k, 1); f.fn(); } }
    // Smileys (neben dem Stufen-Schild, zur Kamera gedreht) + Preisschilder an der Tür
    _camR.set(1, 0, 0).applyQuaternion(camera.quaternion); _camU.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const s of shops) {
      const g = s.group;
      for (let m = 0; m < 3; m++) if (m !== s.mood) moodM[m].setMatrixAt(s.i, ZERO);
      if (s.mood >= 0 && s.info) {
        if (s.moodPop < 1) s.moodPop = Math.min(1, s.moodPop + dt / 0.45);
        const bs = Math.min(lblPx(26, 0.9), 2.1) * g.scale.y, k = 0.72 * bs * (s.moodPop < 1 ? backOut(s.moodPop) : 1);
        _v3.set(g.position.x, g.position.y + (s.top + 0.45) * g.scale.y, g.position.z - s.info.D / 2 * g.scale.z)
          .addScaledVector(_camR, 1.45 * bs + 0.5 * 0.72 * bs * 1.25).addScaledVector(_camU, 0.45 * bs);
        moodM[s.mood].setMatrixAt(s.i, _m.compose(_v3, camera.quaternion, _s.set(k, k, k)));
      }
      for (let m = 0; m < 2; m++) {
        if (m !== s.price || !s.built) { tagM[m].setMatrixAt(s.i, ZERO); continue; }
        g.updateMatrix();
        tagM[m].setMatrixAt(s.i, _m.multiplyMatrices(g.matrix, _m2.makeTranslation(0, 1.82, 0.13)));
      }
    }
    for (const m of moodM) m.instanceMatrix.needsUpdate = true;
    for (const m of tagM) m.instanceMatrix.needsUpdate = true;
    // Rathaus-Symbol
    if (hallIcon.visible) {
      if (hallPop < 1) hallPop = Math.min(1, hallPop + dt / 0.5);
      const k = Math.min(lblPx(40, 1.2), 2.4) * 1.2 * Math.max(0.001, backOut(hallPop));
      hallIcon.scale.set(k, k, 1);
      hallIcon.position.set(HALL.x, HALL_TOP + 0.3 + Math.abs(Math.sin(time * 2.6)) * 0.35 * MOT, HALL.z - 0.1);
    }
    // Stadtfest: sanft ein-/ausblenden
    if (festOn || festK > 0) {
      const D = state ? state.districts : 1;
      if (festKey !== String(D)) { festKey = String(D); rebuildFest(D); }
      festK = festOn ? Math.min(1, festK + dt / 1.6) : Math.max(0, festK - dt / 2.2);
      const fk = ease(festK);
      festMat.opacity = fk; festMesh.visible = fk > 0.002; balloonM.visible = fk > 0.002;
      for (let k = 0; k < balloons.length; k++) {
        const B = balloons[k], a = clamp(festK * 1.5 - (k % 7) * 0.07, 0, 1);
        if (a <= 0.001) { balloonM.setMatrixAt(k, ZERO); continue; }
        const sc = backOut(a), dx = Math.cos(B.a), dz = Math.sin(B.a), tilt = 0.32 + Math.sin(time * 1.3 + k) * 0.07 * MOT;
        _q.setFromAxisAngle(_v3.set(dz, 0, -dx), tilt);
        balloonM.setMatrixAt(k, _m.compose(_v.set(B.x, B.y + Math.sin(time * 2 + k) * 0.05 * MOT, B.z), _q, _s.set(sc, sc, sc)));
      }
      balloonM.instanceMatrix.needsUpdate = true;
      if (festOn && festK > 0.6 && state) {
        festConfT -= dt;
        if (festConfT <= 0) { festConfT = reduced ? 0.9 : 0.3; const d = Math.floor(Math.random() * Math.min(D, CENTERS.length)), [cx, cz] = CENTERS[d]; burst(cx + (Math.random() - 0.5) * 20, 7 + Math.random() * 2, cz + (Math.random() - 0.5) * 20, 10, PENN, 0.5); }
        noteT -= dt;
        if (noteT <= 0) {
          noteT = reduced ? 1.0 : 0.32;
          const k = notes.findIndex(n => n.t >= n.life);
          if (k >= 0) { Object.assign(notes[k], { t: 0, x: HALL.x + (Math.random() - 0.5) * 1.8, y: 10.4, z: HALL.z + 0.6 + (Math.random() - 0.5) * 1.2, ph: Math.random() * 6 }); noteM.setColorAt(k, _c.set(PENN[Math.floor(Math.random() * 6)])); noteM.instanceColor.needsUpdate = true; }
        }
      }
      if (festK !== lightK) {
        lightK = festK;
        hemi.color.copy(hemiCol0).lerp(hemiWarm, fk * 0.7); sun.color.copy(sunCol0).lerp(sunWarm, fk * 0.6);
        scene.background.copy(sky0).lerp(skyWarm, fk * 0.35); scene.fog.color.copy(scene.background);
      }
    }
    let notesOn = false;
    for (let k = 0; k < NOTES; k++) {
      const n = notes[k];
      if (n.t >= n.life) { if (n.t < 99) { n.t = 99; noteM.setMatrixAt(k, ZERO); } continue; }
      n.t += dt; notesOn = true;
      const u = n.t / n.life, sc = Math.min(lblPx(30, 0.75), 2.2) * Math.min(1, n.t * 4) * (u > 0.7 ? Math.max(0, (1 - u) / 0.3) : 1);
      noteM.setMatrixAt(k, _m.compose(_v.set(n.x + Math.sin(n.t * 2.2 + n.ph) * 0.45 * MOT, n.y + n.t * 1.15, n.z), camera.quaternion, _s.set(sc, sc, sc)));
      if (n.t >= n.life) noteM.setMatrixAt(k, ZERO);
    }
    noteM.visible = notesOn;
    noteM.instanceMatrix.needsUpdate = true;
    // Effekte
    for (let k = 0; k < CONF; k++) {
      const c = conf[k]; if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) { confM.setMatrixAt(k, ZERO); continue; }
      c.vy -= 9 * dt; c.vx *= 1 - dt * 1.5; c.vz *= 1 - dt * 1.5; if (c.vy < -2.2) c.vy = -2.2;
      c.x += c.vx * dt; c.y = Math.max(0.2, c.y + c.vy * dt); c.z += c.vz * dt; c.rx += c.rv * dt; c.ry += c.rv * 0.7 * dt;
      const sc = Math.min(1, c.life * 2) * (c.sz || 1);
      confM.setMatrixAt(k, _m.compose(_v.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.rx, c.ry, 0)), _s.set(sc, sc, sc)));
    }
    confM.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < COINS; k++) {
      const c = coins[k]; if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) { coinM.setMatrixAt(k, ZERO); continue; }
      c.vy -= 11 * dt; c.x += c.vx * dt; c.y = Math.max(0.3, c.y + c.vy * dt); c.z += c.vz * dt; c.r += dt * 9;
      coinM.setMatrixAt(k, _m.compose(_v.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(Math.PI / 2, 0, c.r)), _s.set(1, 1, 1)));
    }
    coinM.instanceMatrix.needsUpdate = true;
    for (const w of waves) if (w.t < 0.8) { w.t += dt; const u = w.t / 0.8; w.m.scale.setScalar(1 + u * w.size); w.m.material.opacity = 0.8 * (1 - u); if (u >= 1) w.m.visible = false; }
    for (const T of texts) if (T.t < 1.3) { T.t += dt; const u = T.t / 1.3; T.s.position.set(T.x, T.y + u * 1.8, T.z); T.s.material.opacity = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3; const k = (u < 0.15 ? 0.6 + u / 0.15 * 0.4 : 1) * Math.min(lblPx(34, 0.9), 2.4); T.s.scale.set(3.6 * k, 0.9 * k, 1); if (u >= 1) T.s.visible = false; }
    for (const ic of icons) if (ic.t < 1.8) { ic.t += dt; const p = ic.p; if (!p || !p.active || ic.t >= 1.8) { ic.s.visible = false; ic.t = 9; continue; } ic.s.position.set(p.x, 1.75 * p.size + 0.2 + Math.sin(ic.t * 5) * 0.06, p.z); ic.s.material.opacity = Math.min(1, (1.8 - ic.t) * 3); const is = Math.min(lblPx(30, 0.8), 2) * 0.8; ic.s.scale.set(is, is, 1); }
    if (ring.visible) { const k = 1 + Math.sin(time * 4) * 0.04 * MOT; ring.scale.set(k, k, 1); ring.material.opacity = 0.85 + Math.sin(time * 4) * 0.15; }
    glowMat.color.setScalar(reduced ? 1 : 0.8 + 0.2 * Math.sin(time * 2.4));
    for (const F of flashes) if (F.t < 0.6) { F.t += dt; const u = F.t / 0.6; F.m.scale.setScalar(F.size * (0.3 + u)); F.m.material.opacity = 0.75 * (1 - u) * (1 - u); if (u >= 1) F.m.visible = false; }
    plume.scale.set(1, 1 + Math.sin(time * 5) * 0.15 * MOT, 1);
    for (const b of boats) { b.m.position.y = -0.5 + Math.sin(time * 1.3 + b.ph) * 0.08; b.m.rotation.z = Math.sin(time * 1.1 + b.ph) * 0.04; if (b.sail) { const a = time * 0.05 + b.ph; b.m.position.x = b.x + Math.sin(a) * 6; b.m.position.z = b.z + Math.cos(a) * 4; b.m.rotation.y = a + Math.PI / 2; } }
    updateCars(dt, state);
    // Kamera
    if (focusAnim) {
      focusAnim.t = Math.min(1, focusAnim.t + dt / 0.8);
      const u = ease(focusAnim.t);
      controls.target.lerpVectors(focusAnim.from, focusAnim.to, u);
      const dist = focusAnim.d0 + (focusAnim.d1 - focusAnim.d0) * u;
      camera.position.copy(controls.target).addScaledVector(focusAnim.off, dist / focusAnim.d0);
      if (focusAnim.t >= 1) focusAnim = null;
    }
    controls.update();
    clampTarget();
    wpp = 2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.max(1, viewH);
    renderer.render(scene, camera);
    calls = renderer.info.render.calls;
  }
  let wpp = 0.05;
  const lblPx = (px, h) => Math.max(0.7, px * wpp / h);

  function writePeople() {
    for (let k = 0; k < P_CAP; k++) {
      const p = people[k];
      if (!p.active || p.fade <= 0.001) {
        if (p.zeroed) continue;
        p.zeroed = true;
        PM.leg.setMatrixAt(2 * k, ZERO); PM.leg.setMatrixAt(2 * k + 1, ZERO); PM.arm.setMatrixAt(2 * k, ZERO); PM.arm.setMatrixAt(2 * k + 1, ZERO);
        PM.body.setMatrixAt(k, ZERO); PM.head.setMatrixAt(k, ZERO); PM.hair.setMatrixAt(k, ZERO); PM.bag.setMatrixAt(k, ZERO); PM.apron.setMatrixAt(k, ZERO);
        continue;
      }
      p.zeroed = false;
      const sc = p.size * ease(clamp(p.fade, 0, 1));
      const bob = p.moving ? Math.abs(Math.sin(p.phase)) * 0.06 * MOT : 0;
      lp.compose(_v.set(p.x, 0.14 + bob + p.hop, p.z), _q.setFromAxisAngle(UP, p.yaw), _s.set(sc, sc, sc));
      const sw = p.moving ? Math.sin(p.phase) * 0.7 : 0;
      for (let s = 0; s < 2; s++) {
        const sg = s ? -1 : 1;
        _m2.makeRotationX(sw * sg); _m2.setPosition(0.09 * sg, 0.42, 0);
        PM.leg.setMatrixAt(2 * k + s, _m.multiplyMatrices(lp, _m2));
        const wv = s === 0 ? p.wave : 0;
        _m2.makeRotationFromEuler(_e.set(-sw * sg * 0.8 - (p.bag && s === 0 ? 0 : 0), 0, sg * (0.08 + wv * 2.6)));
        _m2.setPosition(0.23 * sg, 0.86, 0);
        _m.multiplyMatrices(lp, _m2);
        PM.arm.setMatrixAt(2 * k + s, _m);
        if (s === 0) { if (p.bag) { _m3.makeTranslation(0, -0.44, 0); PM.bag.setMatrixAt(k, _m3.premultiply(_m)); } else PM.bag.setMatrixAt(k, ZERO); }
      }
      PM.body.setMatrixAt(k, _m.multiplyMatrices(lp, _m2.makeTranslation(0, 0.66, 0)));
      PM.head.setMatrixAt(k, _m.multiplyMatrices(lp, _m2.makeTranslation(0, 1.06, 0)));
      PM.hair.setMatrixAt(k, _m.multiplyMatrices(lp, _m2.makeTranslation(0, 1.09, -0.02)));
      PM.apron.setMatrixAt(k, p.apron ? _m.multiplyMatrices(lp, _m2.makeTranslation(0, 0.6, 0.2)) : ZERO);
    }
    for (const m of Object.values(PM)) m.instanceMatrix.needsUpdate = true;
  }

  let carRect = null;
  function updateCars(dt, state) {
    const D = state ? state.districts : 1;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let d = 0; d < D; d++) { x0 = Math.min(x0, CENTERS[d][0] - 15.5); x1 = Math.max(x1, CENTERS[d][0] + 15.5); z0 = Math.min(z0, CENTERS[d][1] - 15.5); z1 = Math.max(z1, CENTERS[d][1] + 15.5); }
    carRect = [x0, x1, z0, z1];
    cars.forEach((c, k) => {
      const lane = c.dir > 0 ? -1.2 : 1.2, ax0 = x0 - lane, ax1 = x1 + lane, az0 = z0 - lane, az1 = z1 + lane;
      const w = ax1 - ax0, h = az1 - az0, per = 2 * (w + h);
      c.u = (c.u + c.dir * c.sp * dt / per + 1) % 1;
      let d = c.u * per, x, z, yaw;
      if (d < w) { x = ax0 + d; z = az1; yaw = Math.PI / 2; } else if ((d -= w) < h) { x = ax1; z = az1 - d; yaw = Math.PI; } else if ((d -= h) < w) { x = ax1 - d; z = az0; yaw = -Math.PI / 2; } else { d -= w; x = ax0; z = az0 + d; yaw = 0; }
      if (c.dir < 0) yaw += Math.PI;
      let dy = yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 8);
      _m.compose(_v.set(x, 0.03, z), _q.setFromAxisAngle(UP, c.yaw), _s.set(1, 1, 1));
      carBody.setMatrixAt(k, _m); carTop.setMatrixAt(k, _m); carWheel.setMatrixAt(k, _m);
    });
    for (const m of [carBody, carTop, carWheel]) m.instanceMatrix.needsUpdate = true;
    // Busse: gleiche Runde; Bus 1 hält an den Haltestellen und holt die Zeit auf der Strecke wieder auf
    busM.count = busCount; busM.visible = busCount > 0;
    for (let k = 0; k < busCount; k++) {
      const c = buses[k], lane = c.dir > 0 ? -1.2 : 1.2, ax0 = x0 - lane, ax1 = x1 + lane, az0 = z0 - lane, az1 = z1 + lane;
      const w = ax1 - ax0, h = az1 - az0, per = 2 * (w + h);
      const nStops = c.stops ? BUS_STOPS.filter(s => s.d < D).length : 0;
      if (c.wait > 0) c.wait -= dt;
      else { const sp = nStops ? per / Math.max(per / 4.5 - nStops * 2.2, per / 7) : 4.5; c.u = (c.u + c.dir * sp * dt / per + 1) % 1; }
      let d = c.u * per, x, z, yaw, south = false;
      if (d < w) { x = ax0 + d; z = az1; yaw = Math.PI / 2; south = true; } else if ((d -= w) < h) { x = ax1; z = az1 - d; yaw = Math.PI; } else if ((d -= h) < w) { x = ax1 - d; z = az0; yaw = -Math.PI / 2; } else { d -= w; x = ax0; z = az0 + d; yaw = 0; }
      if (c.dir < 0) yaw += Math.PI;
      if (nStops && south && c.lastX !== null && c.wait <= 0) for (const s of BUS_STOPS) if (s.d < D && c.lastX > s.x && x <= s.x) c.wait = 2.2;
      c.lastX = south ? x : null;
      let dy = yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 8);
      busM.setMatrixAt(k, _m.compose(_v.set(x, 0.03, z), _q.setFromAxisAngle(UP, c.yaw), _s.set(1, 1, 1)));
    }
    if (busCount) busM.instanceMatrix.needsUpdate = true;
  }

  function stats() {
    let walkers = 0, waiting = 0, strollers = 0;
    for (let k = 0; k < CUST_SLOTS; k++) if (people[k].active && !people[k].gone) walkers++;
    for (let k = CUST_SLOTS; k < CUST_SLOTS + STROLL_SLOTS; k++) if (people[k].active) strollers++;
    for (const s of shops) waiting += s.queue.length;
    return { walkers, waiting, strollers, calls, fps: Math.round(fps), triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures };
  }
  function dispose() {
    ro?.disconnect(); window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
    controls.dispose();
    for (const s of shops) s.mesh?.geometry.dispose();
    for (const m of [floorMesh, roofG, roofF, trunkM, crownM, pineM, poleM, headM, carBody, carTop, carWheel, regM, confM, coinM, busM, balloonM, noteM, ...moodM, ...tagM, ...Object.values(PM)]) m.dispose();
    fxq.length = 0;
    scene.traverse(o => { if (o.isMesh && o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); });
    for (const d of disposables) d?.dispose?.();
    renderer.dispose();
  }
  return { sync, update, feedback, select, focus, focusDistrict, focusHall, shopScreenPos, hallScreenPos, resize, stats, dispose, _debug: { camera, controls, bounds, shops, people, tap, buses, projLv, get festK() { return festK; } } };
}
