import type { Item, RoomDoc } from './types';

let n = 0;
export const uid = (p = 'i') => `${p}${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const it = (o: Partial<Item> & Pick<Item, 'kind' | 'name' | 'x' | 'z'>): Item => ({
  id: uid(), y: 0, rot: 0, w: 1, d: 1, h: 1, ...o,
});

/** The gaming room worked out in chat: 3.7 × 4.55 × 3 m. */
export function gamingRoom(): RoomDoc {
  const W = 3.7, L = 4.55;
  const desk = it({ kind: 'desk', name: 'L-shaped desk (yours, 220 × 65)', x: W - 0.325, z: 2.45, rot: -90, w: 2.2, d: 0.65, h: 0.75, color: '#23262b',
    owned: true, props: { ret: { len: 1.6, depth: 0.6, side: 'left' } },
    products: [{ id: 'ikea-lagkapten-200', qty: 1 }, { id: 'ikea-lagkapten-120', qty: 1 }, { id: 'ikea-adils-black', qty: 7 }] });
  const peg = it({ kind: 'pegboard', name: 'Pegboard behind the screens', x: W - 0.02, z: 2.45, rot: -90, y: 0.79, w: 2.2, d: 0.02, h: 1.11, color: '#1c1e22',
    products: [{ id: 'ikea-skadis-76', qty: 6 }, { id: 'ikea-skadis-shelf', qty: 2 }, { id: 'ikea-skaftsarv', qty: 1 }],
    props: { led: true, accessories: [
      { type: 'keyboard', x: -0.37, y: 0.93, color: '#2b5fa8' },
      { type: 'keyboard', x: 0.15, y: 0.93, color: '#f2f2f2' },
      { type: 'shelf', x: -0.78, y: 0.76, items: 'figures' },
      { type: 'shelf', x: 0.78, y: 0.93, items: 'plants' },
      { type: 'headset', x: 0.92, y: 0.45 },
      { type: 'controller', x: 0.92, y: 0.19 },
      { type: 'controller', x: 0.92, y: 0.31 },
      { type: 'hooks', x: -1.0, y: 0.2 },
    ] } });
  const c = (o: Partial<Item> & Pick<Item, 'kind' | 'name' | 'x' | 'z'>) => it({ parent: desk.id, y: 0.75, ...o });
  return {
    version: 1,
    id: uid('r'),
    name: 'Gaming room',
    room: { w: W, l: L, h: 3, wallColor: '#f2efe8', floor: 'oak' },
    openings: [
      { id: 'door-entry', label: 'Hallway door', wall: 'W', offset: 2.9, width: 0.9, height: 2.1, swing: 'in', hinge: 'end', openAngle: 90 },
      { id: 'door-bath', label: 'Bathroom door', wall: 'S', offset: 2.0, width: 0.8, height: 2.1, swing: 'out', hinge: 'start' },
    ],
    items: [
      it({ kind: 'wardrobe', name: 'Closet', x: W / 2, z: 0.3, w: W - 0.08, d: 0.6, h: 3, color: '#ddd6cb', fixed: true,
        props: { leaves: 'LRLRR', bottomGap: 0.05, topGap: 0.2 } }),
      it({ kind: 'bumpout', name: 'Bump-out with niche', x: 0.5, z: L - 0.275, rot: 180, w: 1, d: 0.55, h: 3, color: '#f2efe8', fixed: true,
        props: { nicheW: 0.5, nicheH: 2.0 } }),
      it({ kind: 'cabinet', name: 'Tall shoe cabinet (3 drawers)', x: W - 0.2, z: L - 0.5, rot: -90, w: 1, d: 0.4, h: 1.6, color: '#ddd6cb', fixed: true,
        props: { rows: 3, cols: 1, pull: 0.4 } }),
      it({ kind: 'cabinet', name: 'Low shoe cabinet (4 drawers)', x: 1.5, z: L - 0.2, rot: 180, w: 1, d: 0.4, h: 0.7, color: '#ddd6cb', fixed: true,
        props: { rows: 2, cols: 2, pull: 0.4 } }),
      desk,
      c({ kind: 'monitor', name: '34" curved ultrawide', x: 0.05, z: -0.025, w: 0.81, d: 0.05, h: 0.37,
        props: { curve: 1, lift: 0.3, lightbar: true, arm: true },
        products: [{ id: 'amz-odyssey-g5-34', qty: 1 }, { id: 'amz-triple-arm-32', qty: 1 }, { id: 'amz-xiaomi-lightbar', qty: 1 }] }),
      c({ kind: 'monitor', name: 'Your 32" (landscape)', x: -0.74, z: 0.095, rot: 50, w: 0.71, d: 0.05, h: 0.4, owned: true, props: { lift: 0.27, arm: true } }),
      c({ kind: 'monitor', name: 'Your 28" (portrait)', x: 0.68, z: 0.035, rot: -40, w: 0.35, d: 0.05, h: 0.62, owned: true, props: { lift: 0.19, arm: true } }),
      c({ kind: 'keyboard', name: 'Keyboard, mouse, desk mat', x: -0.03, z: 0.16, w: 0.44, d: 0.15, h: 0.03, owned: true }),
      c({ kind: 'soundbar', name: 'Desk soundbar', x: 0.05, z: -0.17, w: 0.55, d: 0.07, h: 0.07 }),
      c({ kind: 'micarm', name: 'Mic on boom arm', x: -0.6, z: -0.025, w: 0.1, d: 0.6, h: 0.55, products: [{ id: 'ikea-lanespelare-mic', qty: 1 }] }),
      c({ kind: 'streamdeck', name: 'Stream deck', x: 0.48, z: 0.14, w: 0.12, d: 0.09, h: 0.06, products: [{ id: 'amz-streamdeck-mk2', qty: 1 }] }),
      c({ kind: 'headsetstand', name: 'Headset stand', x: 0.92, z: 0.1, w: 0.16, d: 0.16, h: 0.3, products: [{ id: 'ikea-lanespelare-headset', qty: 1 }] }),
      c({ kind: 'organizer', name: 'Desk organizer', x: -0.83, z: 0.62, w: 0.3, d: 0.2, h: 0.25, products: [{ id: 'ikea-lanespelare-stand', qty: 1 }] }),
      c({ kind: 'jetson', name: 'Jetson tower (9 boards)', x: -0.85, z: 1.05, w: 0.17, d: 0.17, h: 0.55, owned: true, props: { boards: 9 } }),
      c({ kind: 'mugholder', name: 'Mug holder on the desk end', x: -0.75, z: 1.335, w: 0.14, d: 0.12, h: 0.12, products: [{ id: 'ikea-lanespelare-mug', qty: 1 }] }),
      c({ kind: 'pc', name: 'Desktop PC on cart', x: 0.88, z: 0, y: 0, w: 0.27, d: 0.5, h: 0.6, products: [{ id: 'ikea-lanespelare-cart', qty: 1 }] }),
      c({ kind: 'rack', name: 'Compute rack: 2 DGX + 3 AGX', x: -0.8, z: 0.86, y: 0, w: 0.56, d: 0.4, h: 0.62, color: '#f2f2f2',
        props: { devices: [{ type: 'dgx', n: 2, shelf: 0 }, { type: 'agx', n: 3, shelf: 1 }] }, products: [{ id: 'ikea-brannboll-shelf', qty: 1 }] }),
      c({ kind: 'footrest', name: 'Footrest', x: 0.05, z: 0.1, y: 0, w: 0.45, d: 0.33, h: 0.12, products: [{ id: 'amz-footrest', qty: 1 }] }),
      peg,
      it({ kind: 'chair', name: 'Gaming chair', x: 2.72, z: 2.5, rot: 90, w: 0.62, d: 0.62, h: 1.3, color: '#1e2024', products: [{ id: 'ikea-matchspel', qty: 1 }] }),
      it({ kind: 'rug', name: 'Rug', x: 2.75, z: 2.6, w: 1.6, d: 2.3, h: 0.012, color: '#55585f', products: [{ id: 'ikea-arende-rug', qty: 1 }] }),
      it({ kind: 'tvbench', name: 'TV bench', x: 0.18, z: 2.1, rot: 90, w: 1.5, d: 0.36, h: 0.54, color: '#1c1d20', products: [{ id: 'ikea-fjallbo-150', qty: 1 }] }),
      it({ kind: 'tv', name: '55" TV (yours)', x: 0.03, z: 2.1, rot: 90, y: 0.85, w: 1.21, d: 0.05, h: 0.68, owned: true }),
      it({ kind: 'lounge', name: 'Easy chair facing the TV', x: 1.4, z: 2.1, rot: -90, w: 0.74, d: 0.82, h: 0.75, color: '#5a6070', products: [{ id: 'ikea-brannboll-easy', qty: 1 }] }),
      it({ kind: 'wallshelves', name: 'Gaming shelf', x: 1.5, z: L - 0.125, rot: 180, y: 1.15, w: 0.96, d: 0.25, h: 1.05, color: '#b08a5e', props: { count: 4, decor: true } }),
      it({ kind: 'plant', name: 'Plant', x: W - 0.2, z: L - 0.25, y: 1.6, w: 0.25, d: 0.25, h: 0.45 }),
    ],
    updated: Date.now(),
  };
}

export function emptyRoom(w = 4, l = 3.5): RoomDoc {
  return {
    version: 1,
    id: uid('r'),
    name: 'New room',
    room: { w, l, h: 2.8, wallColor: '#f2efe8', floor: 'oak' },
    openings: [{ id: uid('o'), label: 'Door', wall: 'S', offset: 0.3, width: 0.9, height: 2.1, swing: 'in', hinge: 'start', openAngle: 90 }],
    items: [],
    updated: Date.now(),
  };
}

export const TEMPLATES = [
  { id: 'gaming', label: 'Gaming room (3.7 × 4.55 m)', make: gamingRoom },
  { id: 'empty', label: 'Empty room (4 × 3.5 m)', make: () => emptyRoom() },
];
