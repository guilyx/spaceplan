import { useRef, useSyncExternalStore } from 'react';
import { gamingRoom } from './templates';
import type { Item, RoomDoc, ViewMode } from './types';
import type { ScanPose } from '../three/scan';

export interface Settings { apiKey: string; model: string }
export interface ChatMsg { role: 'user' | 'assistant'; text: string; error?: boolean }

export interface State {
  doc: RoomDoc;
  selected: string | null;
  view: ViewMode;
  showOpen: boolean;
  labels: boolean;
  night: boolean;
  panel: string;
  settings: Settings;
  chat: ChatMsg[];
  busy: boolean;
  past: string[];
  future: string[];
  scan: ScanPose & { hideShell: boolean; name: string; loaded: boolean; status: string };
  gizmo: 'translate' | 'rotate';
  samples: number;
}

const LS_DOC = 'spaceplan.doc';
const LS_PROJECTS = 'spaceplan.projects';
const LS_SETTINGS = 'spaceplan.settings';

const read = <T,>(k: string, f: T): T => {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : f; } catch { return f; }
};
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage may be off */ } };

let state: State = {
  doc: read<RoomDoc | null>(LS_DOC, null) ?? gamingRoom(),
  selected: null,
  view: '3d',
  showOpen: false,
  labels: typeof window === 'undefined' || window.innerWidth > 900,
  night: false,
  panel: 'inspect',
  settings: read<Settings>(LS_SETTINGS, { apiKey: '', model: 'claude-sonnet-5-5' }),
  chat: [],
  busy: false,
  past: [],
  future: [],
  scan: { x: 0, y: 0, z: 0, rotY: 0, scale: 1, flip: true, hideShell: false, name: '', loaded: false, status: '' },
  gizmo: 'translate',
  samples: 0,
};

const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
let saveT: ReturnType<typeof setTimeout> | undefined;

export const store = {
  get: () => state,
  subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f); },
  set(patch: Partial<State>) { state = { ...state, ...patch }; emit(); },

  /** Change the room. commit = push an undo step (false while dragging). */
  setDoc(fn: (d: RoomDoc) => RoomDoc, commit = true) {
    const before = JSON.stringify(state.doc);
    const doc = { ...fn(structuredClone(state.doc)), updated: Date.now() };
    state = { ...state, doc, past: commit ? [...state.past.slice(-99), before] : state.past, future: commit ? [] : state.future };
    emit();
    clearTimeout(saveT);
    saveT = setTimeout(() => { write(LS_DOC, state.doc); saveProject(state.doc); }, 400);
  },
  /** Push an undo step for a change already applied without commit (end of a drag). */
  commitFrom(before: string) {
    state = { ...state, past: [...state.past.slice(-99), before], future: [] };
    emit();
  },
  undo() {
    const prev = state.past.at(-1); if (!prev) return;
    state = { ...state, doc: JSON.parse(prev), past: state.past.slice(0, -1), future: [JSON.stringify(state.doc), ...state.future] };
    emit(); write(LS_DOC, state.doc);
  },
  redo() {
    const next = state.future[0]; if (!next) return;
    state = { ...state, doc: JSON.parse(next), future: state.future.slice(1), past: [...state.past, JSON.stringify(state.doc)] };
    emit(); write(LS_DOC, state.doc);
  },
  updateItem(id: string, patch: Partial<Item>, commit = true) {
    this.setDoc((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }), commit);
  },
  removeItem(id: string) {
    this.setDoc((d) => ({ ...d, items: d.items.filter((i) => i.id !== id && i.parent !== id) }));
    if (state.selected === id) this.set({ selected: null });
  },
  loadDoc(doc: RoomDoc) {
    state = { ...state, doc, selected: null, past: [], future: [] };
    emit(); write(LS_DOC, doc); saveProject(doc);
  },
  setSettings(s: Partial<Settings>) {
    state = { ...state, settings: { ...state.settings, ...s } }; write(LS_SETTINGS, state.settings); emit();
  },
};

function shallowEq(a: any, b: any) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.is(a[k], b[k]));
}

/** Subscribe to a slice of state; object/array slices are compared shallowly. */
export function useStore<T>(sel: (s: State) => T): T {
  const ref = useRef<{ v: T } | null>(null);
  const get = () => {
    const v = sel(state);
    if (ref.current && shallowEq(ref.current.v, v)) return ref.current.v;
    ref.current = { v };
    return v;
  };
  return useSyncExternalStore(store.subscribe, get, get);
}

// ---- saved projects (this browser only) ----
export interface ProjectMeta { id: string; name: string; updated: number }
export function listProjects(): (ProjectMeta & { doc: RoomDoc })[] {
  return read<(ProjectMeta & { doc: RoomDoc })[]>(LS_PROJECTS, []).sort((a, b) => b.updated - a.updated);
}
export function saveProject(doc: RoomDoc) {
  const all = read<(ProjectMeta & { doc: RoomDoc })[]>(LS_PROJECTS, []).filter((p) => p.id !== doc.id);
  write(LS_PROJECTS, [{ id: doc.id, name: doc.name, updated: doc.updated, doc }, ...all].slice(0, 30));
}
export function deleteProject(id: string) {
  write(LS_PROJECTS, read<(ProjectMeta & { doc: RoomDoc })[]>(LS_PROJECTS, []).filter((p) => p.id !== id));
}
