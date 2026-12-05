import { kindDef } from './catalog';
import { doorZone, floorItems, itemZones, localFootprint, overlap, rectToWorld, rotV, worldPose, wallFrame, type V2, type Zone } from './geom';
import type { Item, RoomDoc } from './types';

export interface Check {
  level: 'error' | 'warn' | 'ok' | 'info';
  title: string;
  detail?: string;
  ids?: string[];
}

const cm = (m: number) => `${Math.round(m * 100)} cm`;

export function footprints(doc: RoomDoc, item: Item): V2[][] {
  const pose = worldPose(doc, item);
  return localFootprint(item).map((r) => rectToWorld(pose, r));
}

function inPoly(p: V2, poly: V2[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Widest walkway (bottleneck width) between two points, on a 5 cm grid. */
function walkway(doc: RoomDoc, blockers: V2[][]) {
  const s = 0.05, { w, l } = doc.room;
  const nx = Math.ceil(w / s), nz = Math.ceil(l / s);
  const blocked = new Uint8Array(nx * nz);
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const p = { x: (ix + 0.5) * s, z: (iz + 0.5) * s };
    if (blockers.some((poly) => inPoly(p, poly))) blocked[iz * nx + ix] = 1;
  }
  // distance to the nearest wall or blocked cell (chamfer 3-4)
  const dist = new Float32Array(nx * nz);
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const k = iz * nx + ix;
    dist[k] = blocked[k] ? 0 : Math.min(ix + 0.5, iz + 0.5, nx - ix - 0.5, nz - iz - 0.5) * 3;
  }
  const pass = (fw: boolean) => {
    for (let a = 0; a < nx * nz; a++) {
      const k = fw ? a : nx * nz - 1 - a, ix = k % nx, iz = (k / nx) | 0;
      for (const [dx, dz, c] of fw ? [[-1, 0, 3], [0, -1, 3], [-1, -1, 4], [1, -1, 4]] : [[1, 0, 3], [0, 1, 3], [1, 1, 4], [-1, 1, 4]]) {
        const x = ix + dx, z = iz + dz;
        if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
        dist[k] = Math.min(dist[k], dist[z * nx + x] + c);
      }
    }
  };
  pass(true); pass(false);
  const width = (k: number) => (dist[k] / 3) * s * 2; // metres
  const cell = (p: V2) => Math.min(nz - 1, Math.max(0, Math.floor(p.z / s))) * nx + Math.min(nx - 1, Math.max(0, Math.floor(p.x / s)));
  return (a: V2, b: V2) => {
    const ka = cell(a), kb = cell(b);
    const ok = (t: number) => {
      if (width(ka) < t || width(kb) < t) return false;
      const seen = new Uint8Array(nx * nz), q = [ka]; seen[ka] = 1;
      while (q.length) {
        const k = q.pop()!; if (k === kb) return true;
        const ix = k % nx, iz = (k / nx) | 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = ix + dx, z = iz + dz; if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
          const n = z * nx + x; if (!seen[n] && width(n) >= t) { seen[n] = 1; q.push(n); }
        }
      }
      return false;
    };
    let lo = 0, hi = 2;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; ok(m) ? (lo = m) : (hi = m); }
    return lo;
  };
}

export function runChecks(doc: RoomDoc): Check[] {
  const out: Check[] = [];
  const { w, l } = doc.room;
  const floor = floorItems(doc);
  const fp = new Map(floor.map((i) => [i.id, footprints(doc, i)]));

  // 1. inside the room
  for (const i of floor) {
    const pts = fp.get(i.id)!.flat();
    const over = Math.max(...pts.map((p) => Math.max(-p.x, p.x - w, -p.z, p.z - l)));
    if (over > 0.02) out.push({ level: 'error', title: `${i.name} goes through a wall`, detail: `By ${cm(over)}.`, ids: [i.id] });
  }

  // 2. items overlapping each other
  const top = (i: Item) => worldPose(doc, i).y + i.h;
  for (let a = 0; a < floor.length; a++) for (let b = a + 1; b < floor.length; b++) {
    const A = floor[a], B = floor[b];
    if (A.parent === B.id || B.parent === A.id) continue;
    const ka = kindDef(A.kind), kb = kindDef(B.kind);
    if (ka?.open && top(B) < A.h - 0.03) continue;
    if (kb?.open && top(A) < B.h - 0.03) continue;
    let o = 0;
    for (const pa of fp.get(A.id)!) for (const pb of fp.get(B.id)!) o = Math.max(o, overlap(pa, pb));
    if (o > 0.02) out.push({ level: 'error', title: `${A.name} and ${B.name} overlap`, detail: `By ${cm(o)}.`, ids: [A.id, B.id] });
  }

  // 3. door swings, closet doors, drawers, chair push-back
  const zones: Zone[] = [];
  for (const o of doc.openings) { const z = doorZone(doc, o); if (z) zones.push(z); }
  for (const i of doc.items) if (!i.hidden) zones.push(...itemZones(doc, i));
  let clearZones = 0;
  for (const z of zones) {
    const hits: string[] = [];
    for (const i of floor) {
      if (i.id === z.owner || kindDef(i.kind)?.flat) continue;
      if (z.label.includes('push back') && kindDef(i.kind)?.open) continue;
      let o = 0; for (const p of fp.get(i.id)!) o = Math.max(o, overlap(z.poly, p));
      if (o > 0.03) hits.push(i.name);
    }
    if (hits.length) out.push({ level: z.label.includes('push back') ? 'warn' : 'error', title: `${z.label} is blocked`, detail: `By ${hits.join(', ')}.`, ids: [z.owner] });
    else clearZones++;
  }
  if (zones.length && clearZones === zones.length) out.push({ level: 'ok', title: 'Every door, closet door and drawer opens fully' });

  // 4. walkways between doors, and to the chair
  const blockers = floor.filter((i) => !['chair', 'lounge', 'footrest'].includes(i.kind) && !kindDef(i.kind)?.flat && !i.parent)
    .flatMap((i) => fp.get(i.id)!);
  const widest = walkway(doc, blockers);
  const doorPt = (o: (typeof doc.openings)[number]) => {
    const f = wallFrame(doc, o.wall), t = o.offset + o.width / 2;
    const inset = Math.max(0.3, o.width / 2); // measure where you actually walk, not at the frame
    return { x: f.start.x + f.u.x * t + f.n.x * inset, z: f.start.z + f.u.z * t + f.n.z * inset };
  };
  const doors = doc.openings;
  if (doors.length) {
    const from = doors[0];
    const targets: { name: string; p: V2 }[] = doors.slice(1).map((o) => ({ name: o.label || 'door', p: doorPt(o) }));
    for (const c of doc.items.filter((i) => i.kind === 'chair' && !i.hidden)) {
      const p = worldPose(doc, c), back = rotV({ x: 0, z: -(c.d / 2 + 0.3) }, p.rot); // the spot behind the chair you step into
      targets.push({ name: c.name, p: { x: p.x + back.x, z: p.z + back.z } });
    }
    for (const t of targets) {
      const wdt = widest(doorPt(from), t.p);
      const label = `Walkway from ${from.label || 'the door'} to ${t.name}`;
      if (wdt < 0.6) out.push({ level: 'error', title: `${label} is only ${cm(wdt)} wide`, detail: 'Aim for at least 75 cm; 60 cm is the bare minimum to walk through.' });
      else if (wdt < 0.75) out.push({ level: 'warn', title: `${label} is ${cm(wdt)} wide`, detail: '75–90 cm is comfortable.' });
      else out.push({ level: 'ok', title: `${label}: ${cm(Math.min(wdt, 1.5))}${wdt >= 1.5 ? '+' : ''} wide` });
    }
  }

  // 5. TV viewing distance
  for (const tv of doc.items.filter((i) => i.kind === 'tv' && !i.hidden)) {
    const p = worldPose(doc, tv);
    const diagIn = Math.hypot(tv.w, tv.h) / 0.0254;
    const seats = doc.items.filter((i) => (i.kind === 'lounge' || i.kind === 'sofa') && !i.hidden);
    if (!seats.length) continue;
    const d = Math.min(...seats.map((s) => { const q = worldPose(doc, s); return Math.hypot(q.x - p.x, q.z - p.z); }));
    const lo = diagIn * 0.0254 * 1.0, hi = diagIn * 0.0254 * 1.6;
    const lvl = d < lo * 0.85 ? 'warn' : 'ok';
    out.push({ level: lvl, title: `${Math.round(diagIn)}" TV seen from ${cm(d)}`, detail: `For 4K, about ${cm(lo)}–${cm(hi)} feels right.`, ids: [tv.id] });
  }

  // 6. monitor height
  for (const m of doc.items.filter((i) => i.kind === 'monitor' && !i.hidden && i.w >= i.h)) {
    const p = worldPose(doc, m), topY = p.y + (m.props?.lift ?? 0.12) + m.h;
    if (topY > 1.45) out.push({ level: 'warn', title: `Top of ${m.name} is at ${cm(topY)}`, detail: 'Seated eye height is about 115–125 cm; keep the top of the main screen near it.', ids: [m.id] });
  }

  const order = { error: 0, warn: 1, info: 2, ok: 3 } as const;
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
