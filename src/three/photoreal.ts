import * as THREE from 'three';
import type { GradientEquirectTexture, WebGLPathTracer } from 'three-gpu-pathtracer';

/**
 * Photo-real mode: a progressive path tracer (three-gpu-pathtracer) over the same scene.
 * It keeps refining while the camera is still; moving restarts it.
 */
export class PhotoReal {
  private pt: WebGLPathTracer | null = null;
  private active = false;
  private dirtyAt = 0;
  private dirty = true;
  private camera: THREE.PerspectiveCamera | null = null;
  private env: GradientEquirectTexture | null = null;
  private loading = false;
  private area = new THREE.RectAreaLight(0xfff4e6, 9, 1.2, 0.8);
  private hidden: THREE.Object3D[] = [];
  onSamples?: (n: number) => void;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene) {
    this.area.rotation.x = -Math.PI / 2;
  }

  setActive(on: boolean, camera: THREE.PerspectiveCamera, roomSize?: { w: number; l: number; h: number }) {
    this.camera = camera;
    if (on === this.active) return;
    this.active = on;
    if (on) {
      if (!this.pt && !this.loading) {
        // the path tracer is large: fetch it the first time someone asks for photo-real
        this.loading = true;
        import('three-gpu-pathtracer').then((m) => {
          this.env = new m.GradientEquirectTexture(256);
          this.env.topColor.set(0xffffff); this.env.bottomColor.set(0x8a8070); this.env.exponent = 2; this.env.update();
          this.pt = new m.WebGLPathTracer(this.renderer);
          this.pt.filterGlossyFactor = 0.5; this.pt.minSamples = 2; this.pt.renderDelay = 50; this.pt.fadeDuration = 300;
          this.pt.bounces = 6; this.pt.tiles.set(2, 2);
          if (this.active) this.scene.environment = this.env;
          this.sceneChanged();
        });
      }
      if (this.env) this.scene.environment = this.env;
      this.hidden = [];
      this.scene.traverse((o) => { if (o.userData.hideInPhoto && o.visible) { o.visible = false; this.hidden.push(o); } });
      if (roomSize) { this.area.position.set(roomSize.w / 2, roomSize.h - 0.02, roomSize.l / 2); this.area.width = roomSize.w * 0.4; this.area.height = roomSize.l * 0.3; }
      this.scene.add(this.area);
      this.sceneChanged();
    } else {
      this.hidden.forEach((o) => (o.visible = true)); this.hidden = [];
      this.scene.remove(this.area); this.scene.environment = null;
      this.pt?.reset();
    }
  }

  sceneChanged() { this.dirty = true; this.dirtyAt = performance.now(); }
  cameraMoved() { if (this.active && this.pt && !this.dirty) this.pt.updateCamera(); }

  /** Draw one sample. Returns false while the scene is being (re)built, so the raster view shows meanwhile. */
  render(): boolean {
    if (!this.active || !this.pt || !this.camera) return false;
    if (this.dirty) {
      if (performance.now() - this.dirtyAt < 200) return false;
      this.dirty = false;
      this.pt.setScene(this.scene, this.camera);
    }
    this.pt.renderSample();
    this.onSamples?.(Math.floor(this.pt.samples));
    return true;
  }
}
