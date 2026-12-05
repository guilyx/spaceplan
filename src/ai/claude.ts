import { CATALOG, kindDef } from '../model/catalog';
import { runChecks } from '../model/checks';
import { PRODUCTS } from '../model/products';
import { store } from '../model/store';
import { uid } from '../model/templates';
import type { Item, Opening, RoomDoc } from '../model/types';

// Talks to the Claude Messages API straight from the browser with the user's own key.
// The key never leaves the browser except in requests to api.anthropic.com.

const API = 'https://api.anthropic.com/v1/messages';

const SYSTEM = () => `You are the layout assistant inside Spaceplan, a room planner. You change the room only by calling the apply_changes tool, then reply in one to three short plain sentences saying what you changed and anything the person should check.

Coordinates (metres): the floor is x ∈ [0, room.w], z ∈ [0, room.l], y up. Walls: N at z=0, S at z=room.l, W at x=0, E at x=room.w.
An item's frame: width w along local x, depth d along local z, height h; its back is at local z=-d/2 and its front faces local +z. rot is degrees about y: rot 0 faces +z (S), 90 faces +x (E), -90 faces -x (W), 180 faces -z (N). So an item standing against the E wall facing into the room has rot -90 and x = room.w - d/2.
y is the height of the item's base. A child (parent set) uses its parent's frame for x, z, y and rot: things on a desk are children of the desk with y = desk h, x along the desk, z from back (-d/2) to front (+d/2).
Openings sit in walls: offset is measured from the wall's start corner (N/S walls from x=0, E/W walls from z=0).

Kinds you can add (default w×d×h):
${CATALOG.map((k) => `- ${k.kind}: ${k.label}, ${k.w}×${k.d}×${k.h}${k.mounted ? ', mounted' : ''}${k.fixed ? ', built-in' : ''}. ${k.about}`).join('\n')}

Products you can attach to an item with products: [{id, qty}] (prices AED, UAE):
${PRODUCTS.map((p) => `- ${p.id}: ${p.title}, ${p.retailer}, ${p.price}`).join('\n')}

Good practice: keep 75–90 cm walkways (60 cm minimum); keep door swings, closet door squares and drawer pull-out zones empty; leave about 90 cm behind a desk front for the chair; seat a viewer about 1.0–1.6 × the TV diagonal away; keep the top of the main monitor near seated eye height (about 120 cm); nothing may cross a wall. Don't move or delete built-ins (fixed items) unless asked. After your changes the tool returns the room's checks: fix any errors you caused before you finish.`;

const TOOLS = [{
  name: 'apply_changes',
  description: 'Apply changes to the room. Operations run in order.',
  input_schema: {
    type: 'object',
    properties: {
      ops: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            op: { type: 'string', enum: ['add', 'update', 'remove', 'room', 'opening', 'remove_opening'] },
            id: { type: 'string', description: 'item or opening id (update, remove, opening, remove_opening)' },
            item: { type: 'object', description: 'add: {kind, name, x, z, y?, rot?, w?, d?, h?, parent?, color?, props?, products?}' },
            patch: { type: 'object', description: 'update: fields to change on the item; room: fields of room; opening: fields of the opening (a new id adds one)' },
          },
          required: ['op'],
        },
      },
    },
    required: ['ops'],
  },
}];

const r3 = (n: number) => Math.round(n * 1000) / 1000;
function compact(doc: RoomDoc) {
  return {
    room: doc.room,
    openings: doc.openings,
    items: doc.items.map((i) => ({ ...i, x: r3(i.x), z: r3(i.z), y: r3(i.y), rot: r3(i.rot) })),
  };
}

function applyOps(ops: any[]) {
  const errors: string[] = [];
  let applied = 0;
  store.setDoc((d) => {
    for (const o of ops || []) {
      try {
        if (o.op === 'add') {
          const k = kindDef(o.item?.kind);
          if (!k) { errors.push(`unknown kind ${o.item?.kind}`); continue; }
          const it: Item = { id: o.item.id || uid(), name: k.label, y: k.y ?? 0, rot: 0, w: k.w, d: k.d, h: k.h, color: k.color, props: k.props ? structuredClone(k.props) : undefined, fixed: k.fixed, ...o.item, kind: k.kind };
          if (it.parent && !d.items.some((x) => x.id === it.parent)) { errors.push(`parent ${it.parent} not found`); delete it.parent; }
          d.items.push(it); applied++;
        } else if (o.op === 'update') {
          const i = d.items.findIndex((x) => x.id === o.id);
          if (i < 0) { errors.push(`no item ${o.id}`); continue; }
          const { id: _ignore, ...patch } = o.patch || {};
          d.items[i] = { ...d.items[i], ...patch, props: patch.props ? { ...d.items[i].props, ...patch.props } : d.items[i].props }; applied++;
        } else if (o.op === 'remove') {
          d.items = d.items.filter((x) => x.id !== o.id && x.parent !== o.id); applied++;
        } else if (o.op === 'room') {
          d.room = { ...d.room, ...o.patch }; applied++;
        } else if (o.op === 'opening') {
          const i = d.openings.findIndex((x) => x.id === o.id);
          if (i < 0) d.openings.push({ id: o.id || uid('o'), wall: 'S', offset: 0.3, width: 0.9, height: 2.1, swing: 'in', hinge: 'start', ...o.patch } as Opening);
          else d.openings[i] = { ...d.openings[i], ...o.patch };
          applied++;
        } else if (o.op === 'remove_opening') {
          d.openings = d.openings.filter((x) => x.id !== o.id); applied++;
        } else errors.push(`unknown op ${o.op}`);
      } catch (e) { errors.push(String(e)); }
    }
    return d;
  });
  return { applied, errors };
}

export async function askClaude(prompt: string) {
  const { settings, chat } = store.get();
  if (!settings.apiKey) return; // the panel already asks for a key
  store.set({ chat: [...chat, { role: 'user', text: prompt }], busy: true });

  const history = chat.slice(-6).map((m) => ({ role: m.role, content: m.text }));
  const doc = store.get().doc;
  const checks = runChecks(doc).filter((c) => c.level !== 'ok').map((c) => `${c.level}: ${c.title}${c.detail ? ' ' + c.detail : ''}`);
  const messages: any[] = [...history, { role: 'user', content: `Current room:\n${JSON.stringify(compact(doc))}\n\nCurrent checks:\n${checks.join('\n') || 'all clear'}\n\nRequest: ${prompt}` }];

  try {
    for (let round = 0; round < 5; round++) {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': settings.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: settings.model, max_tokens: 4096, system: SYSTEM(), tools: TOOLS, messages }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      messages.push({ role: 'assistant', content: data.content });
      const uses = (data.content || []).filter((b: any) => b.type === 'tool_use');
      const text = (data.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim();
      if (!uses.length || data.stop_reason !== 'tool_use') {
        store.set({ chat: [...store.get().chat, { role: 'assistant', text: text || 'Done.' }], busy: false });
        return;
      }
      const results = uses.map((u: any) => {
        const r = applyOps(u.input?.ops);
        const after = runChecks(store.get().doc).filter((c) => c.level !== 'ok').map((c) => `${c.level}: ${c.title}${c.detail ? ' ' + c.detail : ''}`);
        return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify({ ...r, checks: after.length ? after : ['all clear'], items: compact(store.get().doc).items.map((i) => ({ id: i.id, name: i.name, kind: i.kind })) }) };
      });
      messages.push({ role: 'user', content: results });
    }
    store.set({ chat: [...store.get().chat, { role: 'assistant', text: 'I made the changes but stopped after five rounds; check the result.' }], busy: false });
  } catch (e: any) {
    store.set({ chat: [...store.get().chat, { role: 'assistant', text: `Claude request failed: ${e.message}`, error: true }], busy: false });
  }
}
