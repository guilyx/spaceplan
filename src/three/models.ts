import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getBlob } from '../model/blobs';

// Loads glTF/GLB models once and hands out the parsed scene; callers clone it.
// src is a URL, or "idb:<key>" for a file the user uploaded into this browser.
const cache = new Map<string, Promise<THREE.Object3D>>();
const loader = new GLTFLoader();

export function loadModel(src: string): Promise<THREE.Object3D> {
  let p = cache.get(src);
  if (!p) {
    p = (async () => {
      if (src.startsWith('idb:')) {
        const buf = await getBlob(src.slice(4));
        if (!buf) throw new Error('uploaded model not found in this browser');
        return (await loader.parseAsync(buf, '')).scene;
      }
      return (await loader.loadAsync(src)).scene;
    })();
    cache.set(src, p);
    p.catch(() => cache.delete(src));
  }
  return p;
}
