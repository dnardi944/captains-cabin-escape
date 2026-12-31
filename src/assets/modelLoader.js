import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

/**
 * Optional Blender .glb replacements.
 * Drop a matching .glb into public/models/ and call tryLoadCustomModel()
 * to seamlessly replace procedural geometry while keeping interaction bounds.
 */
export const MODEL_MANIFEST = {
  desk: './models/desk.glb',
  bookshelf: './models/bookshelf.glb',
  sea_chest: './models/sea_chest.glb',
  chart_table: './models/chart_table.glb',
  brass_safe: './models/brass_safe.glb',
  globe: './models/globe.glb',
  ship_wheel: './models/ship_wheel.glb',
  cabin_door: './models/cabin_door.glb',
  lantern: './models/lantern.glb'
};

/**
 * Attempts to load a Blender-exported .glb model for the given key.
 * If the file does not exist (404), silently falls back to the procedural mesh.
 */
export async function tryLoadCustomModel(key, targetGroup, options = {}) {
  const url = MODEL_MANIFEST[key];
  if (!url) return null;

  try {
    const head = await fetch(url, { method: 'HEAD' });
    if (!head.ok) return null;

    const gltf = await loader.loadAsync(url);
    const model = gltf.scene;

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    if (options.scale) {
      model.scale.setScalar(options.scale);
    }
    if (options.offset) {
      model.position.copy(options.offset);
    }
    if (options.rotationY) {
      model.rotation.y = options.rotationY;
    }

    // Hide procedural meshes tagged as replaceable while preserving hitboxes
    targetGroup.traverse((child) => {
      if (child.userData && child.userData.proceduralVisual) {
        child.visible = false;
      }
    });

    targetGroup.add(model);
    return model;
  } catch {
    // No custom model present yet — keep procedural 3D asset
    return null;
  }
}
