import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { productById } from '../model/products';
import type { Item } from '../model/types';

// Each builder draws one item in its own frame: centred on x and z, base at y = 0,
// width along x, depth along z, front facing +z. The viewport places it.

export interface BuildCtx { showOpen: boolean; wallColor: string }

const cache = new Map<string, THREE.Material>();
export function std(color: string, o: { rough?: number; metal?: number; side?: THREE.Side; map?: THREE.Texture } = {}) {
  const k = `s${color}${o.rough}${o.metal}${o.side}${o.map?.uuid}`;
  let m = cache.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide, ...(o.map ? { map: o.map } : {}) }); cache.set(k, m); }
  return m;
}
export function glow(color: string, i = 2.2) {
  const k = `g${color}${i}`;
  let m = cache.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: '#111111', emissive: color, emissiveIntensity: i }); cache.set(k, m); }
  return m;
}
const M = {
  metal: () => std('#1b1d20', { metal: 0.6, rough: 0.35 }),
  black: () => std('#18191c', { rough: 0.45 }),
  white: () => std('#f2f2f2', { rough: 0.35 }),
  oak: () => std('#b08a5e', { rough: 0.55 }),
  gold: () => std('#c9a24a', { metal: 0.6, rough: 0.35 }),
  screen: () => glow('#2b5fa8', 1.0),
};
const PAL = ['#c8553d', '#2b5fa8', '#f2c14e', '#3f7a4a', '#e8e2d6', '#8b5cff', '#1e2024', '#d65f9b'];

function box(g: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material | THREE.Material[]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function rbox(g: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, r = 0.04) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), m);
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function cyl(g: THREE.Object3D, rt: number, rb: number, h: number, x: number, y: number, z: number, m: THREE.Material, seg = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function seg(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) {
  const v = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 10), m);
  mesh.position.copy(a).addScaledVector(v, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  mesh.castShadow = true; g.add(mesh); return mesh;
}
function torus(g: THREE.Object3D, r: number, t: number, x: number, y: number, z: number, m: THREE.Material, arc = Math.PI, rot: [number, number, number] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 24, arc), m);
  mesh.position.set(x, y, z); mesh.rotation.set(...rot); mesh.castShadow = true; g.add(mesh); return mesh;
}
function rgbLight(g: THREE.Object3D, color: string, x: number, y: number, z: number, intensity = 4, dist = 3) {
  const l = new THREE.PointLight(color, intensity, dist, 1.6);
  l.position.set(x, y, z); l.userData.rgb = true; l.visible = false; g.add(l); return l;
}

let pegTex: THREE.CanvasTexture | null = null;
function pegboardMat(w: number, h: number) {
  if (!pegTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const q = c.getContext('2d')!; q.fillStyle = '#1c1e22'; q.fillRect(0, 0, 128, 128); q.fillStyle = '#050506';
    for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) { q.beginPath(); q.roundRect(xx * 32 + (yy % 2) * 16 + 10, yy * 32 + 6, 7, 20, 3.5); q.fill(); }
    pegTex = new THREE.CanvasTexture(c); pegTex.wrapS = pegTex.wrapT = THREE.RepeatWrapping; pegTex.colorSpace = THREE.SRGBColorSpace;
  }
  const t = pegTex.clone(); t.needsUpdate = true; t.repeat.set(w / 0.16, h / 0.16);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.3 });
}

type Builder = (it: Item, g: THREE.Group, ctx: BuildCtx) => void;

const B: Record<string, Builder> = {
  wardrobe(it, g, ctx) {
    const { w, d, h } = it, bg = it.props?.bottomGap ?? 0.05, tg = it.props?.topGap ?? 0.2;
    const leaves: string = it.props?.leaves || 'LR', lw = w / leaves.length, body = std(it.color || '#ddd6cb'), door = std('#f6f4ef', { rough: 0.45 });
    box(g, w, h - tg, d - 0.03, 0, (h - tg) / 2, -0.015, body);
    box(g, w + 0.08, tg, d, 0, h - tg / 2, 0, std(ctx.wallColor, { rough: 0.9 }));
    const pivots: THREE.Group[] = [];
    [...leaves].forEach((hand, i) => {
      const left = hand !== 'R', x0 = -w / 2 + i * lw, sg = left ? 1 : -1;
      const p = new THREE.Group(); p.position.set(left ? x0 : x0 + lw, 0, d / 2); g.add(p);
      const dh = h - tg - bg;
      box(p, lw - 0.008, dh, 0.022, (sg * lw) / 2, bg + dh / 2, 0.011, door);
      box(p, 0.022, 0.45, 0.03, sg * (lw - 0.07), 1.05, 0.035, M.metal());
      p.userData.open = left ? -Math.PI / 2 : Math.PI / 2;
      p.rotation.y = ctx.showOpen ? p.userData.open : 0;
      pivots.push(p);
    });
    g.userData.leaves = pivots;
  },

  cabinet(it, g) {
    const { w, d, h } = it, rows = it.props?.rows ?? 2, cols = it.props?.cols ?? 2;
    box(g, w, h, d, 0, h / 2, 0, std(it.color || '#ddd6cb'));
    const fh = (h - 0.03) / rows, fw = w / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = -w / 2 + (c + 0.5) * fw, y = 0.03 + (r + 0.5) * fh;
      box(g, fw - 0.016, fh - 0.016, 0.006, x, y, d / 2 + 0.003, std('#f6f4ef', { rough: 0.45 }));
      box(g, Math.min(0.3, fw * 0.4), 0.018, 0.02, x, y + fh / 2 - 0.06, d / 2 + 0.014, M.metal());
    }
  },

  bumpout(it, g, ctx) {
    const { w, d, h } = it, nw = Math.min(it.props?.nicheW ?? 0.5, w - 0.06), nh = Math.min(it.props?.nicheH ?? 2, h), sd = (w - nw) / 2, bk = 0.08;
    const wall = std(ctx.wallColor, { rough: 0.9 }), inner = std('#e6dfd2', { rough: 0.9 });
    box(g, sd, h, d, -w / 2 + sd / 2, h / 2, 0, wall);
    box(g, sd, h, d, w / 2 - sd / 2, h / 2, 0, wall);
    box(g, nw, h - nh, d, 0, nh + (h - nh) / 2, 0, wall);
    box(g, nw, nh, bk, 0, nh / 2, -d / 2 + bk / 2, inner);
  },

  desk(it, g) {
    const { w, d, h } = it, top = std(it.color || '#23262b', { rough: 0.4 }), ret = it.props?.ret;
    box(g, w, 0.04, d, 0, h - 0.02, 0, top);
    const legs: [number, number][] = [[w / 2 - 0.06, -d / 2 + 0.06], [-w / 2 + 0.06, -d / 2 + 0.06]];
    if (ret && ret.len > d) {
      const left = ret.side !== 'right', x0 = left ? -w / 2 : w / 2 - ret.depth, zEnd = -d / 2 + ret.len;
      box(g, ret.depth, 0.04, ret.len - d, x0 + ret.depth / 2, h - 0.02, d / 2 + (ret.len - d) / 2, top);
      legs.push([x0 + 0.06, zEnd - 0.06], [x0 + ret.depth - 0.06, zEnd - 0.06], [left ? w / 2 - 0.06 : -w / 2 + 0.06, d / 2 - 0.06]);
    } else legs.push([w / 2 - 0.06, d / 2 - 0.06], [-w / 2 + 0.06, d / 2 - 0.06]);
    for (const [x, z] of legs) box(g, 0.05, h - 0.04, 0.05, x, (h - 0.04) / 2, z, M.metal());
    box(g, w - 0.1, 0.012, 0.02, 0, h - 0.05, -d / 2 + 0.03, glow('#8b5cff', 3));
  },

  chair(it, g) {
    // style from the linked product: basic (mid back), high (tall back + headrest), racing (bucket seat, wings)
    const look = it.props?.look || {}, style: string = look.style || 'high';
    const up = std(look.color || it.color || '#1e2024', { rough: 0.85 }), acc = std(look.accent || it.props?.accent || '#c8553d', { rough: 0.7 });
    const sx = it.w / 0.62, tall = it.h / 1.3;
    for (let i = 0; i < 5; i++) { const a = box(g, 0.3 * sx, 0.03, 0.04, 0, 0.06, 0, M.metal()); a.geometry.translate(0.15 * sx, 0, 0); a.rotation.y = (i * Math.PI * 2) / 5; }
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; cyl(g, 0.025, 0.025, 0.03, Math.cos(a) * 0.29 * sx, 0.02, -Math.sin(a) * 0.29 * sx, M.black()); }
    cyl(g, 0.03, 0.03, 0.38, 0, 0.26, 0, M.metal());
    const seatW = 0.52 * sx, backH = style === 'basic' ? 0.62 : 0.85 * tall, lean = -0.14;
    rbox(g, seatW, 0.1, 0.52, 0, 0.5, 0, up, 0.045);
    const bk = rbox(g, seatW - 0.02, backH, 0.09, 0, 0.55 + backH / 2, -0.28, up, 0.045); bk.rotation.x = lean;
    if (style === 'racing') {
      for (const s2 of [-1, 1]) {
        const w1 = rbox(g, 0.07, backH * 0.75, 0.13, s2 * (seatW / 2 - 0.01), 0.55 + backH * 0.42, -0.25, up, 0.03); w1.rotation.set(lean, -s2 * 0.25, 0);
        rbox(g, 0.07, 0.09, 0.5, s2 * (seatW / 2 - 0.01), 0.56, 0, up, 0.03);
        const st = box(g, 0.035, backH * 0.8, 0.095, s2 * 0.12, 0.55 + backH / 2, -0.275, acc); st.rotation.x = lean;
      }
      const hole = box(g, 0.12, 0.06, 0.1, 0, 0.55 + backH - 0.14, -0.29, M.black()); hole.rotation.x = lean;
    } else if (style === 'high') {
      const st = box(g, 0.12, backH * 0.7, 0.095, 0, 0.55 + backH / 2, -0.276, acc); st.rotation.x = lean;
      const hr = rbox(g, seatW - 0.08, 0.18, 0.2, 0, 0.55 + backH + 0.03, -0.33, up, 0.05); hr.rotation.x = lean;
    }
    for (const s2 of [-1, 1]) { box(g, 0.07, 0.03, 0.3, s2 * (seatW / 2 + 0.03), 0.73, 0.02, M.black()); box(g, 0.04, 0.2, 0.04, s2 * (seatW / 2 + 0.03), 0.63, 0.02, M.metal()); }
  },

  lounge(it, g) {
    const { w, d } = it, look = it.props?.look || {}, up = std(look.color || it.color || '#5a6070', { rough: 1 });
    if (look.style === 'lounge') {
      // low reclined lounge seat with a headrest, on a rocker base
      const base = box(g, w * 0.7, 0.05, d * 0.8, 0, 0.04, 0, M.black()); base.rotation.x = 0.05;
      rbox(g, w, 0.22, d * 0.6, 0, 0.2, d * 0.12, up, 0.1);
      const back = rbox(g, w, 0.75, 0.24, 0, 0.5, -d / 2 + 0.2, up, 0.1); back.rotation.x = -0.45;
      const head = rbox(g, w * 0.6, 0.16, 0.16, 0, 0.84, -d / 2 + 0.02, up, 0.07); head.rotation.x = -0.45;
      return;
    }
    rbox(g, w, 0.3, d * 0.85, 0, 0.17, d * 0.05, up, 0.1);
    const b = rbox(g, w, 0.55, 0.22, 0, 0.5, -d / 2 + 0.13, up, 0.1); b.rotation.x = -0.25;
    for (const s2 of [-1, 1]) rbox(g, 0.14, 0.42, d * 0.8, s2 * (w / 2 - 0.07), 0.3, 0, up, 0.06);
    box(g, w * 0.8, 0.06, d * 0.6, 0, 0.03, 0, M.black());
  },

  tvbench(it, g) {
    const { w, d, h } = it, look = it.props?.look || {}, style: string = look.style || 'frame';
    const body = std(look.color || it.color || '#1c1d20', { rough: 0.5 }), acc = std(look.accent || '#7a5a3e', { rough: 0.55 });
    const consoles = () => { if (it.props?.consoles !== false) { box(g, 0.26, 0.1, 0.32, -w / 2 + 0.25, h + 0.05, 0, M.white()); box(g, 0.2, 0.06, 0.17, w / 2 - 0.2, h + 0.03, 0, M.black()); } };
    const legs = (lh: number, inset = 0.05) => { for (const x of [-w / 2 + inset, w / 2 - inset]) for (const z of [-d / 2 + inset, d / 2 - inset]) cyl(g, 0.018, 0.014, lh, x, lh / 2, z, style === 'doors' ? acc : body, 10); };
    if (style === 'frame') {
      const frame = std(look.color || '#1c1d20', { metal: 0.5, rough: 0.4 }), mesh = std('#2a2c30', { rough: 0.8 });
      box(g, w, 0.03, d, 0, h - 0.015, 0, M.oak());
      for (const x of [-w / 2 + 0.015, w / 2 - 0.015]) for (const z of [-d / 2 + 0.015, d / 2 - 0.015]) box(g, 0.03, h - 0.03, 0.03, x, (h - 0.03) / 2, z, frame);
      box(g, w - 0.03, 0.02, d - 0.03, 0, 0.08, 0, frame);
      for (let i = 0; i < 3; i++) box(g, w / 3 - 0.03, h - 0.14, 0.01, -w / 3 + (i * w) / 3, 0.08 + (h - 0.14) / 2 + 0.01, d / 2 - 0.01, mesh);
    } else if (style === 'cubes') {
      // KALLAX-style: thick frame, open cubes
      const t = 0.038, cols = Math.max(2, Math.round(w / 0.37)), rows = Math.max(1, Math.round(h / 0.37));
      box(g, w, t, d, 0, h - t / 2, 0, body); box(g, w, t, d, 0, t / 2, 0, body);
      for (let c = 0; c <= cols; c++) box(g, c === 0 || c === cols ? t : 0.016, h, d, -w / 2 + (c * w) / cols + (c === 0 ? t / 2 : c === cols ? -t / 2 : 0), h / 2, 0, body);
      for (let r = 1; r < rows; r++) box(g, w, 0.016, d, 0, (r * h) / rows, 0, body);
      box(g, w, h, 0.005, 0, h / 2, -d / 2 + 0.003, body);
    } else if (style === 'open') {
      // VIHALS-style: top, open shelf, low legs
      const lh = 0.12; legs(lh, 0.06);
      box(g, w, 0.025, d, 0, h - 0.0125, 0, body); box(g, w, 0.025, d, 0, lh + 0.0125, 0, body);
      for (const x of [-w / 2 + 0.0125, w / 2 - 0.0125, -w / 6, w / 6]) box(g, 0.025, h - lh - 0.05, d, x, (h + lh) / 2, 0, body);
      box(g, w, 0.02, d, 0, (h + lh) / 2, 0, body);
    } else if (style === 'classic') {
      // HEMNES-style: two drawers under an open shelf, solid top, plinth
      box(g, w, 0.04, d, 0, h - 0.02, 0, body); box(g, w - 0.04, 0.08, d - 0.04, 0, 0.04, 0, body);
      for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) box(g, 0.04, h, d, x, h / 2, 0, body);
      box(g, w - 0.08, 0.02, d - 0.04, 0, h * 0.5, 0, body);
      for (const s2 of [-1, 1]) { box(g, w / 2 - 0.06, h * 0.36, 0.02, (s2 * w) / 4, 0.08 + h * 0.18, d / 2 - 0.01, body); cyl(g, 0.015, 0.015, 0.02, (s2 * w) / 4, 0.08 + h * 0.22, d / 2 + 0.005, M.metal(), 12).rotation.x = Math.PI / 2; }
      box(g, w, h, 0.01, 0, h / 2, -d / 2 + 0.005, body);
    } else {
      // BESTÅ-style with doors: dark carcass, wood fronts, short legs
      const lh = 0.1; legs(lh, 0.05);
      box(g, w, h - lh, d - 0.02, 0, lh + (h - lh) / 2, -0.01, body);
      const n = w > 1.0 ? 2 : 1;
      for (let i = 0; i < n; i++) { const fw = w / n - 0.006; box(g, fw, h - lh - 0.006, 0.02, -w / 2 + (i + 0.5) * (w / n), lh + (h - lh) / 2, d / 2 - 0.01, acc); }
    }
    consoles();
  },

  tv(it, g) {
    const { w, h } = it;
    box(g, w, h, 0.04, 0, h / 2, 0, M.black());
    box(g, w - 0.02, h - 0.02, 0.003, 0, h / 2, 0.021, glow('#3a2a6e', 0.9));
    const bias = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, h + 0.06), glow('#22d3ee', 3)); bias.position.set(0, h / 2, -0.024); g.add(bias); // faces forward only, so it's invisible from behind
    rgbLight(g, '#22d3ee', 0, h / 2, 0.3, 5);
  },

  monitor(it, g) {
    const { w, h } = it, lift = it.props?.lift ?? 0.12, cy = lift + h / 2, curve = it.props?.curve || 0;
    if (curve > 0) {
      const a = w / curve;
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(curve + 0.03, curve + 0.03, h + 0.02, 32, 1, true, Math.PI - a / 2, a), std('#18191c', { side: THREE.DoubleSide }));
      const scr = new THREE.Mesh(new THREE.CylinderGeometry(curve, curve, h - 0.01, 32, 1, true, Math.PI - a / 2 + 0.01, a - 0.02),
        new THREE.MeshStandardMaterial({ color: '#111111', emissive: '#2b5fa8', emissiveIntensity: 1.0, side: THREE.DoubleSide }));
      for (const m of [shell, scr]) { m.position.set(0, cy, curve); m.castShadow = true; g.add(m); }
    } else {
      box(g, w, h, 0.03, 0, cy, 0, M.black());
      box(g, w - 0.03, h - 0.03, 0.004, 0, cy, 0.017, M.screen());
    }
    if (it.props?.arm !== false) {
      const back = -0.18;
      box(g, 0.05, cy, 0.05, 0, cy / 2, back, M.metal());
      box(g, 0.03, 0.03, Math.abs(back), 0, cy, back / 2, M.metal());
    } else { box(g, 0.25, 0.02, 0.2, 0, 0.01, -0.05, M.black()); box(g, 0.05, cy, 0.04, 0, cy / 2, -0.06, M.black()); }
    if (it.props?.lightbar) { box(g, 0.45, 0.03, 0.07, 0, lift + h + 0.02, -0.01, M.black()); box(g, 0.4, 0.006, 0.004, 0, lift + h + 0.006, 0.026, glow('#fff1dc', 2)); }
  },

  keyboard(it, g) {
    box(g, it.w + 0.5, 0.004, it.d + 0.22, 0.12, 0.002, 0.02, std('#2c2f36', { rough: 1 }));
    box(g, it.w, 0.025, it.d, 0, 0.017, 0, std(it.color || '#18191c', { rough: 0.5 }));
    rbox(g, 0.06, 0.03, 0.1, it.w / 2 + 0.17, 0.019, 0.02, M.black(), 0.012);
  },

  micarm(it, g) {
    const d = it.d, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    box(g, 0.06, 0.05, 0.08, 0, 0.0, -d / 2 + 0.03, M.metal());
    const c0 = V(0, 0.02, -d / 2 + 0.03), e1 = V(0, 0.5, -d / 2 + 0.05), e2 = V(0, 0.42, d / 2 - 0.02);
    seg(g, c0, e1, 0.012, M.metal()); seg(g, e1, e2, 0.012, M.metal());
    cyl(g, 0.03, 0.03, 0.17, 0, 0.3, d / 2 - 0.02, std(it.color || '#2a2c30'));
    torus(g, 0.05, 0.006, 0, 0.32, d / 2 - 0.02, M.metal(), Math.PI * 2, [Math.PI / 2, 0, 0]);
  },

  headsetstand(it, g) {
    cyl(g, 0.07, 0.08, 0.02, 0, 0.01, 0, std(it.color || '#b89a6e'));
    seg(g, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.27, 0), 0.012, std(it.color || '#b89a6e'));
    torus(g, 0.085, 0.016, 0, 0.22, 0, M.black(), Math.PI, [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) box(g, 0.04, 0.09, 0.06, s * 0.085, 0.18, 0, M.black());
  },

  mugholder(it, g) {
    const d = it.d;
    box(g, 0.06, 0.02, 0.05, 0, 0.01, -d / 2 + 0.02, M.black());
    box(g, 0.06, 0.08, 0.02, 0, -0.03, -d / 2 + 0.01, M.black());
    torus(g, 0.05, 0.008, 0, -0.04, d / 2 - 0.05, M.black(), Math.PI * 2, [Math.PI / 2, 0, 0]);
    cyl(g, 0.042, 0.036, 0.11, 0, 0.01, d / 2 - 0.05, std('#e9e4da', { rough: 0.4 }));
  },

  organizer(it, g) {
    const { w, d } = it, wood = std(it.color || '#b08a5e');
    box(g, w, 0.025, d, 0, 0.0125, 0, wood);
    box(g, w, 0.18, 0.02, 0, 0.115, -d / 2 + 0.01, wood);
    for (const x of [-w / 3, 0, w / 3]) box(g, 0.012, 0.1, d - 0.04, x, 0.075, 0.01, wood);
    const ph = box(g, 0.075, 0.15, 0.01, -w / 3 + 0.05, 0.11, 0.03, M.black()); ph.rotation.x = -0.25;
    rbox(g, 0.15, 0.04, 0.1, w / 4, 0.05, 0.02, M.white(), 0.02);
    cyl(g, 0.03, 0.03, 0.1, w / 2 - 0.04, 0.075, -0.04, M.black());
  },

  streamdeck(it, g) {
    const sd = box(g, it.w, 0.03, it.d, 0, 0.03, 0, M.black()); sd.rotation.x = -0.25;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) box(g, 0.016, 0.004, 0.016, -0.04 + c * 0.02, 0.047 + (1 - r) * 0.005, -0.02 + r * 0.02, glow(PAL[(r * 5 + c) % PAL.length], 1.6));
  },

  soundbar(it, g) { rbox(g, it.w, it.h, it.d, 0, it.h / 2, 0, std(it.color || '#18191c', { rough: 0.8 }), 0.02); },

  footrest(it, g) { const f = rbox(g, it.w, 0.05, it.d, 0, 0.08, 0, std(it.color || '#2a2c30', { rough: 0.9 }), 0.02); f.rotation.x = 0.25; box(g, it.w * 0.8, 0.03, 0.05, 0, 0.015, 0, M.black()); },

  pc(it, g) {
    const { w, d } = it;
    box(g, w + 0.04, 0.02, d + 0.02, 0, 0.06, 0, M.black());
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) cyl(g, 0.02, 0.02, 0.04, x, 0.02, z, M.black());
    box(g, w - 0.04, 0.48, d - 0.03, 0, 0.31, 0, M.black());
    box(g, 0.004, 0.42, d - 0.08, -(w - 0.04) / 2 - 0.002, 0.31, 0, glow('#8b5cff', 2.5));
    rgbLight(g, '#8b5cff', -w, 0.4, 0, 2, 1.5);
  },

  jetson(it, g) {
    const n = it.props?.boards ?? 9, bs = Math.min(it.w, it.d) - 0.04, frame = std(it.color || '#c8553d');
    for (const [px, pz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(g, 0.015, it.h, 0.015, (px * it.w) / 2.4, it.h / 2, (pz * it.d) / 2.4, frame);
    const step = (it.h - 0.06) / n;
    for (let i = 0; i < n; i++) { box(g, bs, 0.012, bs, 0, 0.04 + i * step, 0, M.black()); box(g, 0.03, 0.006, 0.03, -0.03, 0.05 + i * step, -0.03, glow('#22d3ee', 2)); }
    box(g, it.w, 0.02, it.d, 0, it.h - 0.01, 0, frame);
  },

  rack(it, g) {
    const { w, d, h } = it, fr = std(it.color || '#f2f2f2', { metal: 0.3, rough: 0.4 });
    for (const x of [-w / 2 + 0.01, w / 2 - 0.01]) for (const z of [-d / 2 + 0.01, d / 2 - 0.01]) box(g, 0.02, h - 0.05, 0.02, x, 0.05 + (h - 0.05) / 2, z, fr);
    const ys = [0.07, 0.07 + (h - 0.09) / 2, h - 0.02];
    for (const y of ys) box(g, w, 0.015, d, 0, y, 0, fr);
    for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) cyl(g, 0.022, 0.022, 0.04, x, 0.022, z, M.black());
    for (const dev of it.props?.devices || []) {
      const y = ys[Math.min(dev.shelf ?? 0, ys.length - 1)] + 0.008, n = dev.n || 1;
      const s = dev.type === 'dgx' ? [0.15, 0.05, 0.15] : dev.type === 'agx' ? [0.11, 0.07, 0.11] : [0.2, 0.2, 0.25];
      const m = dev.type === 'dgx' ? M.gold() : M.black();
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * (s[0] + 0.03);
        box(g, s[0], s[1], s[2], x, y + s[1] / 2, 0, m);
        if (dev.type !== 'dgx') box(g, s[0] * 0.8, 0.004, 0.002, x, y + s[1] * 0.6, s[2] / 2 + 0.001, glow('#22d3ee', 2));
      }
    }
  },

  wallshelves(it, g) {
    const { w, d, h } = it, n = Math.max(1, it.props?.count ?? 4), gap = n > 1 ? h / (n - 1) : 0, wood = std(it.color || '#b08a5e');
    for (let r = 0; r < n; r++) {
      const y = r * gap;
      box(g, w, 0.025, d, 0, y, 0, wood);
      box(g, w - 0.04, 0.006, 0.02, 0, y - 0.018, d / 2 - 0.03, glow('#ffb36b', 1.6));
      if (it.props?.decor === false || r === n - 1) continue;
      if (r % 2 === 0) {
        let x = -w / 2 + 0.04, k = r * 5;
        while (x < w / 2 - 0.06) { box(g, 0.016, 0.17, 0.135, x, y + 0.1, -d / 2 + 0.08, std(PAL[(k++ * 3) % PAL.length])); x += 0.018; if (k % 12 === 0) x += 0.1; }
      } else for (let q = 0; q < Math.floor(w / 0.22); q++) { const hh = 0.12 + (q % 3) * 0.05; box(g, 0.09, hh, 0.09, -w / 2 + 0.12 + q * 0.22, y + 0.0125 + hh / 2, 0, std(PAL[(q + r) % PAL.length])); }
    }
    rgbLight(g, '#ffb36b', 0, h / 2, 0.4, 3, 2.4);
  },

  pegboard(it, g) {
    const { w, h } = it, gm = std('#3a3d42', { metal: 0.6, rough: 0.4 });
    box(g, w, h, 0.015, 0, h / 2, 0, [gm, gm, gm, gm, pegboardMat(w, h), gm]);
    if (it.props?.led !== false) box(g, w - 0.06, 0.008, 0.012, 0, h + 0.004, -0.004, glow('#8b5cff', 3));
    const fz = 0.0075;
    for (const a of it.props?.accessories || []) {
      const { x, y } = a;
      if (a.type === 'keyboard') { box(g, 0.36, 0.13, 0.035, x, y, fz + 0.02, std(a.color || '#2b5fa8')); for (const s of [-1, 1]) box(g, 0.02, 0.02, 0.05, x + s * 0.13, y - 0.08, fz + 0.025, gm); }
      if (a.type === 'shelf') {
        box(g, 0.3, 0.015, 0.12, x, y, fz + 0.06, gm);
        for (let f = 0; f < 3; f++) { const hh = 0.08 + (f % 2) * 0.04; box(g, 0.05, hh, 0.05, x - 0.1 + f * 0.1, y + 0.0075 + hh / 2, fz + 0.06, a.items === 'plants' ? std('#3f7a4a', { rough: 0.8 }) : std(PAL[(f + 2) % PAL.length])); }
      }
      if (a.type === 'headset') { torus(g, 0.09, 0.012, x, y + 0.06, fz + 0.03, M.white()); for (const s of [-1, 1]) box(g, 0.035, 0.08, 0.05, x + s * 0.09, y, fz + 0.03, M.white()); }
      if (a.type === 'controller') rbox(g, 0.15, 0.06, 0.06, x, y, fz + 0.035, M.white(), 0.025);
      if (a.type === 'hooks') for (let k = 0; k < 3; k++) box(g, 0.01, 0.01, 0.04, x + k * 0.08, y, fz + 0.02, M.white());
    }
    rgbLight(g, '#8b5cff', 0, h / 2, 0.5, 5, 3);
  },

  rug(it, g) { const r = box(g, it.w, Math.max(it.h, 0.006), it.d, 0, Math.max(it.h, 0.006) / 2, 0, std(it.color || '#5f636b', { rough: 1 })); r.castShadow = false; },

  plant(it, g) {
    cyl(g, it.w * 0.36, it.w * 0.28, it.h * 0.4, 0, it.h * 0.2, 0, std('#e8e2d6', { rough: 0.6 }));
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(it.w * 0.6, 1), std(it.color || '#3f7a4a', { rough: 0.8 }));
    f.scale.set(1, 1.3, 1); f.position.set(0, it.h * 0.62, 0); f.castShadow = true; g.add(f);
  },

  box(it, g) { rbox(g, it.w, it.h, it.d, 0, it.h / 2, 0, std(it.color || '#7a7f88'), 0.01); },
};

export function buildItem(it: Item, ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  // the linked product decides the look (style, colours) unless the item sets its own
  if (!it.props?.look) {
    const p = (it.products || []).map((ip) => productById(ip.id)).find((x) => x?.look);
    if (p) it = { ...it, color: it.color || p.look!.color, props: { ...(it.props || {}), look: p.look } };
  }
  (B[it.kind] || B.box)(it, g, ctx);
  return g;
}
