// Everything you can place. Each kind has a 3D builder (src/three/builders.ts)
// and default sizes. The AI gets this list too, so keep descriptions short and factual.

export type Category = 'Structure' | 'Furniture' | 'Screens & tech' | 'Desk' | 'Wall' | 'Decor';

export interface KindDef {
  kind: string;
  label: string;
  category: Category;
  w: number;
  d: number;
  h: number;
  y?: number;
  color?: string;
  props?: Record<string, any>;
  /** sits on a wall or on another item, so it has no footprint on the floor */
  mounted?: boolean;
  /** lies flat on the floor (rugs): never blocks anything */
  flat?: boolean;
  /** leaves knee space underneath (desks, tables) */
  open?: boolean;
  fixed?: boolean;
  about: string;
}

export const CATALOG: KindDef[] = [
  // Structure
  { kind: 'wardrobe', label: 'Built-in closet', category: 'Structure', w: 3, d: 0.6, h: 3, color: '#ddd6cb', fixed: true,
    props: { leaves: 'LRLR', bottomGap: 0.05, topGap: 0.2 },
    about: 'Floor-to-ceiling closet with hinged doors. props.leaves: one letter per door leaf, L = hinged on its left, R = hinged on its right (seen from the room). Each leaf needs a clear square in front of it.' },
  { kind: 'cabinet', label: 'Built-in cabinet', category: 'Structure', w: 1, d: 0.4, h: 0.7, color: '#ddd6cb', fixed: true,
    props: { rows: 2, cols: 2, pull: 0.4 },
    about: 'Built-in cabinet with tip-out drawers. props.rows × props.cols drawer fronts; props.pull = clear depth needed in front.' },
  { kind: 'bumpout', label: 'Wall bump-out', category: 'Structure', w: 1, d: 0.55, h: 3, color: '#f4f1ea', fixed: true,
    props: { nicheW: 0.5, nicheH: 2.0 },
    about: 'A box where the wall steps into the room, with an open niche in its front face.' },

  // Furniture
  { kind: 'desk', label: 'Desk', category: 'Furniture', w: 1.6, d: 0.7, h: 0.75, color: '#23262b', open: true,
    props: { ret: null },
    about: 'Desk, h = top height. props.ret = {len, depth, side:"left"|"right"} adds a return (L-shape) running forward from that end; len is measured from the back edge.' },
  { kind: 'chair', label: 'Gaming chair', category: 'Furniture', w: 0.62, d: 0.62, h: 1.3, color: '#1e2024',
    about: 'Office/gaming chair. Leave about 90 cm behind the desk front for it.' },
  { kind: 'lounge', label: 'Lounge chair', category: 'Furniture', w: 0.74, d: 0.82, h: 0.75, color: '#5a6070',
    about: 'Low upholstered easy chair or bean bag.' },
  { kind: 'tvbench', label: 'TV bench', category: 'Furniture', w: 1.5, d: 0.36, h: 0.54, color: '#1c1d20',
    about: 'Low media unit with a wood top and mesh compartments.' },
  { kind: 'rack', label: 'Shelf unit on castors', category: 'Furniture', w: 0.56, d: 0.4, h: 0.62, color: '#f2f2f2',
    props: { devices: [] },
    about: 'Small open shelf unit. props.devices = [{type:"dgx"|"agx"|"nas", n, shelf}] to show hardware on its shelves.' },
  { kind: 'wallshelves', label: 'Wall shelves', category: 'Furniture', w: 0.96, d: 0.25, h: 1.1, y: 1.1, mounted: true, color: '#b08a5e',
    props: { count: 4, decor: true },
    about: 'A stack of wall shelves; y = lowest shelf height, h = span to the top shelf.' },
  { kind: 'rug', label: 'Rug', category: 'Furniture', w: 1.6, d: 2.3, h: 0.012, color: '#5f636b', flat: true,
    about: 'Rug.' },

  // Screens & tech
  { kind: 'monitor', label: 'Monitor', category: 'Screens & tech', w: 0.71, d: 0.05, h: 0.4, mounted: true, color: '#18191c',
    props: { lift: 0.12, curve: 0, lightbar: false, arm: true },
    about: 'Screen on a desk. y = desk height. w × h is the panel; for portrait make h > w. props.curve = curve radius in metres (1 for 1000R, 0 = flat). props.lift = gap from desk to the bottom of the panel.' },
  { kind: 'tv', label: 'TV', category: 'Screens & tech', w: 1.23, d: 0.05, h: 0.71, y: 0.9, mounted: true, color: '#111214',
    about: 'Wall-mounted TV; y = bottom edge height.' },
  { kind: 'pc', label: 'Desktop PC on cart', category: 'Screens & tech', w: 0.27, d: 0.5, h: 0.6, color: '#18191c',
    about: 'Tower PC on a low cart, usually under the desk.' },
  { kind: 'jetson', label: 'Jetson tower', category: 'Screens & tech', w: 0.17, d: 0.17, h: 0.55, mounted: true, color: '#c8553d',
    props: { boards: 9 },
    about: '3D-printed stack of Jetson boards.' },
  { kind: 'box', label: 'Box / device', category: 'Screens & tech', w: 0.3, d: 0.3, h: 0.3, color: '#7a7f88',
    about: 'Generic box for anything not in the catalog.' },

  // Desk
  { kind: 'keyboard', label: 'Keyboard + mouse', category: 'Desk', w: 0.44, d: 0.15, h: 0.03, mounted: true, color: '#18191c', about: 'Keyboard and mouse on a desk mat.' },
  { kind: 'micarm', label: 'Mic on boom arm', category: 'Desk', w: 0.1, d: 0.6, h: 0.55, mounted: true, color: '#2a2c30', about: 'Mic arm clamped at the back edge, reaching forward.' },
  { kind: 'headsetstand', label: 'Headset stand', category: 'Desk', w: 0.16, d: 0.16, h: 0.3, mounted: true, color: '#b89a6e', about: 'Headset stand with a headset on it.' },
  { kind: 'mugholder', label: 'Mug holder (clamp)', category: 'Desk', w: 0.14, d: 0.12, h: 0.12, mounted: true, color: '#18191c', about: 'Clamps to a desk edge and holds a mug outside the desk.' },
  { kind: 'organizer', label: 'Desk organizer', category: 'Desk', w: 0.3, d: 0.2, h: 0.25, mounted: true, color: '#b08a5e', about: 'Accessories stand for phone, controller, pens.' },
  { kind: 'streamdeck', label: 'Stream deck', category: 'Desk', w: 0.12, d: 0.09, h: 0.06, mounted: true, color: '#18191c', about: 'Macro key pad.' },
  { kind: 'soundbar', label: 'Desk soundbar', category: 'Desk', w: 0.55, d: 0.07, h: 0.07, mounted: true, color: '#18191c', about: 'Small soundbar under the screen.' },
  { kind: 'footrest', label: 'Footrest', category: 'Desk', w: 0.45, d: 0.33, h: 0.12, color: '#2a2c30', about: 'Under-desk footrest.' },

  // Wall
  { kind: 'pegboard', label: 'Pegboard', category: 'Wall', w: 2.2, d: 0.02, h: 1.1, y: 0.8, mounted: true, color: '#1c1e22',
    props: { accessories: [], led: true },
    about: 'Wall pegboard; y = bottom edge. props.accessories = [{type:"keyboard"|"shelf"|"headset"|"controller"|"hooks", x, y}] with x from the centre and y from the bottom edge.' },

  // Decor
  { kind: 'plant', label: 'Plant', category: 'Decor', w: 0.3, d: 0.3, h: 0.5, color: '#3f7a4a', about: 'Potted plant.' },
];

export const kindDef = (kind: string) => CATALOG.find((k) => k.kind === kind);
