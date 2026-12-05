import { useEffect, useMemo, useRef, useState } from 'react';
import { askClaude } from '../ai/claude';
import { CATALOG, kindDef } from '../model/catalog';
import { runChecks } from '../model/checks';
import { PRODUCTS } from '../model/products';
import { deleteProject, listProjects, store, useStore } from '../model/store';
import { TEMPLATES, uid } from '../model/templates';
import type { Item, Opening, RoomDoc, ViewMode } from '../model/types';
import { Viewport } from '../three/Viewport';
import { ShopPanel } from './ShopPanel';
import { I } from './icons';
import { SwapStrip } from './SwapStrip';
import { putBlob } from '../model/blobs';

let vp: Viewport | null = null;

function View() {
  const el = useRef<HTMLDivElement>(null);
  const view = useStore((s) => s.view);
  const samples = useStore((s) => s.samples);
  useEffect(() => {
    vp = new Viewport(el.current!);
    vp.photo.onSamples = (n) => { if (n !== store.get().samples && (n < 5 || n % 5 === 0)) store.set({ samples: n }); };
    return () => { vp?.dispose(); vp = null; };
  }, []);
  return (
    <div className="view">
      <div ref={el} style={{ position: 'absolute', inset: 0 }} />
      {view === 'photo' && <div className="hud">Photo-real · {samples} samples · hold still to sharpen</div>}
      {view === 'plan' && <div className="hud">Floor plan · drag an item to move it</div>}
      {view !== 'plan' && <SwapStrip />}
      <div className="vbar">
        {view !== 'plan' && <>
          <button className="ib" onClick={() => vp?.preset('overview')} title="Overview">{I.cube}<span className="hide-m">Overview</span></button>
          <button className="ib" onClick={() => vp?.preset('eye')} title="From the door, at eye level">{I.eye}<span className="hide-m">Eye level</span></button>
        </>}
        {view === 'photo' && <button className="ib" onClick={() => saveImage()}>{I.camera}<span>Save image</span></button>}
      </div>
    </div>
  );
}

function saveImage() {
  if (!vp) return;
  const a = document.createElement('a'); a.href = vp.snapshot(); a.download = `${store.get().doc.name || 'room'}.png`; a.click();
}

function download(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function TopBar({ onSettings }: { onSettings: () => void }) {
  const s = useStore((s) => ({ view: s.view, name: s.doc.name, past: s.past.length, future: s.future.length, open: s.showOpen, night: s.night, labels: s.labels, gizmo: s.gizmo }));
  const [menu, setMenu] = useState(false);
  const views: [ViewMode, string][] = [['plan', 'Plan'], ['3d', '3D'], ['photo', 'Photo-real'], ['scan', 'Scan']];
  const file = useRef<HTMLInputElement>(null);
  return (
    <header className="top">
      <div className="logo"><i /><span>spaceplan</span></div>
      <input className="pname" value={s.name} aria-label="Project name" onChange={(e) => store.setDoc((d) => ({ ...d, name: e.target.value }), false)} />
      <div className="seg" role="tablist">
        {views.map(([v, l]) => <button key={v} className={s.view === v ? 'on' : ''} onClick={() => store.set({ view: v })}>{l}</button>)}
      </div>
      <div className="spacer" />
      <div className="tb">
        <button className="ib hide-m" disabled={!s.past} onClick={() => store.undo()} title="Undo">{I.undo}</button>
        <button className="ib hide-m" disabled={!s.future} onClick={() => store.redo()} title="Redo">{I.redo}</button>
        <button className={`ib hide-m ${s.gizmo === 'rotate' ? 'on' : ''}`} title="Move / rotate the selected item"
          onClick={() => { const g = s.gizmo === 'rotate' ? 'translate' : 'rotate'; store.set({ gizmo: g }); vp?.setGizmoMode(g); }}>{s.gizmo === 'rotate' ? I.rotate : I.move}</button>
        <button className={`ib hide-m ${s.open ? 'on' : ''}`} onClick={() => store.set({ showOpen: !s.open })} title="Open the closet doors">{I.door}</button>
        <button className={`ib hide-m ${s.night ? 'on' : ''}`} onClick={() => store.set({ night: !s.night })} title="RGB / night lighting">{I.moon}</button>
        <button className={`ib hide-m ${s.labels ? 'on' : ''}`} onClick={() => store.set({ labels: !s.labels })} title="Labels">{I.tag}</button>
        <button className="ib" onClick={() => setMenu(!menu)} title="Menu">{I.menu}</button>
      </div>
      {menu && (
        <div className="menu" onMouseLeave={() => setMenu(false)}>
          <div className="t">This screen</div>
          <button onClick={() => { store.undo(); }}>Undo</button>
          <button onClick={() => { store.redo(); }}>Redo</button>
          <button onClick={() => { store.set({ showOpen: !s.open }); setMenu(false); }}>{s.open ? 'Close' : 'Open'} the closet doors</button>
          <button onClick={() => { store.set({ night: !s.night }); setMenu(false); }}>{s.night ? 'Day' : 'Night / RGB'} lighting</button>
          <button onClick={() => { const g = s.gizmo === 'rotate' ? 'translate' : 'rotate'; store.set({ gizmo: g }); vp?.setGizmoMode(g); setMenu(false); }}>Handles: {s.gizmo === 'rotate' ? 'rotate' : 'move'}</button>
          <hr />
          <div className="t">Start a new room</div>
          {TEMPLATES.map((t) => <button key={t.id} onClick={() => { store.loadDoc(t.make()); setMenu(false); }}>{t.label}</button>)}
          <div className="t">Saved in this browser</div>
          {listProjects().slice(0, 8).map((p) => (
            <div key={p.id} className="row" style={{ flexWrap: 'nowrap' }}>
              <button onClick={() => { store.loadDoc(p.doc); setMenu(false); }}>{p.name} <span style={{ color: 'var(--mute)', fontSize: 11 }}>{new Date(p.updated).toLocaleDateString()}</span></button>
              <button className="mini" style={{ width: 'auto' }} title="Delete" onClick={() => { deleteProject(p.id); setMenu(false); }}>{I.x}</button>
            </div>
          ))}
          <hr />
          <button onClick={() => { const d = store.get().doc; download(`${d.name || 'room'}.spaceplan.json`, JSON.stringify(d, null, 2)); setMenu(false); }}>Export room (.json)</button>
          <label>Import room (.json)<input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            try { const d = JSON.parse(await f.text()) as RoomDoc; if (!d.room || !Array.isArray(d.items)) throw new Error('not a Spaceplan room'); store.loadDoc({ ...d, id: d.id || uid('r') }); } catch (err: any) { window.setTimeout(() => store.set({ chat: [...store.get().chat, { role: 'assistant', text: `Import failed: ${err.message}`, error: true }] })); }
            setMenu(false);
          }} /></label>
          <button onClick={() => { saveImage(); setMenu(false); }}>Save screenshot (.png)</button>
          <hr />
          <button onClick={() => { onSettings(); setMenu(false); }}>Settings and API key</button>
        </div>
      )}
    </header>
  );
}

// ---------- left: add + layers ----------
function AddPanel() {
  const [q, setQ] = useState('');
  const cats = useMemo(() => {
    const m = new Map<string, typeof CATALOG>();
    for (const k of CATALOG) if (!q || `${k.label} ${k.kind} ${k.about}`.toLowerCase().includes(q.toLowerCase())) m.set(k.category, [...(m.get(k.category) || []), k]);
    return [...m];
  }, [q]);
  const add = (kind: string) => {
    const k = kindDef(kind)!, s = store.get(), sel = s.doc.items.find((i) => i.id === s.selected);
    const onDesk = sel?.kind === 'desk' && k.mounted && !['pegboard', 'tv', 'wallshelves'].includes(kind);
    const it: Item = {
      id: uid(), kind, name: k.label, w: k.w, d: k.d, h: k.h, color: k.color, fixed: k.fixed,
      props: k.props ? structuredClone(k.props) : undefined, rot: 0,
      ...(onDesk ? { parent: sel!.id, x: 0, z: 0, y: sel!.h } : { x: s.doc.room.w / 2, z: s.doc.room.l / 2, y: k.y ?? 0 }),
    };
    store.setDoc((d) => ({ ...d, items: [...d.items, it] }));
    store.set({ selected: it.id, panel: 'inspect' });
  };
  return (
    <div className="pane">
      <input className="search" placeholder="Search furniture and tech" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="sub">Tap to add to the middle of the room. Select a desk first to put screens and accessories on it.</p>
      {cats.map(([c, ks]) => (
        <div className="cat" key={c}>
          <h3>{c}</h3>
          <div className="grid2">{ks.map((k) => <button className="card" key={k.kind} onClick={() => add(k.kind)}><b>{k.label}</b><span>{Math.round(k.w * 100)}×{Math.round(k.d * 100)} cm</span></button>)}</div>
        </div>
      ))}
    </div>
  );
}

function LayersPanel() {
  const items = useStore((s) => s.doc.items);
  const sel = useStore((s) => s.selected);
  const roots = items.filter((i) => !i.parent);
  const row = (i: Item, child = false) => (
    <div key={i.id} className={`layer ${child ? 'child' : ''} ${sel === i.id ? 'on' : ''}`} onClick={() => store.set({ selected: i.id, panel: 'inspect' })}>
      <span className="nm" style={{ opacity: i.hidden ? 0.45 : 1 }}>{i.name}</span>
      <span className="k">{kindDef(i.kind)?.label}</span>
      <button className="mini" title={i.hidden ? 'Show' : 'Hide'} onClick={(e) => { e.stopPropagation(); store.updateItem(i.id, { hidden: !i.hidden }); }}>{i.hidden ? I.eyeOff : I.eye}</button>
      <button className="mini" title={i.locked ? 'Unlock' : 'Lock'} onClick={(e) => { e.stopPropagation(); store.updateItem(i.id, { locked: !i.locked }); }}>{i.locked ? I.lock : I.unlock}</button>
    </div>
  );
  return (
    <div className="pane">
      <h3>{items.length} items</h3>
      {roots.map((r) => [row(r), ...items.filter((c) => c.parent === r.id).map((c) => row(c, true))])}
    </div>
  );
}

// ---------- right: inspector ----------
function Num({ label, value, onChange, unit = 'cm', step = 1, scale = 100 }: { label: string; value: number; onChange: (v: number) => void; unit?: string; step?: number; scale?: number }) {
  const [v, setV] = useState(String(Math.round(value * scale * 10) / 10));
  useEffect(() => { setV(String(Math.round(value * scale * 10) / 10)); }, [value, scale]);
  const commit = () => { const n = parseFloat(v); if (!Number.isNaN(n) && Math.abs(n / scale - value) > 1e-6) onChange(n / scale); };
  return (
    <label className="f">{label} ({unit})
      <input inputMode="decimal" value={v} step={step} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
    </label>
  );
}

function PropsEditor({ it }: { it: Item }) {
  const p = it.props || {};
  const set = (patch: Record<string, any>) => store.updateItem(it.id, { props: { ...p, ...patch } });
  const [json, setJson] = useState(JSON.stringify(p, null, 1));
  const [err, setErr] = useState('');
  useEffect(() => { setJson(JSON.stringify(it.props || {}, null, 1)); }, [it.props]);
  return (
    <>
      {it.kind === 'wardrobe' && <div className="fields">
        <label className="f wide">Doors (L/R per leaf, seen from the room)<input value={p.leaves || ''} onChange={(e) => set({ leaves: e.target.value.toUpperCase().replace(/[^LR]/g, '') })} /></label>
        <Num label="Gap at floor" value={p.bottomGap ?? 0.05} onChange={(v) => set({ bottomGap: v })} />
        <Num label="Gap at ceiling" value={p.topGap ?? 0.2} onChange={(v) => set({ topGap: v })} />
      </div>}
      {it.kind === 'cabinet' && <div className="fields">
        <Num label="Rows" unit="#" scale={1} value={p.rows ?? 2} onChange={(v) => set({ rows: Math.max(1, Math.round(v)) })} />
        <Num label="Columns" unit="#" scale={1} value={p.cols ?? 2} onChange={(v) => set({ cols: Math.max(1, Math.round(v)) })} />
        <Num label="Pull-out" value={p.pull ?? 0.4} onChange={(v) => set({ pull: v })} />
      </div>}
      {it.kind === 'desk' && <div className="fields">
        <label className="f">Return<select value={p.ret ? p.ret.side : 'none'} onChange={(e) => set({ ret: e.target.value === 'none' ? null : { len: p.ret?.len ?? 1.4, depth: p.ret?.depth ?? 0.6, side: e.target.value } })}>
          <option value="none">None</option><option value="left">Left end</option><option value="right">Right end</option></select></label>
        {p.ret && <><Num label="Return length" value={p.ret.len} onChange={(v) => set({ ret: { ...p.ret, len: v } })} /><Num label="Return depth" value={p.ret.depth} onChange={(v) => set({ ret: { ...p.ret, depth: v } })} /></>}
      </div>}
      {it.kind === 'monitor' && <div className="fields">
        <Num label="Lift above desk" value={p.lift ?? 0.12} onChange={(v) => set({ lift: v })} />
        <Num label="Curve radius" unit="m" scale={1} value={p.curve ?? 0} onChange={(v) => set({ curve: Math.max(0, v) })} />
        <label className="f">Light bar<select value={p.lightbar ? 'y' : 'n'} onChange={(e) => set({ lightbar: e.target.value === 'y' })}><option value="n">No</option><option value="y">Yes</option></select></label>
      </div>}
      {it.kind === 'bumpout' && <div className="fields">
        <Num label="Niche width" value={p.nicheW ?? 0.5} onChange={(v) => set({ nicheW: v })} />
        <Num label="Niche height" value={p.nicheH ?? 2} onChange={(v) => set({ nicheH: v })} />
      </div>}
      {it.kind === 'wallshelves' && <div className="fields">
        <Num label="Shelves" unit="#" scale={1} value={p.count ?? 4} onChange={(v) => set({ count: Math.max(1, Math.round(v)) })} />
      </div>}
      <details>
        <summary style={{ cursor: 'pointer', color: 'var(--mute)', fontSize: 12.5, marginBottom: 8 }}>All settings (JSON)</summary>
        <textarea className="txt" style={{ minHeight: 120, fontFamily: 'ui-monospace, monospace', fontSize: 12 }} value={json} onChange={(e) => setJson(e.target.value)}
          onBlur={() => { try { store.updateItem(it.id, { props: JSON.parse(json || '{}') }); setErr(''); } catch (e: any) { setErr(e.message); } }} />
        {err && <div style={{ color: 'var(--err)', fontSize: 12 }}>{err}</div>}
      </details>
    </>
  );
}

function ModelField({ it }: { it: Item }) {
  const src: string = it.props?.model || '';
  const [url, setUrl] = useState(src.startsWith('idb:') ? '' : src);
  const setModel = (model?: string) => store.updateItem(it.id, { props: { ...(it.props || {}), model } });
  return (
    <div style={{ marginBottom: 8 }}>
      <p className="sub" style={{ margin: '0 0 6px' }}>Exact 3D model (optional): a .glb/.gltf of the real product, e.g. from the retailer's 3D view or the maker. It's scaled into this item's size.</p>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input className="txt" placeholder="https://…/model.glb" value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => url !== src && !src.startsWith('idb:') && setModel(url || undefined)} />
        <label className="ib" title="Upload a .glb from this device">{I.upload}<input type="file" accept=".glb,.gltf,model/gltf-binary" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return; const key = `${it.id}-${Date.now()}`; await putBlob(key, await f.arrayBuffer()); setUrl(''); setModel(`idb:${key}`);
        }} /></label>
        {src && <button className="ib" onClick={() => { setUrl(''); setModel(undefined); }}>Clear</button>}
      </div>
      {src.startsWith('idb:') && <p className="sub" style={{ margin: '6px 0 0' }}>Using an uploaded model (kept in this browser).</p>}
    </div>
  );
}

function Inspector() {
  const it = useStore((s) => s.doc.items.find((i) => i.id === s.selected));
  const items = useStore((s) => s.doc.items);
  if (!it) return <RoomPanel />;
  const k = kindDef(it.kind);
  const up = (p: Partial<Item>) => store.updateItem(it.id, p);
  const children = items.filter((c) => c.parent === it.id);
  return (
    <div className="pane">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ color: 'var(--mute)', fontSize: 12.5 }}>{k?.label}{it.parent ? ` on ${items.find((p) => p.id === it.parent)?.name}` : ''}</span>
        <button className="mini" onClick={() => store.set({ selected: null })} title="Close">{I.x}</button>
      </div>
      <input className="txt" style={{ fontWeight: 600, fontSize: 16, marginBottom: 12 }} value={it.name} onChange={(e) => store.updateItem(it.id, { name: e.target.value }, false)} />
      <h3>Position{it.parent ? ' (on its parent)' : ''}</h3>
      <div className="fields">
        <Num label="x" value={it.x} onChange={(v) => up({ x: v })} />
        <Num label="z" value={it.z} onChange={(v) => up({ z: v })} />
        <Num label="Height off floor" value={it.y} onChange={(v) => up({ y: v })} />
        <Num label="Turn" unit="°" scale={1} value={it.rot} onChange={(v) => up({ rot: v })} />
        <label className="f">Face<select value="" onChange={(e) => e.target.value && up({ rot: +e.target.value })}>
          <option value="">Pick…</option><option value="0">South (+z)</option><option value="180">North (−z)</option><option value="90">East (+x)</option><option value="-90">West (−x)</option></select></label>
      </div>
      <h3>Size</h3>
      <div className="fields">
        <Num label="Width" value={it.w} onChange={(v) => up({ w: v })} />
        <Num label="Depth" value={it.d} onChange={(v) => up({ d: v })} />
        <Num label="Height" value={it.h} onChange={(v) => up({ h: v })} />
        <label className="f">Colour<input type="color" value={it.color || '#888888'} onChange={(e) => store.updateItem(it.id, { color: e.target.value }, false)} onBlur={() => store.updateItem(it.id, {})} style={{ padding: 2, height: 36 }} /></label>
      </div>
      <div className="chk">
        <label><input type="checkbox" checked={!!it.owned} onChange={(e) => up({ owned: e.target.checked })} />I own it</label>
        <label><input type="checkbox" checked={!!it.fixed} onChange={(e) => up({ fixed: e.target.checked })} />Built-in</label>
        <label><input type="checkbox" checked={!!it.locked} onChange={(e) => up({ locked: e.target.checked })} />Locked</label>
      </div>
      <PropsEditor it={it} />
      <div className="sep" />
      <h3>Look</h3>
      <SwapStrip compact />
      <ModelField it={it} />
      <div className="sep" />
      <h3>Buy</h3>
      {(it.products || []).map((p, idx) => {
        const pr = PRODUCTS.find((x) => x.id === p.id);
        return (
          <div className="row" key={idx} style={{ marginBottom: 6, flexWrap: 'nowrap' }}>
            <a href={pr?.url} target="_blank" rel="noreferrer" style={{ flex: 1, fontSize: 12.5 }}>{pr?.title || p.id}</a>
            <input className="txt" style={{ width: 54 }} inputMode="numeric" value={p.qty} onChange={(e) => up({ products: it.products!.map((q, j) => j === idx ? { ...q, qty: Math.max(1, +e.target.value || 1) } : q) })} />
            <button className="mini" onClick={() => up({ products: it.products!.filter((_, j) => j !== idx) })}>{I.x}</button>
          </div>
        );
      })}
      <select className="txt" value="" onChange={(e) => e.target.value && up({ products: [...(it.products || []), { id: e.target.value, qty: 1 }] })}>
        <option value="">Link a product…</option>
        {PRODUCTS.map((p) => <option key={p.id} value={p.id}>{p.retailer}: {p.title} · AED {p.price}</option>)}
      </select>
      <div className="sep" />
      <div className="row">
        <button className="ib" onClick={() => { const c: Item = { ...structuredClone(it), id: uid(), name: `${it.name} copy`, x: it.x + 0.2, z: it.z + 0.2 }; store.setDoc((d) => ({ ...d, items: [...d.items, c] })); store.set({ selected: c.id }); }}>{I.copy}Duplicate</button>
        <button className="ib" onClick={() => store.removeItem(it.id)} style={{ color: 'var(--err)' }}>{I.trash}Delete{children.length ? ` (+${children.length})` : ''}</button>
      </div>
    </div>
  );
}

function RoomPanel() {
  const doc = useStore((s) => s.doc);
  const r = doc.room;
  const setRoom = (p: Partial<RoomDoc['room']>) => store.setDoc((d) => ({ ...d, room: { ...d.room, ...p } }));
  const setOp = (id: string, p: Partial<Opening>) => store.setDoc((d) => ({ ...d, openings: d.openings.map((o) => (o.id === id ? { ...o, ...p } : o)) }));
  return (
    <div className="pane">
      <h2>Room</h2>
      <p className="sub">Nothing selected. Tap an item in the view or in Layers to edit it.</p>
      <div className="fields">
        <Num label="Width (x)" value={r.w} onChange={(v) => setRoom({ w: v })} />
        <Num label="Length (z)" value={r.l} onChange={(v) => setRoom({ l: v })} />
        <Num label="Ceiling" value={r.h} onChange={(v) => setRoom({ h: v })} />
        <label className="f">Walls<input type="color" value={r.wallColor} onChange={(e) => setRoom({ wallColor: e.target.value })} style={{ padding: 2, height: 36 }} /></label>
        <label className="f">Floor<select value={r.floor} onChange={(e) => setRoom({ floor: e.target.value as any })}>
          <option value="oak">Oak</option><option value="dark-oak">Dark oak</option><option value="concrete">Concrete</option><option value="tile">Tile</option></select></label>
      </div>
      <div className="sep" />
      <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ margin: 0 }}>Doors</h3>
        <button className="ib" onClick={() => store.setDoc((d) => ({ ...d, openings: [...d.openings, { id: uid('o'), label: 'Door', wall: 'S', offset: 0.3, width: 0.8, height: 2.1, swing: 'in', hinge: 'start', openAngle: 90 }] }))}>{I.plus}Add door</button></div>
      {doc.openings.map((o) => (
        <div key={o.id} style={{ marginTop: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <input className="txt" style={{ width: '70%' }} value={o.label || ''} onChange={(e) => setOp(o.id, { label: e.target.value })} />
            <button className="mini" onClick={() => store.setDoc((d) => ({ ...d, openings: d.openings.filter((x) => x.id !== o.id) }))}>{I.trash}</button>
          </div>
          <div className="fields" style={{ marginTop: 8 }}>
            <label className="f">Wall<select value={o.wall} onChange={(e) => setOp(o.id, { wall: e.target.value as any })}><option value="N">N (z = 0)</option><option value="S">S</option><option value="W">W (x = 0)</option><option value="E">E</option></select></label>
            <Num label="From corner" value={o.offset} onChange={(v) => setOp(o.id, { offset: v })} />
            <Num label="Width" value={o.width} onChange={(v) => setOp(o.id, { width: v })} />
            <label className="f">Opens<select value={o.swing} onChange={(e) => setOp(o.id, { swing: e.target.value as any })}><option value="in">Into room</option><option value="out">Outwards</option><option value="none">No door</option></select></label>
            <label className="f">Hinges<select value={o.hinge} onChange={(e) => setOp(o.id, { hinge: e.target.value as any })}><option value="start">Start side</option><option value="end">End side</option></select></label>
            <Num label="Opens to" unit="°" scale={1} value={o.openAngle ?? 90} onChange={(v) => setOp(o.id, { openAngle: v })} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChecksPanel() {
  const doc = useStore((s) => s.doc);
  const checks = useMemo(() => runChecks(doc), [doc]);
  const n = (l: string) => checks.filter((c) => c.level === l).length;
  return (
    <div className="pane">
      <div className="score">
        <div><b style={{ color: 'var(--err)' }}>{n('error')}</b><span>problems</span></div>
        <div><b style={{ color: 'var(--warn)' }}>{n('warn')}</b><span>worth a look</span></div>
        <div><b style={{ color: 'var(--ok)' }}>{n('ok')}</b><span>fine</span></div>
      </div>
      {checks.map((c, i) => (
        <div key={i} className={`check ${c.level}`} onClick={() => c.ids?.[0] && store.set({ selected: c.ids[0], panel: 'inspect' })}>
          <div><b>{c.title}</b>{c.detail && <span>{c.detail}</span>}</div>
        </div>
      ))}
      <p className="sub" style={{ marginTop: 12 }}>Checks run on every change: walls, overlaps, door and closet swings, drawer pull-outs, walkway widths (5 cm grid), TV distance and screen height.</p>
    </div>
  );
}

function AIPanel({ onSettings }: { onSettings: () => void }) {
  const chat = useStore((s) => s.chat);
  const busy = useStore((s) => s.busy);
  const key = useStore((s) => s.settings.apiKey);
  const [t, setT] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [chat.length]);
  const send = (text: string) => { if (!text.trim() || busy) return; setT(''); askClaude(text.trim()); };
  const ideas = ['Check everything and fix any problems', 'Make the room feel cosier at night', 'Add a second gaming chair for a friend', 'Put a bookshelf on a free wall', 'Move the TV corner so it faces the window side'];
  return (
    <div className="pane">
      <h2>Design with Claude</h2>
      <p className="sub">Ask in plain words. Claude edits the room and re-runs the checks. Every change can be undone.</p>
      {!key && <div className="msg error" style={{ marginBottom: 10 }}>Add your Anthropic API key in <a href="#" onClick={(e) => { e.preventDefault(); onSettings(); }}>Settings</a>. It's stored only in this browser.</div>}
      <div className="chat">
        {chat.map((m, i) => <div key={i} className={`msg ${m.role} ${m.error ? 'error' : ''}`}>{m.text}</div>)}
        {busy && <div className="msg">Working on it…</div>}
        <div ref={end} />
      </div>
      <div className="chips">{ideas.map((x) => <button key={x} className="chip" onClick={() => send(x)}>{x}</button>)}</div>
      <textarea className="prompt" placeholder="e.g. Swap the easy chair for a small sofa and keep the walkway 80 cm" value={t} onChange={(e) => setT(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(t); }} />
      <div className="row" style={{ marginTop: 8, justifyContent: 'flex-end' }}>
        {chat.length > 0 && <button className="ib" onClick={() => store.set({ chat: [] })}>Clear</button>}
        <button className="ib primary" disabled={busy || !t.trim()} onClick={() => send(t)}>{I.send}Send</button>
      </div>
    </div>
  );
}

function ScanPanel() {
  const sc = useStore((s) => s.scan);
  const view = useStore((s) => s.view);
  const [url, setUrl] = useState('');
  const set = (p: Partial<typeof sc>) => store.set({ scan: { ...store.get().scan, ...p } });
  const load = async (src: { file?: File; url?: string }) => {
    if (!vp) return;
    set({ status: 'Loading…' }); if (view !== 'scan') store.set({ view: 'scan' });
    try { await vp.scan.load(src); set({ loaded: true, name: vp.scan.name, status: 'Loaded. Line it up with the walls using the sliders.' }); }
    catch (e: any) { set({ status: `Could not load it: ${e.message || e}` }); }
  };
  const S = ({ k, label, min, max, step, unit = 'm' }: { k: 'x' | 'y' | 'z' | 'rotY' | 'scale'; label: string; min: number; max: number; step: number; unit?: string }) => (
    <label className="f wide">{label}: {sc[k].toFixed(k === 'rotY' ? 0 : 2)} {unit}
      <input type="range" min={min} max={max} step={step} value={sc[k]} onChange={(e) => set({ [k]: +e.target.value } as any)} style={{ accentColor: 'var(--acc)', padding: 0 }} />
    </label>
  );
  return (
    <div className="pane">
      <h2>Your room, scanned</h2>
      <p className="sub">Scan the real room with Polycam, Scaniverse or Luma on your phone, export a Gaussian splat (.ply, .spz, .splat or .ksplat), and load it here. The file stays on this device.</p>
      <label className="ib primary" style={{ width: '100%', marginBottom: 8 }}>{I.upload}Load a scan file<input type="file" accept=".ply,.spz,.splat,.ksplat,.sog" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) load({ file: f }); }} /></label>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input className="txt" placeholder="…or a URL to a splat file" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="ib" onClick={() => url && load({ url })}>Load</button>
      </div>
      {sc.status && <p className="sub" style={{ marginTop: 8 }}>{sc.status}</p>}
      <div className="sep" />
      <h3>Line it up</h3>
      <div className="fields">
        <S k="x" label="Move x" min={-5} max={10} step={0.01} />
        <S k="z" label="Move z" min={-5} max={10} step={0.01} />
        <S k="y" label="Move up/down" min={-3} max={3} step={0.01} />
        <S k="rotY" label="Turn" min={-180} max={180} step={0.5} unit="°" />
        <S k="scale" label="Scale" min={0.1} max={5} step={0.01} unit="×" />
      </div>
      <div className="chk">
        <label><input type="checkbox" checked={sc.flip} onChange={(e) => set({ flip: e.target.checked })} />Flip upside down (most phone scans need this)</label>
        <label><input type="checkbox" checked={sc.hideShell} onChange={(e) => set({ hideShell: e.target.checked })} />Hide the planned walls and floor</label>
      </div>
      <p className="sub">Tip: hide the planned walls, then nudge until a real corner of the scan sits on the plan's corner. Your furniture then shows up inside the real room.</p>
    </div>
  );
}

function Settings({ onClose }: { onClose: () => void }) {
  const s = useStore((s) => s.settings);
  return (
    <div className="modal" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>
        <p className="sub">Spaceplan is self-hosted and open source. Your rooms and your key stay in this browser; AI requests go straight from here to Anthropic.</p>
        <label className="f wide" style={{ marginBottom: 10 }}>Anthropic API key
          <input type="password" autoComplete="off" value={s.apiKey} placeholder="sk-ant-…" onChange={(e) => store.setSettings({ apiKey: e.target.value.trim() })} />
        </label>
        <label className="f wide" style={{ marginBottom: 14 }}>Model
          <input value={s.model} onChange={(e) => store.setSettings({ model: e.target.value.trim() })} />
        </label>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button className="ib" onClick={() => store.setSettings({ apiKey: '' })}>Forget key</button>
          <button className="ib primary" onClick={onClose}>Done</button>
        </div>
        <div className="sep" />
        <p className="sub">Source and setup: <a href="https://github.com/guilyx/spaceplan" target="_blank" rel="noreferrer">github.com/guilyx/spaceplan</a></p>
      </div>
    </div>
  );
}

// ---------- app ----------
type Tab = 'add' | 'layers' | 'inspect' | 'checks' | 'shop' | 'ai' | 'scan';

export function App() {
  const panel = useStore((s) => s.panel) as Tab;
  const view = useStore((s) => s.view);
  const doc = useStore((s) => s.doc);
  const [left, setLeft] = useState<'add' | 'layers'>('add');
  const [mobile, setMobile] = useState<Tab | null>(null);
  const [settings, setSettings] = useState(false);
  const errors = useMemo(() => runChecks(doc).filter((c) => c.level === 'error').length, [doc]);

  useEffect(() => { if (view === 'scan') store.set({ panel: 'scan' }); }, [view]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? store.redo() : store.undo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && store.get().selected) store.removeItem(store.get().selected!);
      else if (e.key === 'r') { const g = store.get().gizmo === 'rotate' ? 'translate' : 'rotate'; store.set({ gizmo: g }); vp?.setGizmoMode(g); }
      else if (e.key === 'Escape') store.set({ selected: null });
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  // on phones, selecting something opens the inspector sheet
  const sel = useStore((s) => s.selected);
  useEffect(() => { if (sel && mobile && mobile !== 'inspect') setMobile('inspect'); }, [sel]);

  const rightTabs: [Tab, string][] = [['inspect', sel ? 'Item' : 'Room'], ['checks', 'Checks'], ['shop', 'Shop'], ['ai', 'AI'], ['scan', 'Scan']];
  const active = mobile && ['inspect', 'checks', 'shop', 'ai', 'scan'].includes(mobile) ? mobile : panel;
  const rightBody = (t: Tab) => t === 'inspect' ? <Inspector /> : t === 'checks' ? <ChecksPanel /> : t === 'shop' ? <ShopPanel /> : t === 'ai' ? <AIPanel onSettings={() => setSettings(true)} /> : <ScanPanel />;
  const leftActive = mobile === 'add' || mobile === 'layers' ? mobile : left;

  return (
    <div className="app">
      <TopBar onSettings={() => setSettings(true)} />
      <div className="main">
        <aside className={`side ${mobile === 'add' || mobile === 'layers' ? 'open' : ''}`}>
          <div className="tabs">
            <button className={leftActive === 'add' ? 'on' : ''} onClick={() => { setLeft('add'); mobile && setMobile('add'); }}>Add</button>
            <button className={leftActive === 'layers' ? 'on' : ''} onClick={() => { setLeft('layers'); mobile && setMobile('layers'); }}>Layers</button>
            <span className="spacer" />{mobile && <button onClick={() => setMobile(null)}>Close</button>}
          </div>
          {leftActive === 'add' ? <AddPanel /> : <LayersPanel />}
        </aside>
        <View />
        <aside className={`side right ${mobile && mobile !== 'add' && mobile !== 'layers' ? 'open' : ''}`}>
          <div className="tabs">
            {rightTabs.map(([t, l]) => <button key={t} className={active === t ? 'on' : ''} onClick={() => { store.set({ panel: t }); mobile && setMobile(t); }}>{l}{t === 'checks' && errors > 0 && <span className="n">{errors}</span>}</button>)}
            <span className="spacer" />{mobile && <button onClick={() => setMobile(null)}>Close</button>}
          </div>
          {rightBody(active as Tab)}
        </aside>
        <nav className="sheetbar">
          {([['add', 'Add'], ['layers', 'Layers'], ['inspect', sel ? 'Item' : 'Room'], ['checks', errors ? `Checks · ${errors}` : 'Checks'], ['shop', 'Shop'], ['ai', 'AI'], ['scan', 'Scan']] as [Tab, string][]).map(([t, l]) => (
            <button key={t} className={mobile === t ? 'on' : ''} onClick={() => { setMobile(mobile === t ? null : t); if (!['add', 'layers'].includes(t)) store.set({ panel: t }); }}>{l}</button>
          ))}
        </nav>
      </div>
      {settings && <Settings onClose={() => setSettings(false)} />}
    </div>
  );
}
