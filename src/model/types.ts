// Room document: everything Spaceplan saves, exports and sends to the AI.
//
// Coordinates are metres. The room's floor is the rectangle x ∈ [0, w], z ∈ [0, l],
// y is up. Walls: N at z = 0, S at z = l, W at x = 0, E at x = w.
//
// An item's own frame: width along local x, depth along local z, height up.
// Its back is at local z = -d/2 and its front faces local +z.
// rot (degrees) turns the item about y; rot 0 faces +z (south), 90 faces +x (east),
// -90 faces -x (west), 180 faces -z (north).
// A child item (parent set) uses its parent's frame for x, z, y and rot.

export type WallId = 'N' | 'S' | 'E' | 'W';

export interface Opening {
  id: string;
  label?: string;
  wall: WallId;
  /** distance from the wall's start corner (N/S walls: from x = 0, E/W walls: from z = 0) */
  offset: number;
  width: number;
  height: number;
  /** in = opens into this room, out = opens away from it, none = open passage */
  swing: 'in' | 'out' | 'none';
  /** which jamb holds the hinges: start = the end nearer the wall's start corner */
  hinge: 'start' | 'end';
  /** how far the leaf opens, degrees (default 90) */
  openAngle?: number;
}

export interface ItemProduct {
  id: string;
  qty: number;
}

export interface Item {
  id: string;
  kind: string;
  name: string;
  x: number;
  z: number;
  /** elevation of the item's base above the floor (or above its parent's origin) */
  y: number;
  rot: number;
  w: number;
  d: number;
  h: number;
  color?: string;
  parent?: string;
  props?: Record<string, any>;
  products?: ItemProduct[];
  /** you already own it: shown in the list, left out of the total */
  owned?: boolean;
  /** part of the building (closet, built-in cabinet): never in the shopping list */
  fixed?: boolean;
  hidden?: boolean;
  locked?: boolean;
}

export type FloorFinish = 'oak' | 'dark-oak' | 'concrete' | 'tile';

export interface RoomDoc {
  version: 1;
  id: string;
  name: string;
  room: { w: number; l: number; h: number; wallColor: string; floor: FloorFinish };
  openings: Opening[];
  items: Item[];
  updated: number;
}

export type ViewMode = 'plan' | '3d' | 'photo' | 'scan';
