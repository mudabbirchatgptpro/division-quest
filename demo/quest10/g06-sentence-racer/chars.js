// Original blocky voxel cast for Clause Kart (no real game characters copied).
// ZIP (the hero), Mr. Mudabbir (rival), Rolf the cat (sidekick), Comma Gremlins (track pests).
import * as THREE from 'three';

// ---------- 16x16 pixel faces ----------
const FACES = {};
function grid(draw) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 16;
  const g = c.getContext('2d'); const p = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  draw(p); return c;
}
const EYE = '#1a1030', W = '#ffffff';
function heroFace(expr) {
  return grid((p) => {
    p(0, 0, '#c98e5a', 16, 16); p(0, 0, '#2a1a12', 16, 3); p(0, 3, '#2a1a12', 2, 3); p(14, 3, '#2a1a12', 2, 3); // hair
    p(2, 3, '#22e8ff', 12, 2); p(4, 3, '#bff4ff', 2, 1); p(10, 3, '#bff4ff', 2, 1); // goggles on forehead
    p(3, 12, '#e0a070', 2, 1); p(11, 12, '#e0a070', 2, 1); // cheeks
    if (expr === 'dizzy') { [[3, 7], [5, 9], [5, 7], [3, 9], [4, 8]].forEach(([x, y]) => { p(x, y, EYE); p(x + 7, y, EYE); }); p(5, 12, EYE, 6, 1); p(4, 13, EYE); p(11, 13, EYE); return; }
    if (expr === 'wow') { p(3, 6, EYE, 3, 4); p(10, 6, EYE, 3, 4); p(4, 7, W); p(11, 7, W); p(7, 11, EYE, 2, 3); p(3, 5, '#2a1a12', 3, 1); p(10, 5, '#2a1a12', 3, 1); return; }
    if (expr === 'determined') { p(3, 7, EYE, 3, 2); p(10, 7, EYE, 3, 2); p(4, 7, W); p(11, 7, W); p(3, 6, '#2a1a12', 2, 1); p(5, 5, '#2a1a12', 1, 1); p(11, 6, '#2a1a12', 2, 1); p(10, 5, '#2a1a12', 1, 1); p(5, 12, EYE, 6, 1); return; }
    if (expr === 'grin') { p(3, 7, EYE, 3, 1); p(3, 6, EYE, 1, 1); p(5, 6, EYE, 1, 1); p(10, 7, EYE, 3, 1); p(10, 6, EYE); p(12, 6, EYE); p(4, 11, EYE, 8, 3); p(5, 11, W, 6, 1); p(5, 13, '#ff6b8a', 6, 1); return; }
    p(3, 7, EYE, 2, 3); p(11, 7, EYE, 2, 3); p(3, 7, W); p(11, 7, W); p(4, 12, EYE); p(11, 12, EYE); p(5, 13, EYE, 6, 1); // happy
  });
}
function mrmFace(expr) {
  return grid((p) => {
    p(0, 0, '#b07850', 16, 16); p(0, 0, '#141014', 16, 3); p(0, 3, '#141014', 1, 3); p(15, 3, '#141014', 1, 3); p(9, 3, '#141014', 6, 1); // hair, side part
    p(2, 6, '#111', 5, 4); p(9, 6, '#111', 5, 4); p(7, 7, '#111', 2, 1); p(3, 7, '#bff4ff', 3, 2); p(10, 7, '#bff4ff', 3, 2); // glasses
    if (expr === 'shocked') { p(4, 7, EYE); p(11, 7, EYE); p(4, 11, '#3b2414', 8, 1); p(6, 12, EYE, 4, 3); p(3, 5, '#141014', 3, 1); p(10, 5, '#141014', 3, 1); return; }
    if (expr === 'laugh') { p(3, 8, EYE, 3, 1); p(10, 8, EYE, 3, 1); p(4, 11, '#3b2414', 8, 1); p(5, 12, EYE, 6, 2); p(6, 12, W, 4, 1); return; }
    p(4, 8, EYE); p(11, 8, EYE); p(9, 5, '#141014', 4, 1); p(4, 11, '#3b2414', 8, 1); p(6, 13, EYE, 5, 1); p(11, 12, EYE); // smug: brow up, smirk, mustache
  });
}
function rolfFace(expr) {
  return grid((p) => {
    p(0, 0, '#8d8a96', 16, 16); p(0, 0, '#6d6a78', 16, 2); p(3, 2, '#6d6a78', 2, 3); p(11, 2, '#6d6a78', 2, 3); p(7, 1, '#6d6a78', 2, 4); // tabby stripes
    p(4, 10, '#f2eef6', 8, 6); // white muzzle
    if (expr === 'wow') { p(3, 6, '#7dff6a', 3, 3); p(10, 6, '#7dff6a', 3, 3); p(4, 7, EYE); p(11, 7, EYE); p(7, 12, EYE, 2, 2); }
    else if (expr === 'smug') { p(3, 7, '#1a1030', 3, 1); p(10, 7, '#1a1030', 3, 1); }
    else { p(3, 6, '#7dff6a', 3, 3); p(10, 6, '#7dff6a', 3, 3); p(4, 6, EYE, 1, 3); p(11, 6, EYE, 1, 3); }
    p(7, 10, '#ff8fb1', 2, 1); p(6, 12, EYE); p(9, 12, EYE); p(7, 13, EYE, 2, 1); // nose + mouth
    p(0, 11, '#ddd', 3, 1); p(13, 11, '#ddd', 3, 1); p(0, 13, '#ddd', 3, 1); p(13, 13, '#ddd', 3, 1); // whiskers
  });
}
function gremlinFace(expr) {
  return grid((p) => {
    p(0, 0, '#7a2cff', 16, 16); p(0, 0, '#9d4dff', 16, 2);
    if (expr === 'poof') { p(3, 5, W, 10, 5); p(5, 7, EYE, 2, 1); p(9, 7, EYE, 2, 1); p(6, 12, EYE, 4, 2); return; }
    p(4, 3, W, 8, 7); p(6, 5, EYE, 4, 4); p(7, 5, W); // one big eye
    p(4, 12, '#1a0030', 8, 2); p(5, 12, W); p(10, 12, W); // toothy grin
  });
}
const FACE_FN = { hero: heroFace, mrm: mrmFace, rolf: rolfFace, gremlin: gremlinFace };
export function faceCanvas(who, expr) { const k = who + ':' + expr; if (!FACES[k]) FACES[k] = FACE_FN[who](expr); return FACES[k]; }
const TEX = {};
function faceTex(who, expr) {
  const k = who + ':' + expr; if (TEX[k]) return TEX[k];
  const t = new THREE.CanvasTexture(faceCanvas(who, expr)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false;
  return (TEX[k] = t);
}
const URLS = {};
export function faceURL(who, expr) {
  const k = who + ':' + expr; if (URLS[k]) return URLS[k];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(faceCanvas(who, expr), 0, 0, 64, 64);
  return (URLS[k] = c.toDataURL());
}

// ---------- voxel builder ----------
const GEO = {};
const geo = (w, h, d) => { const k = w + '|' + h + '|' + d; return GEO[k] || (GEO[k] = new THREE.BoxGeometry(w, h, d)); };
const MATS = {};
const mat = (c) => MATS[c] || (MATS[c] = new THREE.MeshLambertMaterial({ color: c }));
function bx(parent, w, h, d, col, x, y, z) { const m = new THREE.Mesh(geo(w, h, d), typeof col === 'number' || typeof col === 'string' ? mat(col) : col); m.position.set(x, y, z); parent.add(m); return m; }
function limb(parent, w, h, d, col, x, y, z) { // pivot at the top so it swings like a shoulder/hip
  const piv = new THREE.Group(); piv.position.set(x, y, z); parent.add(piv); bx(piv, w, h, d, col, 0, -h / 2, 0); return piv;
}
function headWithFace(parent, who, size, side, y) {
  const fm = new THREE.MeshLambertMaterial({ map: faceTex(who, 'happy') });
  if (who === 'mrm' || who === 'rolf' || who === 'gremlin') fm.map = faceTex(who, who === 'mrm' ? 'smug' : who === 'gremlin' ? 'happy' : 'happy');
  const sm = mat(side);
  const head = new THREE.Mesh(geo(size, size, size), [sm, sm, sm, sm, fm, sm]); // +z face is the front
  head.position.y = y; parent.add(head);
  return { head, fm };
}

function rig(who, opts) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const { skin, shirt, pants, shoes, hair } = opts;
  const legL = limb(body, 0.34, 0.75, 0.38, pants, -0.22, 0.75, 0), legR = limb(body, 0.34, 0.75, 0.38, pants, 0.22, 0.75, 0);
  bx(legL, 0.36, 0.16, 0.48, shoes, 0, -0.72, 0.06); bx(legR, 0.36, 0.16, 0.48, shoes, 0, -0.72, 0.06);
  const torso = bx(body, 0.9, 0.85, 0.5, shirt, 0, 1.18, 0);
  const armL = limb(body, 0.26, 0.75, 0.3, shirt, -0.6, 1.55, 0), armR = limb(body, 0.26, 0.75, 0.3, shirt, 0.6, 1.55, 0);
  bx(armL, 0.24, 0.2, 0.28, skin, 0, -0.78, 0); bx(armR, 0.24, 0.2, 0.28, skin, 0, -0.78, 0);
  const neck = new THREE.Group(); neck.position.y = 1.62; body.add(neck);
  const { head, fm } = headWithFace(neck, who, 0.95, skin, 0.47);
  bx(head, 1.0, 0.22, 1.0, hair, 0, 0.44, 0); bx(head, 1.0, 0.5, 0.2, hair, 0, 0.12, -0.42);
  return { g, body, legL, legR, armL, armR, torso, neck, head, fm, who, expr: 'happy', exprT: 0, base: opts.base || 'happy' };
}

export function makeHero() {
  const r = rig('hero', { skin: 0xc98e5a, shirt: 0xff8a3d, pants: 0x2a2f6b, shoes: 0xffffff, hair: 0x2a1a12, base: 'happy' });
  // spiky voxel hair + goggles + hoodie stripe + lightning badge (original design)
  [[-0.3, 0.62, 0.1], [0.05, 0.68, -0.05], [0.33, 0.6, 0.12]].forEach(([x, y, z]) => bx(r.head, 0.26, 0.26, 0.3, 0x2a1a12, x, y, z));
  bx(r.head, 1.04, 0.16, 1.04, 0x22e8ff, 0, 0.27, 0);
  bx(r.torso, 0.92, 0.12, 0.52, 0xffd23d, 0, -0.2, 0); bx(r.torso, 0.22, 0.3, 0.06, 0xffd23d, 0, 0.12, 0.27);
  bx(r.torso, 0.7, 0.35, 0.2, 0xe0702a, 0, 0.2, -0.32); // hood
  return r;
}
export function makeRival() {
  const r = rig('mrm', { skin: 0xb07850, shirt: 0x1fa3a8, pants: 0x3a3340, shoes: 0x2a1a12, hair: 0x141014, base: 'smug' });
  bx(r.torso, 0.4, 0.18, 0.08, 0xffd23d, 0, 0.36, 0.27); // bow tie
  bx(r.torso, 0.12, 0.6, 0.06, 0xffffff, 0, 0.0, 0.27);
  bx(r.head, 0.5, 0.24, 0.5, 0x141014, 0.2, 0.6, 0); // swoosh of hair
  return r;
}
export function makeRolf() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const grey = 0x8d8a96;
  bx(body, 0.7, 0.55, 1.0, grey, 0, 0.45, -0.1); bx(body, 0.5, 0.2, 0.6, 0xf2eef6, 0, 0.2, 0.05);
  [[-0.22, 0.28], [0.22, 0.28], [-0.22, -0.45], [0.22, -0.45]].forEach(([x, z]) => bx(body, 0.18, 0.3, 0.18, 0xf2eef6, x, 0.12, z));
  const neck = new THREE.Group(); neck.position.set(0, 0.85, 0.35); body.add(neck);
  const { head, fm } = headWithFace(neck, 'rolf', 0.7, grey, 0.15);
  [-0.22, 0.22].forEach((x) => { const e = bx(head, 0.2, 0.24, 0.12, grey, x, 0.44, -0.05); bx(e, 0.1, 0.12, 0.04, 0xff8fb1, 0, -0.02, 0.07); });
  const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.6); body.add(tail);
  const t1 = bx(tail, 0.14, 0.14, 0.4, grey, 0, 0, -0.2); const t2 = new THREE.Group(); t2.position.set(0, 0, -0.4); tail.add(t2); bx(t2, 0.14, 0.4, 0.14, 0x6d6a78, 0, 0.2, 0);
  return { g, body, neck, head, fm, tail, t2, who: 'rolf', expr: 'happy', exprT: 0, base: 'happy', t1 };
}
export function makeGremlin(tint) {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const col = tint || 0x7a2cff;
  const { head, fm } = headWithFace(body, 'gremlin', 1.5, col, 1.05);
  bx(head, 0.16, 0.5, 0.16, 0xffd23d, 0, 1.0, 0); const blob = bx(head, 0.34, 0.34, 0.34, 0xffd23d, 0, 1.35, 0); bx(blob, 0.14, 0.3, 0.14, 0xffd23d, 0.1, -0.25, 0.05); // comma antenna
  const feet = [bx(body, 0.4, 0.3, 0.5, 0x3a1a6b, -0.4, 0.15, 0.1), bx(body, 0.4, 0.3, 0.5, 0x3a1a6b, 0.4, 0.15, 0.1)];
  const arms = [bx(body, 0.2, 0.6, 0.2, col, -0.9, 1.2, 0), bx(body, 0.2, 0.6, 0.2, col, 0.9, 1.2, 0)];
  return { g, body, head, fm, feet, arms, who: 'gremlin', expr: 'happy', exprT: 0, base: 'happy' };
}

export function setFace(c, expr, dur = 1.4) {
  if (!c || c.expr === expr && c.exprT > 0) { if (c) c.exprT = Math.max(c.exprT, dur); return; }
  c.expr = expr; c.exprT = dur; c.fm.map = faceTex(c.who, expr); c.fm.needsUpdate = true;
}
export function tickFace(c, dt) {
  if (c.exprT > 0) { c.exprT -= dt; if (c.exprT <= 0 && c.expr !== c.base) { c.expr = c.base; c.fm.map = faceTex(c.who, c.base); c.fm.needsUpdate = true; } }
}
// pose helpers: 'sit' (driving), 'run', 'idle', 'jump', 'cheer'
export function pose(c, kind, t, steer = 0) {
  const s = Math.sin(t);
  if (kind === 'sit') {
    c.legL.rotation.x = c.legR.rotation.x = -1.45; c.body.position.y = Math.abs(Math.sin(t * 2)) * 0.03;
    c.armL.rotation.x = c.armR.rotation.x = -1.1; c.armL.rotation.z = 0.15 + steer * 0.35; c.armR.rotation.z = -0.15 + steer * 0.35;
    c.neck.rotation.z = -steer * 0.18;
  } else if (kind === 'run') {
    c.legL.rotation.x = s * 0.9; c.legR.rotation.x = -s * 0.9; c.armL.rotation.x = -s * 0.9; c.armR.rotation.x = s * 0.9; c.armL.rotation.z = c.armR.rotation.z = 0;
    c.body.position.y = Math.abs(Math.cos(t)) * 0.16; c.neck.rotation.z = 0;
  } else if (kind === 'jump' || kind === 'cheer') {
    c.armL.rotation.x = c.armR.rotation.x = 0; c.armL.rotation.z = -2.6 - s * 0.2; c.armR.rotation.z = 2.6 + s * 0.2;
    if (kind === 'jump') { c.legL.rotation.x = -0.6; c.legR.rotation.x = 0.3; } else { c.legL.rotation.x = c.legR.rotation.x = -1.45; }
  } else { // idle with a friendly wave
    c.legL.rotation.x = c.legR.rotation.x = 0; c.armL.rotation.x = 0; c.armL.rotation.z = 0.08; c.armR.rotation.x = 0;
    c.armR.rotation.z = 2.5 + Math.sin(t * 3) * 0.35; c.body.position.y = Math.sin(t * 1.5) * 0.04; c.neck.rotation.z = Math.sin(t * 0.8) * 0.08;
  }
}
