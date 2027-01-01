import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

/**
 * Blender-sculpted .glb assets stored in public/models/.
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
  lantern: './models/lantern.glb',
  chair: './models/chair.glb'
};

/**
 * Loads a Blender-exported .glb model into targetGroup, replacing any meshes
 * flagged with `userData.proceduralVisual = true`, and automatically wires
 * interactable metadata and optional callbacks for animated sub-pivots.
 */
export async function tryLoadCustomModel(key, targetGroup, options = {}) {
  const url = MODEL_MANIFEST[key];
  if (!url) return null;

  try {
    const gltf = await loader.loadAsync(url);
    const model = gltf.scene;

    // Extract interaction metadata from existing procedural meshes if any
    let inheritedInteract = null;
    targetGroup.traverse((child) => {
      if (!inheritedInteract && child.userData && child.userData.interactId) {
        inheritedInteract = {
          interactId: child.userData.interactId,
          interactLabel: child.userData.interactLabel,
          actionHint: child.userData.actionHint
        };
      }
    });

    const interactMeta = options.interact || inheritedInteract;

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = options.castShadow !== false;
        child.receiveShadow = options.receiveShadow !== false;
        if (interactMeta) {
          child.userData.interactId = interactMeta.interactId;
          child.userData.interactLabel = interactMeta.interactLabel;
          child.userData.actionHint = interactMeta.actionHint;
          if (options.interactables) {
            options.interactables.push(child);
          }
        }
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

    // Hide procedural fallback geometry cleanly
    targetGroup.traverse((child) => {
      if (child.userData && child.userData.proceduralVisual) {
        child.visible = false;
      }
    });

    targetGroup.add(model);

    if (typeof options.onLoaded === 'function') {
      options.onLoaded(model);
    }

    return model;
  } catch (err) {
    console.warn(`[modelLoader] Falling back to procedural mesh for "${key}":`, err?.message || err);
    return null;
  }
}
