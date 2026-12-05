import { kindDef } from './catalog';
import type { Item, Opening, RoomDoc, WallId } from './types';

export type V2 = { x: number; z: number };
export interface Pose { x: number; z: number; y: number; rot: number } // rot in degrees

const rad = (d: number) => (d * Math.PI) / 180;

/** Rotate a local vector by rot degrees (same convention as THREE rotation.y). */
export function rotV(v: V2, rot: number): V2 {
  const a = rad(rot), c = Math.cos(a), s = Math.sin(a);
  return { x: v.x * c + v.z * s, z: -v.x * s + v.z * c };
}

/** Inverse of rotV. */
export function unrotV(v: V2, rot: number): V2 {
  return rotV(v, -rot);
}

export function worldPose(doc: RoomDoc, item: Item): Pose {
  if (!item.parent) return { x: item.x, z: item.z, y: item.y, rot: item.rot };
  const p = doc.items.find((i) => i.id === item.parent);
  if (!p) return { x: item.x, z: item.z, y: item.y, rot: item.rot };
  const pp = worldPose(doc, p);
  const o = rotV({ x: item.x, z: item.z }, pp.rot);
  return { x: pp.x + o.x, z: pp.z + o.z, y: pp.y + item.y, rot: pp.rot + item.rot };
}

/** A local rectangle (x0..x1, z0..z1) mapped to world corners. */
export function rectToWorld(pose: Pose, r: { x0: number; x1: number; z0: number; z1: number }): V2[] {
  return [
    { x: r.x0, z: r.z0 }, { x: r.x1, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 },
  ].map((c) => { const v = rotV(c, pose.rot); return { x: pose.x + v.x, z: pose.z + v.z }; });
}

/** Floor footprint rectangles of an item in its local frame (desks with a return have two). */
export function localFootprint(item: Item) {
  const r = [{ x0: -item.w / 2, x1: item.w / 2, z0: -item.d / 2, z1: item.d / 2 }];
  const ret = item.kind === 'desk' ? item.props?.ret : null;
  if (ret && ret.len > item.d) {
    const x0 = ret.side === 'right' ? item.w / 2 - ret.depth : -item.w / 2;
    r.push({ x0, x1: x0 + ret.depth, z0: item.d / 2, z1: -item.d / 2 + ret.len });
  }
  return r;
}

export interface Zone { label: string; poly: V2[]; owner: string }

/** Space an item needs kept clear in front of it (door leaves, drawers). */
export function itemZones(doc: RoomDoc, item: Item): Zone[] {
  const pose = worldPose(doc, item);
  const out: Zone[] = [];
  if (item.kind === 'wardrobe') {
    const leaves: string = item.props?.leaves || 'LR';
    const lw = item.w / leaves.length;
    [...leaves].forEach((h, i) => {
      const x0 = -item.w / 2 + i * lw;
      out.push({ owner: item.id, label: `${item.name}: door ${i + 1}`, poly: rectToWorld(pose, { x0, x1: x0 + lw, z0: item.d / 2, z1: item.d / 2 + lw }) });
    });
  }
  if (item.kind === 'cabinet') {
    const pull = item.props?.pull ?? 0.4;
    out.push({ owner: item.id, label: `${item.name}: drawers`, poly: rectToWorld(pose, { x0: -item.w / 2, x1: item.w / 2, z0: item.d / 2, z1: item.d / 2 + pull }) });
  }
  if (item.kind === 'chair') {
    out.push({ owner: item.id, label: `${item.name}: room to push back`, poly: rectToWorld(pose, { x0: -item.w / 2, x1: item.w / 2, z0: -item.d / 2 - 0.25, z1: -item.d / 2 }) });
  }
  return out;
}

/** Wall frame: start corner, direction along the wall, inward normal. */
export function wallFrame(doc: RoomDoc, wall: WallId) {
  const { w, l } = doc.room;
  switch (wall) {
    case 'N': return { start: { x: 0, z: 0 }, u: { x: 1, z: 0 }, n: { x: 0, z: 1 }, len: w };
    case 'S': return { start: { x: 0, z: l }, u: { x: 1, z: 0 }, n: { x: 0, z: -1 }, len: w };
    case 'W': return { start: { x: 0, z: 0 }, u: { x: 0, z: 1 }, n: { x: 1, z: 0 }, len: l };
    case 'E': return { start: { x: w, z: 0 }, u: { x: 0, z: 1 }, n: { x: -1, z: 0 }, len: l };
  }
}

export function doorGeometry(doc: RoomDoc, o: Opening) {
  const f = wallFrame(doc, o.wall);
  const hingeAt = o.hinge === 'start' ? o.offset : o.offset + o.width;
  const hinge = { x: f.start.x + f.u.x * hingeAt, z: f.start.z + f.u.z * hingeAt };
  const closed = o.hinge === 'start' ? f.u : { x: -f.u.x, z: -f.u.z };
  const swingDir = o.swing === 'out' ? { x: -f.n.x, z: -f.n.z } : f.n;
  return { f, hinge, closed, swingDir };
}

export function doorZone(doc: RoomDoc, o: Opening): Zone | null {
  if (o.swing !== 'in') return null;
  const { hinge, closed, swingDir } = doorGeometry(doc, o);
  const a = hinge, b = { x: hinge.x + closed.x * o.width, z: hinge.z + closed.z * o.width };
  const c = { x: b.x + swingDir.x * o.width, z: b.z + swingDir.z * o.width };
  const d = { x: hinge.x + swingDir.x * o.width, z: hinge.z + swingDir.z * o.width };
  return { owner: o.id, label: `${o.label || 'Door'} swing`, poly: [a, b, c, d] };
}

// --- polygon overlap (separating axis), all polys convex ---
function axes(p: V2[]) {
  return p.map((a, i) => { const b = p[(i + 1) % p.length]; return { x: -(b.z - a.z), z: b.x - a.x }; });
}
function project(p: V2[], ax: V2) {
  let lo = Infinity, hi = -Infinity;
  for (const v of p) { const d = v.x * ax.x + v.z * ax.z; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  return [lo, hi];
}
/** Overlap depth along the weakest axis, in metres (0 = touching or apart). */
export function overlap(a: V2[], b: V2[]): number {
  let min = Infinity;
  for (const ax0 of [...axes(a), ...axes(b)]) {
    const len = Math.hypot(ax0.x, ax0.z) || 1;
    const ax = { x: ax0.x / len, z: ax0.z / len };
    const [a0, a1] = project(a, ax), [b0, b1] = project(b, ax);
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return 0;
    min = Math.min(min, o);
  }
  return min;
}

/** Items that stand on the floor and take floor space (used by the checks). */
export function floorItems(doc: RoomDoc) {
  return doc.items.filter((i) => {
    if (i.hidden) return false;
    const k = kindDef(i.kind);
    if (k?.mounted || k?.flat) return false;
    const pose = worldPose(doc, i);
    return pose.y < 0.4;
  });
}
