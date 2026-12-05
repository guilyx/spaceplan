import * as THREE from 'three';
import type { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';

export interface ScanPose { x: number; y: number; z: number; rotY: number; scale: number; flip: boolean }

/**
 * Your own Gaussian-splat scan of the room (.ply / .spz / .splat / .ksplat from
 * Polycam, Scaniverse, Luma, Postshot…), shown with Spark. Align it to the plan,
 * then the furniture you place shows up inside the real room.
 */
export class ScanLayer {
  group = new THREE.Group();
  private spark: SparkRenderer | null = null;
  private mesh: SplatMesh | null = null;
  name = '';

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene) {
    this.group.userData.hideInPhoto = true;
    this.group.visible = false;
    scene.add(this.group);
  }

  get loaded() { return !!this.mesh; }

  async load(src: { file?: File; url?: string }) {
    this.clear();
    const { SparkRenderer, SplatMesh } = await import('@sparkjsdev/spark'); // loaded on first use
    if (!this.spark) { this.spark = new SparkRenderer({ renderer: this.renderer }); this.spark.userData.hideInPhoto = true; this.scene.add(this.spark); }
    const mesh = src.file
      ? new SplatMesh({ fileBytes: new Uint8Array(await src.file.arrayBuffer()), fileName: src.file.name })
      : new SplatMesh({ url: src.url! });
    this.name = src.file?.name || src.url || 'scan';
    await mesh.initialized;
    this.mesh = mesh; this.group.add(mesh);
    return mesh;
  }

  setPose(p: ScanPose) {
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.set(p.flip ? Math.PI : 0, THREE.MathUtils.degToRad(p.rotY), 0, 'YXZ');
    this.group.scale.setScalar(p.scale);
  }

  setActive(on: boolean) { this.group.visible = on; if (this.spark) this.spark.visible = on; }

  clear() {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
  }
}
