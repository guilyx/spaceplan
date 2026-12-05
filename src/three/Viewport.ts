import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { doorGeometry, itemZones, rotV, worldPose, wallFrame } from '../model/geom';
import { store, type State } from '../model/store';
import type { Item, RoomDoc, WallId } from '../model/types';
import { buildItem, std } from './builders';
import { productById } from '../model/products';
import { loadModel } from './models';
import { PhotoReal } from './photoreal';
import { ScanLayer } from './scan';

const T = 0.12; // wall thickness

let floorTex: THREE.CanvasTexture | null = null;
function floorMaterial(kind: RoomDoc['room']['floor'], w: number, l: number) {
  if (kind === 'concrete') return std('#a9a6a0', { rough: 0.9 });
  if (kind === 'tile') return std('#d9d6cf', { rough: 0.4 });
  if (!floorTex) {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(32,${38 + (i % 3) * 4}%,${64 + ((i * 7) % 5)}%)`; g.fillRect(i * 64, 0, 64, 512);
      g.fillStyle = '#0002'; g.fillRect(i * 64, 0, 1.5, 512); g.fillRect(i * 64, (i * 137) % 512, 64, 1.5);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(80,50,20,${0.04 + Math.random() * 0.05})`; g.fillRect(i * 64 + Math.random() * 64, Math.random() * 512, 1, 20 + Math.random() * 60); }
    }
    floorTex = new THREE.CanvasTexture(c); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.colorSpace = THREE.SRGBColorSpace;
  }
  const t = floorTex.clone(); t.needsUpdate = true; t.repeat.set(w / 1.6, l / 1.6);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, color: kind === 'dark-oak' ? '#6d5a48' : '#ffffff' });
}

/** A flat sector on the floor (door swings). Directions are world XZ unit vectors. */
function sector(cx: number, cz: number, r: number, a: { x: number; z: number }, b: { x: number; z: number }, color: number) {
  const fa = Math.atan2(a.z, a.x); let fb = Math.atan2(b.z, b.x);
  let diff = fb - fa; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI; fb = fa + diff;
  const s = new THREE.Shape(); s.moveTo(0, 0);
  const n = 24; for (let i = 0; i <= n; i++) { const t = fa + (diff * i) / n; s.lineTo(r * Math.cos(t), -r * Math.sin(t)); }
  s.lineTo(0, 0);
  const g = new THREE.Group();
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(s.getPoints().map((p) => new THREE.Vector3(p.x, p.y, 0))), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 }));
  for (const o of [fill, line]) { o.rotation.x = -Math.PI / 2; g.add(o); }
  g.position.set(cx, 0.012, cz);
  return g;
}

export type CamPreset = 'overview' | 'eye' | 'top';

export class Viewport {
  renderer: THREE.WebGLRenderer;
  labels: CSS2DRenderer;
  scene = new THREE.Scene();
  persp = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
  ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  orbit: OrbitControls;
  gizmo: TransformControls;
  gizmoHelper: THREE.Object3D;
  room = new THREE.Group();
  overlays = new THREE.Group();
  hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.15);
  sun = new THREE.DirectionalLight(0xffffff, 1.35);
  walls: { g: THREE.Group; out: THREE.Vector3; id: WallId }[] = [];
  groups = new Map<string, THREE.Group>();
  sel: THREE.BoxHelper | null = null;
  photo: PhotoReal;
  scan: ScanLayer;
  private ro: ResizeObserver;
  private lastDoc: RoomDoc | null = null;
  private dragging = false;
  private before = '';
  private raf = 0;
  private down = { x: 0, y: 0, t: 0 };
  private unsub: () => void;
  private photoDirty = false;

  constructor(private el: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    el.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer(); this.labels.domElement.className = 'labels'; el.appendChild(this.labels.domElement);

    this.scene.add(this.hemi, this.sun, this.room, this.overlays);
    this.sun.position.set(-4, 8, -2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; ground.receiveShadow = true; ground.userData.noPick = true; ground.userData.hideInPhoto = true; this.scene.add(ground);

    this.orbit = new OrbitControls(this.persp, this.renderer.domElement);
    this.orbit.enableDamping = true; this.orbit.maxPolarAngle = Math.PI * 0.495;
    this.orbit.addEventListener('change', () => this.photo.cameraMoved());

    this.gizmo = new TransformControls(this.persp, this.renderer.domElement);
    this.gizmo.showY = false; this.gizmo.setTranslationSnap(0.01); this.gizmo.setRotationSnap(THREE.MathUtils.degToRad(5)); this.gizmo.setSize(0.8);
    this.gizmoHelper = this.gizmo.getHelper(); this.scene.add(this.gizmoHelper);
    this.gizmo.addEventListener('dragging-changed', (e: any) => {
      this.orbit.enabled = !e.value; this.dragging = !!e.value;
      if (e.value) this.before = JSON.stringify(store.get().doc);
      else { store.commitFrom(this.before); this.rebuild(store.get().doc, true); }
    });
    this.gizmo.addEventListener('objectChange', () => {
      const o = this.gizmo.object; if (!o) return;
      const id = o.userData.itemId as string;
      store.updateItem(id, { x: +o.position.x.toFixed(3), z: +o.position.z.toFixed(3), rot: +THREE.MathUtils.radToDeg(o.rotation.y).toFixed(1) }, false);
      this.sel?.update();
    });

    this.photo = new PhotoReal(this.renderer, this.scene);
    this.scan = new ScanLayer(this.renderer, this.scene);

    const cv = this.renderer.domElement;
    cv.addEventListener('pointerdown', (e) => { this.down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    cv.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6 || performance.now() - this.down.t > 600) return;
      if ((this.gizmo as any).dragging || (this.gizmo as any).axis) return;
      this.pick(e);
    });

    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
    this.unsub = store.subscribe(() => this.sync(store.get()));
    this.sync(store.get());
    this.preset('overview');
    const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
    loop();
  }

  dispose() { cancelAnimationFrame(this.raf); this.unsub(); this.ro.disconnect(); this.gizmo.dispose(); this.renderer.dispose(); this.el.innerHTML = ''; }

  private get cam(): THREE.Camera { return store.get().view === 'plan' ? this.ortho : this.persp; }

  private resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h); this.labels.setSize(w, h);
    this.persp.aspect = w / h; this.persp.fov = w < 600 ? 60 : 48; this.persp.updateProjectionMatrix();
    this.fitOrtho(); this.photo.cameraMoved();
  }

  private fitOrtho() {
    const { w: rw, l: rl } = store.get().doc.room, w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    const pad = 1.0, aspect = w / h;
    let hw = (rw + pad) / 2, hh = (rl + pad) / 2;
    if (hw / hh > aspect) hh = hw / aspect; else hw = hh * aspect;
    Object.assign(this.ortho, { left: -hw, right: hw, top: hh, bottom: -hh }); this.ortho.updateProjectionMatrix();
  }

  preset(p: CamPreset) {
    const { w, l, h } = store.get().doc.room;
    if (p === 'top' || store.get().view === 'plan') return;
    if (p === 'overview') { this.persp.position.set(-w * 0.55, h * 2.1, l * 1.45); this.orbit.target.set(w / 2, 0.6, l / 2); }
    if (p === 'eye') {
      const door = store.get().doc.openings[0];
      if (door) {
        const f = wallFrame(store.get().doc, door.wall), t = door.offset + door.width / 2;
        this.persp.position.set(f.start.x + f.u.x * t + f.n.x * 0.3, 1.6, f.start.z + f.u.z * t + f.n.z * 0.3);
        this.orbit.target.set(w / 2, 1.1, l / 2);
      } else { this.persp.position.set(w / 2, 1.6, l - 0.3); this.orbit.target.set(w / 2, 1.1, 0); }
    }
    this.orbit.update(); this.photo.cameraMoved();
  }

  private pick(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(p, this.cam);
    const hits = ray.intersectObjects(this.room.children, true).filter((h) => h.object.visible && (h.object as any).isMesh);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.itemId) { if (!o.visible) break; o = o.parent; }
      if (o?.userData.itemId) { store.set({ selected: o.userData.itemId, panel: 'inspect' }); return; }
    }
    store.set({ selected: null });
  }

  /** React to store changes. */
  private sync(s: State) {
    if (s.doc !== this.lastDoc && !this.dragging) this.rebuild(s.doc);
    this.applyView(s);
  }

  private applyView(s: State) {
    const plan = s.view === 'plan';
    this.orbit.object = this.cam as THREE.PerspectiveCamera;
    this.gizmo.camera = this.cam;
    this.orbit.enableRotate = !plan;
    if (plan) {
      const { w, l } = s.doc.room; this.fitOrtho();
      this.ortho.position.set(w / 2, 20, l / 2 + 0.0001); this.ortho.up.set(0, 0, -1); this.ortho.lookAt(w / 2, 0, l / 2);
      this.orbit.target.set(w / 2, 0, l / 2);
    }
    const nightOn = s.night && s.view !== 'photo';
    this.hemi.intensity = nightOn ? 0.16 : s.view === 'photo' ? 0.35 : 1.15;
    this.sun.intensity = nightOn ? 0.05 : s.view === 'photo' ? 0.4 : 1.35;
    this.room.traverse((o) => { if (o.userData.rgb) o.visible = s.night; });
    this.overlays.visible = s.view !== 'photo';
    this.labels.domElement.style.display = s.labels && s.view !== 'photo' ? '' : 'none';
    // selection
    const g = s.selected ? this.groups.get(s.selected) : undefined;
    if (this.sel) { this.scene.remove(this.sel); this.sel = null; }
    const item = s.doc.items.find((i) => i.id === s.selected);
    if (g && item && s.view !== 'photo') {
      this.sel = new THREE.BoxHelper(g, 0xe8743b); this.sel.userData.noPick = true; this.scene.add(this.sel);
      if (!item.locked) { if (this.gizmo.object !== g) this.gizmo.attach(g); } else this.gizmo.detach();
    } else this.gizmo.detach();
    this.gizmoHelper.visible = s.view !== 'photo' && !!this.gizmo.object;
    this.photo.setActive(s.view === 'photo', this.cam as THREE.PerspectiveCamera, s.doc.room);
    this.scan.setActive(s.view === 'scan');
    this.scan.setPose(s.scan);
    const hideShell = s.view === 'scan' && s.scan.hideShell && this.scan.loaded;
    this.room.traverse((o) => { if (o.userData.shell) o.visible = !hideShell; });
  }

  setGizmoMode(m: 'translate' | 'rotate') {
    this.gizmo.setMode(m);
    this.gizmo.showX = m === 'translate'; this.gizmo.showZ = m === 'translate'; this.gizmo.showY = m === 'rotate';
  }

  rebuild(doc: RoomDoc, force = false) {
    if (!force && doc === this.lastDoc) return;
    const s = store.get();
    const roomChanged = !this.lastDoc || JSON.stringify(this.lastDoc.room) !== JSON.stringify(doc.room);
    this.lastDoc = doc;
    this.gizmo.detach();
    for (const o of [...this.room.children]) { this.room.remove(o); o.traverse((c) => { if ((c as any).geometry) (c as any).geometry.dispose(); if (c instanceof CSS2DObject) c.element.remove(); }); }
    for (const o of [...this.overlays.children]) { this.overlays.remove(o); o.traverse((c) => { if (c instanceof CSS2DObject) c.element.remove(); }); }
    this.groups.clear(); this.walls = [];
    const { w, l, h, wallColor, floor } = doc.room;

    // floor
    const fl = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * T, 0.04, l + 2 * T), floorMaterial(floor, w, l));
    fl.position.set(w / 2, -0.02, l / 2); fl.receiveShadow = true; fl.userData.shell = true; this.room.add(fl);

    // walls with openings
    const wallM = std(wallColor, { rough: 0.9 });
    for (const id of ['N', 'S', 'W', 'E'] as WallId[]) {
      const f = wallFrame(doc, id), g = new THREE.Group();
      const ext = id === 'N' || id === 'S' ? T : 0, len = f.len;
      const ops = doc.openings.filter((o) => o.wall === id).sort((a, b) => a.offset - b.offset);
      const segs: [number, number, number, number][] = [];
      let c = -ext;
      for (const o of ops) { if (o.offset > c) segs.push([c, o.offset, 0, h]); segs.push([o.offset, o.offset + o.width, o.height, h]); c = o.offset + o.width; }
      if (c < len + ext) segs.push([c, len + ext, 0, h]);
      for (const [a, b, y0, y1] of segs) {
        if (b - a < 0.001 || y1 - y0 < 0.001) continue;
        const mid = (a + b) / 2, cx = f.start.x + f.u.x * mid - f.n.x * (T / 2), cz = f.start.z + f.u.z * mid - f.n.z * (T / 2);
        const along = b - a, sx = f.u.x ? along : T, sz = f.u.z ? along : T;
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, y1 - y0, sz), wallM);
        m.position.set(cx, (y0 + y1) / 2, cz); m.castShadow = m.receiveShadow = true; g.add(m);
      }
      g.userData.shell = true; this.room.add(g); this.walls.push({ g, out: new THREE.Vector3(-f.n.x, 0, -f.n.z), id });
    }

    // doors
    for (const o of doc.openings) {
      const { hinge, closed, swingDir } = doorGeometry(doc, o);
      if (o.swing === 'none') continue;
      const a = o.swing === 'in' ? THREE.MathUtils.degToRad(o.openAngle ?? 90) : 0;
      const v = { x: Math.cos(a) * closed.x + Math.sin(a) * swingDir.x, z: Math.cos(a) * closed.z + Math.sin(a) * swingDir.z };
      const p = new THREE.Group(); p.position.set(hinge.x, 0, hinge.z); p.rotation.y = Math.atan2(-v.z, v.x);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(o.width - 0.02, o.height - 0.02, 0.04), std('#ffffff', { rough: 0.5 }));
      leaf.position.set(o.width / 2, o.height / 2, 0); leaf.castShadow = true; p.add(leaf);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.06), std('#444444', { metal: 0.6, rough: 0.3 })); hd.position.set(o.width - 0.1, 1.0, 0); p.add(hd);
      p.userData.door = o.id; p.userData.shell = true; this.room.add(p);
      if (o.swing === 'in') this.overlays.add(sector(hinge.x, hinge.z, o.width, closed, swingDir, 0xc8553d));
      const lab = this.label(o.label || 'Door', 'door');
      const f = wallFrame(doc, o.wall), t = o.offset + o.width / 2;
      lab.position.set(f.start.x + f.u.x * t - f.n.x * 0.25, o.height + 0.2, f.start.z + f.u.z * t - f.n.z * 0.25); this.overlays.add(lab);
    }

    // items, parents first
    const ctx = { showOpen: s.showOpen, wallColor };
    const ordered = [...doc.items].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
    for (const it of ordered) {
      if (it.hidden) continue;
      const g = new THREE.Group(), body = buildItem(it, ctx);
      body.userData.body = true; g.add(body); g.userData.leaves = body.userData.leaves;
      const src = it.props?.model || (it.products || []).map((p) => productById(p.id)?.model).find(Boolean);
      if (src) this.attachModel(it, body, src);
      g.position.set(it.x, it.y, it.z); g.rotation.y = THREE.MathUtils.degToRad(it.rot);
      g.userData.itemId = it.id; g.name = it.name;
      const parent = it.parent ? this.groups.get(it.parent) : undefined;
      (parent || this.room).add(g); this.groups.set(it.id, g);
      if (!it.parent) { const lab = this.label(it.name, it.fixed ? 'fixed' : ''); lab.position.set(0, Math.min(it.h, 2.2) + 0.12, 0); g.add(lab); }
    }

    // clearance overlays: closet leaves (arcs), drawers (rects)
    for (const it of doc.items) {
      if (it.hidden) continue;
      if (it.kind === 'wardrobe') {
        const pose = worldPose(doc, it), leaves: string = it.props?.leaves || 'LR', lw = it.w / leaves.length;
        [...leaves].forEach((hand, i) => {
          const left = hand !== 'R', hx = -it.w / 2 + i * lw + (left ? 0 : lw);
          const hp = rotV({ x: hx, z: it.d / 2 }, pose.rot), along = rotV({ x: left ? 1 : -1, z: 0 }, pose.rot), front = rotV({ x: 0, z: 1 }, pose.rot);
          this.overlays.add(sector(pose.x + hp.x, pose.z + hp.z, lw, along, front, 0xc8553d));
        });
      }
      for (const z of itemZones(doc, it)) {
        if (it.kind === 'wardrobe') continue;
        const sh = new THREE.Shape(z.poly.map((p) => new THREE.Vector2(p.x, -p.z)));
        const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: it.kind === 'chair' ? 0x8b8f98 : 0x2b5fa8, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; m.position.y = 0.013; this.overlays.add(m);
      }
    }

    // room dimensions
    const dw = this.label(`${w.toFixed(2)} m`, 'dim'); dw.position.set(w / 2, 0.05, -0.35); this.overlays.add(dw);
    const dl = this.label(`${l.toFixed(2)} m`, 'dim'); dl.position.set(w + 0.35, 0.05, l / 2); this.overlays.add(dl);

    if (roomChanged) this.fitOrtho();
    this.room.traverse((o) => { if (o.userData.rgb) o.visible = s.night; });
    this.applyView(s);
    this.photo.sceneChanged();
  }

  /** Swap an item's drawn body for a real 3D model (GLB/glTF), scaled into the item's box. */
  private attachModel(it: Item, body: THREE.Group, src: string) {
    loadModel(src).then((proto) => {
      if (!body.parent) return; // rebuilt meanwhile
      const m = proto.clone(true);
      const bb = new THREE.Box3().setFromObject(m), size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
      const k = Math.min(it.w / (size.x || 1), it.h / (size.y || 1), it.d / (size.z || 1));
      m.position.set(-c.x * k, -bb.min.y * k, -c.z * k); m.scale.setScalar(k);
      m.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; } });
      body.clear(); body.add(m);
      this.sel?.update(); this.photo.sceneChanged();
    }).catch((e) => console.warn('model failed', src, e));
  }

  private label(text: string, cls: string) {
    const d = document.createElement('div'); d.className = `tag ${cls}`; d.textContent = text;
    const o = new CSS2DObject(d); return o;
  }

  private frame() {
    const s = store.get();
    this.orbit.update();
    // closet doors ease open/closed
    for (const g of this.groups.values()) for (const p of (g.userData.leaves || []) as THREE.Group[]) {
      const t = s.showOpen ? p.userData.open : 0; p.rotation.y += (t - p.rotation.y) * 0.15;
    }
    // cut away the walls between the camera and the room
    if (s.view !== 'plan' && !(s.view === 'scan' && s.scan.hideShell && this.scan.loaded)) {
      const c = new THREE.Vector3(s.doc.room.w / 2, 0, s.doc.room.l / 2), cp = this.persp.position.clone().sub(c); cp.y = 0;
      for (const w of this.walls) {
        const half = w.id === 'N' || w.id === 'S' ? s.doc.room.l / 2 : s.doc.room.w / 2;
        const hide = cp.dot(w.out) > half - 0.2 && this.persp.position.y < 9;
        if (w.g.visible === hide) { w.g.visible = !hide; this.photo.sceneChanged(); }
      }
      // tall built-ins standing against a cut-away wall go with it
      for (const it of s.doc.items) {
        if (it.parent || it.hidden || it.h < 1.7) continue;
        const g = this.groups.get(it.id); if (!g) continue;
        const r = Math.max(it.w, it.d) / 2 + 0.15;
        const near = this.walls.some((w) => !w.g.visible && (
          (w.id === 'N' && it.z < r) || (w.id === 'S' && it.z > s.doc.room.l - r) || (w.id === 'W' && it.x < r) || (w.id === 'E' && it.x > s.doc.room.w - r)));
        if (g.visible === near) { g.visible = !near; this.photo.sceneChanged(); }
      }
    } else for (const g of this.groups.values()) g.visible = true;
    if (s.view === 'photo' && this.photo.render()) { this.labels.render(this.scene, this.cam); return; }
    this.renderer.render(this.scene, this.cam);
    this.labels.render(this.scene, this.cam);
  }

  snapshot() { return this.renderer.domElement.toDataURL('image/png'); }
}
