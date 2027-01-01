import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getPropPBRMaps } from '../scene/textures.js';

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
 * Generates clean world-scale box-projected UVs for Blender meshes that lack a UV channel,
 * enabling procedural wood grain, hammered iron, brushed brass, and pebbled leather maps!
 */
function ensureBoxProjectedUVs(geometry, uvScale = 1.6) {
  if (geometry.attributes.uv) return;
  const pos = geometry.attributes.position;
  if (!pos) return;
  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }
  const norm = geometry.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u, v;
    if (ny >= nx && ny >= nz) {
      u = x * uvScale;
      v = z * uvScale;
    } else if (nx >= ny && nx >= nz) {
      u = z * uvScale;
      v = y * uvScale;
    } else {
      u = x * uvScale;
      v = y * uvScale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Enriches flat Blender Principled materials with high-res PBR grain, normal, and roughness maps
 * matched by Blender material name (M_Mahogany, M_WeatheredOak, M_AntiqueBrass, M_WroughtIron, etc.).
 */
function enhanceBlenderMaterial(mesh) {
  const mat = mesh.material;
  if (!mat || !mat.isMeshStandardMaterial) return;

  const pbr = getPropPBRMaps();
  const name = mat.name || '';

  ensureBoxProjectedUVs(mesh.geometry, name.includes('Book') ? 3.0 : 1.7);

  if (name.includes('Mahogany')) {
    mat.map = pbr.wood.map;
    mat.normalMap = pbr.wood.normalMap;
    mat.normalScale = new THREE.Vector2(0.55, 0.55);
    mat.roughnessMap = pbr.wood.roughnessMap;
    mat.roughness = name.includes('Dark') ? 0.58 : 0.44;
    mat.metalness = 0.04;
    mat.envMapIntensity = 1.15;
    mat.needsUpdate = true;
  } else if (name.includes('Oak')) {
    mat.map = pbr.wood.map;
    mat.normalMap = pbr.wood.normalMap;
    mat.normalScale = new THREE.Vector2(0.85, 0.85);
    mat.roughnessMap = pbr.wood.roughnessMap;
    mat.roughness = 0.72;
    mat.metalness = 0.02;
    mat.envMapIntensity = 0.9;
    mat.needsUpdate = true;
  } else if (name.includes('Brass') || name.includes('Gold')) {
    mat.normalMap = pbr.brass.normalMap;
    mat.normalScale = new THREE.Vector2(0.35, 0.35);
    mat.roughnessMap = pbr.brass.roughnessMap;
    mat.roughness = name.includes('Aged') ? 0.46 : 0.30;
    mat.metalness = 0.92;
    mat.envMapIntensity = 1.6;
    mat.needsUpdate = true;
  } else if (name.includes('Iron')) {
    mat.normalMap = pbr.iron.normalMap;
    mat.normalScale = new THREE.Vector2(0.75, 0.75);
    mat.roughnessMap = pbr.iron.roughnessMap;
    mat.roughness = 0.55;
    mat.metalness = 0.85;
    mat.envMapIntensity = 1.25;
    mat.needsUpdate = true;
  } else if (name.includes('Leather') || name.includes('Book')) {
    mat.normalMap = pbr.leather.normalMap;
    mat.normalScale = new THREE.Vector2(0.45, 0.45);
    mat.roughnessMap = pbr.leather.roughnessMap;
    mat.roughness = 0.65;
    mat.envMapIntensity = 0.85;
    mat.needsUpdate = true;
  } else if (name.includes('LanternGlass')) {
    mat.emissive = new THREE.Color('#ffaa3c');
    mat.emissiveIntensity = 1.45;
    mat.transparent = true;
    mat.opacity = 0.72;
    mat.needsUpdate = true;
  } else if (name.includes('Flame')) {
    mat.emissive = new THREE.Color('#ffd374');
    mat.emissiveIntensity = 3.2;
    mat.toneMapped = false;
    mat.needsUpdate = true;
  }
}

/**
 * Loads a Blender-exported .glb model into targetGroup, replacing any meshes
 * flagged with `userData.proceduralVisual = true`, upgrading all materials with
 * procedural PBR normal/roughness/wood/metal maps, and wiring interactable metadata.
 */
export async function tryLoadCustomModel(key, targetGroup, options = {}) {
  const url = MODEL_MANIFEST[key];
  if (!url) return null;

  try {
    const gltf = await loader.loadAsync(url);
    const model = gltf.scene;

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
        enhanceBlenderMaterial(child);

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
