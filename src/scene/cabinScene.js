import * as THREE from 'three';
import {
  createWoodPlankTextures,
  createWallPanelTextures,
  createRugTexture,
  createSeaChartTexture,
  createLogbookTexture,
  createShipPaintingTexture,
  createGlobeTexture,
  createGlowSpriteTexture,
  createStormSkyTexture,
  getPropPBRMaps
} from './textures.js';
import { tryLoadCustomModel } from '../assets/modelLoader.js';

/**
 * Builds the 1800s Sea Captain's Cabin (HMS Meridian, 1847) with PBR materials,
 * curved timber architecture, draped curtains, brass wall sconces, stormy ocean/rain,
 * and Blender-sculpted .glb hero props.
 */
export function buildCabinScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060c14');
  scene.fog = new THREE.FogExp2('#0e0a08', 0.042);

  const interactables = [];
  const colliders = [];
  const animated = {
    lanterns: [],
    lanternLights: [],
    candleFlames: [],
    dustPoints: null,
    rainPoints: null,
    oceanMesh: null,
    lighthouseBeam: null,
    lightningLight: null,
    drawerGroup: null,
    bookshelfKeyGroup: null,
    bookshelfBooks: [],
    safeDoorPivot: null,
    safeScrollMesh: null,
    chestLidPivot: null,
    chestKeyMesh: null,
    cabinDoorPivot: null,
    globeSphere: null
  };

  const pbr = getPropPBRMaps();
  const warmGlowTex = createGlowSpriteTexture('#fff4cf', '#ff9d36');
  const moonGlowTex = createGlowSpriteTexture('#eef6ff', '#78a8dc');

  // High-resolution 1024px PBR Floor, Ceiling, and Wainscoted Walls
  const floorTex = createWoodPlankTextures('#4a2e1a', '#150a04', 8);
  floorTex.map.repeat.set(4, 4);
  floorTex.normalMap.repeat.set(4, 4);
  floorTex.roughnessMap.repeat.set(4, 4);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    normalMap: floorTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: floorTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.06
  });

  const ceilingTex = createWoodPlankTextures('#2d190d', '#110703', 6);
  ceilingTex.map.repeat.set(3, 3);
  ceilingTex.normalMap.repeat.set(3, 3);
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: ceilingTex.map,
    normalMap: ceilingTex.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.86,
    metalness: 0.04
  });

  const wallTex = createWallPanelTextures();
  wallTex.map.repeat.set(3, 1);
  wallTex.normalMap.repeat.set(3, 1);
  wallTex.roughnessMap.repeat.set(3, 1);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    normalMap: wallTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: wallTex.roughnessMap,
    roughness: 0.65,
    metalness: 0.06
  });

  const darkOakMat = new THREE.MeshStandardMaterial({
    color: '#2a160b',
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: pbr.wood.roughnessMap,
    roughness: 0.70,
    metalness: 0.05
  });

  const mahoganyMat = new THREE.MeshStandardMaterial({
    color: '#4c2212',
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: pbr.wood.roughnessMap,
    roughness: 0.44,
    metalness: 0.06
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4a346',
    normalMap: pbr.brass.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: pbr.brass.roughnessMap,
    roughness: 0.28,
    metalness: 0.92
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#26282c',
    normalMap: pbr.iron.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: pbr.iron.roughnessMap,
    roughness: 0.54,
    metalness: 0.84
  });

  const velvetCrimsonMat = new THREE.MeshStandardMaterial({
    color: '#5c1412',
    normalMap: pbr.leather.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.92,
    metalness: 0.02
  });

  const leatherGreenMat = new THREE.MeshStandardMaterial({
    color: '#1b3828',
    normalMap: pbr.leather.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.62,
    metalness: 0.04
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#9ec5e6',
    transparent: true,
    opacity: 0.20,
    roughness: 0.12,
    metalness: 0.12,
    reflectivity: 0.9
  });

  function registerInteractable(meshOrGroup, id, label, actionHint = 'Inspect') {
    meshOrGroup.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactId = id;
        child.userData.interactLabel = label;
        child.userData.actionHint = actionHint;
        interactables.push(child);
      }
    });
  }

  function tagProcedural(obj) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.proceduralVisual = true;
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({ minX, maxX, minZ, maxZ });
  }

  function addGlowSprite(parent, pos, scale, tex = warmGlowTex, opacity = 0.62) {
    const spriteMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.copy(pos);
    sprite.scale.set(scale, scale, 1);
    parent.add(sprite);
    return sprite;
  }

  // =========================================================
  // 1. CABIN ARCHITECTURE (Floor, Ceiling, Walls, Knees, Trim)
  // =========================================================
  const W = 7.4;
  const H = 3.2;
  const D = 7.8;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  scene.add(ceiling);

  // Ornate Victorian Persian Cabin Rug
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.7),
    new THREE.MeshStandardMaterial({
      map: createRugTexture(),
      normalMap: pbr.leather.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.94
    })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.006, 0.35);
  rug.receiveShadow = true;
  scene.add(rug);

  // West & East Walls
  const westWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  westWall.position.set(-W / 2, H / 2, 0);
  westWall.rotation.y = Math.PI / 2;
  westWall.receiveShadow = true;
  scene.add(westWall);

  const eastWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  eastWall.position.set(W / 2, H / 2, 0);
  eastWall.rotation.y = -Math.PI / 2;
  eastWall.receiveShadow = true;
  scene.add(eastWall);

  // North Bulkhead Wall around Exit Door
  const doorW = 1.25;
  const doorH = 2.3;
  const sideW = (W - doorW) / 2;

  const northLeft = new THREE.Mesh(new THREE.PlaneGeometry(sideW, H), wallMat);
  northLeft.position.set(-doorW / 2 - sideW / 2, H / 2, -D / 2);
  northLeft.receiveShadow = true;
  scene.add(northLeft);

  const northRight = new THREE.Mesh(new THREE.PlaneGeometry(sideW, H), wallMat);
  northRight.position.set(doorW / 2 + sideW / 2, H / 2, -D / 2);
  northRight.receiveShadow = true;
  scene.add(northRight);

  const northTop = new THREE.Mesh(new THREE.PlaneGeometry(doorW, H - doorH), wallMat);
  northTop.position.set(0, doorH + (H - doorH) / 2, -D / 2);
  scene.add(northTop);

  // 3D Crown Molding & Chair Rail Trim along West/East Walls
  [-W / 2 + 0.05, W / 2 - 0.05].forEach((tx) => {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, D), darkOakMat);
    crown.position.set(tx, H - 0.06, 0);
    scene.add(crown);
    const chairRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, D), mahoganyMat);
    chairRail.position.set(tx, 1.48, 0);
    scene.add(chairRail);
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, D), darkOakMat);
    baseboard.position.set(tx, 0.09, 0);
    scene.add(baseboard);
  });

  // Stern Gallery Wall (South, Z = +D/2) with Window Seat & Draped Velvet Curtains
  const sternLower = new THREE.Mesh(new THREE.BoxGeometry(W, 1.05, 0.24), darkOakMat);
  sternLower.position.set(0, 0.525, D / 2);
  sternLower.receiveShadow = true;
  scene.add(sternLower);

  const sternSill = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.08, 0.42), mahoganyMat);
  sternSill.position.set(0, 1.07, D / 2 - 0.12);
  sternSill.receiveShadow = true;
  scene.add(sternSill);

  // Built-in Stern Window Bench & Crimson Velvet Cushion
  const sternBench = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.46, 0.56), darkOakMat);
  sternBench.position.set(0, 0.23, D / 2 - 0.34);
  sternBench.castShadow = true;
  sternBench.receiveShadow = true;
  scene.add(sternBench);

  const benchCushion = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.09, 0.50), velvetCrimsonMat);
  benchCushion.position.set(0, 0.50, D / 2 - 0.34);
  benchCushion.receiveShadow = true;
  scene.add(benchCushion);
  addCollider(-2.3, 2.3, D / 2 - 0.72, D / 2);

  const sternUpper = new THREE.Mesh(new THREE.BoxGeometry(W, 0.65, 0.24), darkOakMat);
  sternUpper.position.set(0, H - 0.325, D / 2);
  scene.add(sternUpper);

  // Brass Curtain Rod & Draped Crimson Velvet Stern Curtains
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, W - 0.4, 12), brassMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, 2.66, D / 2 - 0.22);
  scene.add(curtainRod);

  [-3.25, 3.25].forEach((cx) => {
    const dir = cx < 0 ? 1 : -1;
    // Upper gathered drape pleats
    for (let p = 0; p < 4; p++) {
      const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.15, 10), velvetCrimsonMat);
      pleat.position.set(cx + dir * (p * 0.12), 1.56, D / 2 - 0.22 - (p % 2) * 0.03);
      pleat.rotation.z = -dir * 0.05;
      pleat.castShadow = true;
      scene.add(pleat);
    }
    // Gold tieback tassel band
    const tieback = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 16), brassMat);
    tieback.rotation.x = Math.PI / 2;
    tieback.position.set(cx + dir * 0.16, 1.25, D / 2 - 0.22);
    scene.add(tieback);
  });

  // Stern window pillars & mullions
  const pillarXs = [-W / 2 + 0.35, -1.35, 1.35, W / 2 - 0.35];
  pillarXs.forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.28), darkOakMat);
    pillar.position.set(px, 1.82, D / 2);
    pillar.castShadow = true;
    scene.add(pillar);
  });

  const sternWindowGroup = new THREE.Group();
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.2, 1.5), glassMat);
  winPane.position.set(0, 1.82, D / 2 - 0.04);
  winPane.rotation.y = Math.PI;
  sternWindowGroup.add(winPane);

  for (let gx = -2.6; gx <= 2.6; gx += 0.65) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.5, 0.04), darkOakMat);
    bar.position.set(gx, 1.82, D / 2 - 0.03);
    sternWindowGroup.add(bar);
  }
  [1.45, 1.82, 2.18].forEach((gy) => {
    const hbar = new THREE.Mesh(new THREE.BoxGeometry(W - 1.2, 0.035, 0.04), darkOakMat);
    hbar.position.set(0, gy, D / 2 - 0.03);
    sternWindowGroup.add(hbar);
  });
  scene.add(sternWindowGroup);
  registerInteractable(sternWindowGroup, 'stern_window', 'Stern Gallery Window', 'Look Out');

  // Overhead Oak Deck Beams + Side Ribs + Angled Ship Hull Knees
  for (let bz = -3.0; bz <= 3.0; bz += 1.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W, 0.22, 0.24), darkOakMat);
    beam.position.set(0, H - 0.11, bz);
    beam.castShadow = true;
    scene.add(beam);

    [-W / 2 + 0.12, W / 2 - 0.12].forEach((rx) => {
      const sideSign = rx < 0 ? 1 : -1;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.22), darkOakMat);
      rib.position.set(rx, H / 2, bz);
      rib.castShadow = true;
      scene.add(rib);

      // Authentic 1800s diagonal ship knee bracing beam-to-rib
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.16), darkOakMat);
      knee.position.set(rx + sideSign * 0.26, H - 0.36, bz);
      knee.rotation.z = sideSign * (Math.PI / 4);
      knee.castShadow = true;
      scene.add(knee);

      // Iron knee bolt plate
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.19), ironMat);
      bolt.position.set(rx + sideSign * 0.26, H - 0.36, bz);
      scene.add(bolt);
    });
  }

  // =========================================================
  // 2. EXTERIOR STORMY NIGHT SKY, OCEAN, RAIN & LIGHTHOUSE
  // =========================================================
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(65, 24, 16),
    new THREE.MeshBasicMaterial({ map: createStormSkyTexture(), side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  const oceanGeo = new THREE.PlaneGeometry(80, 60, 36, 28);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#0a1f33',
    roughness: 0.18,
    metalness: 0.55,
    flatShading: true
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.65, 28);
  scene.add(ocean);
  animated.oceanMesh = ocean;

  // Full Moon with Soft Halo outside Stern Windows
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 20, 20),
    new THREE.MeshBasicMaterial({ color: '#eef4ff', fog: false })
  );
  moon.position.set(-7.5, 10.2, 38);
  scene.add(moon);
  addGlowSprite(scene, new THREE.Vector3(-7.5, 10.2, 37.5), 11.0, moonGlowTex, 0.52);

  // Slanting Rain Streaks right outside the Stern Gallery Windows
  const rainCount = 260;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 9.0;
    rainPos[i * 3 + 1] = Math.random() * 5.0;
    rainPos[i * 3 + 2] = D / 2 + 0.35 + Math.random() * 4.5;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: '#a8c6e0',
    size: 0.055,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  scene.add(rainPoints);
  animated.rainPoints = rainPoints;

  // Distant Lighthouse Rock & Sweeping Beacon
  const lhGroup = new THREE.Group();
  lhGroup.position.set(3.2, -0.4, 24);
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.6, 1),
    new THREE.MeshStandardMaterial({ color: '#181e26', roughness: 0.95 })
  );
  rock.scale.set(1.6, 0.8, 1.1);
  lhGroup.add(rock);

  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.72, 4.4, 14),
    new THREE.MeshStandardMaterial({ color: '#bdb7aa', roughness: 0.85 })
  );
  tower.position.y = 2.8;
  lhGroup.add(tower);

  const beaconGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.62, 12),
    new THREE.MeshBasicMaterial({ color: '#ffea9c', toneMapped: false })
  );
  beaconGlass.position.y = 5.1;
  lhGroup.add(beaconGlass);
  addGlowSprite(lhGroup, new THREE.Vector3(0, 5.1, 0), 3.6, warmGlowTex, 0.8);

  const beamGeo = new THREE.ConeGeometry(2.4, 18, 18, 1, true);
  beamGeo.translate(0, -9, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffe59c',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 5.1;
  beamPivot.add(new THREE.Mesh(beamGeo, beamMat));
  lhGroup.add(beamPivot);
  scene.add(lhGroup);
  animated.lighthouseBeam = beamPivot;

  // Outside Moonlit Deck Hallway beyond North Bulkhead Door
  const deckOutside = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 3.2, 4.5),
    new THREE.MeshStandardMaterial({ color: '#0d1b2c', side: THREE.BackSide, roughness: 0.9 })
  );
  deckOutside.position.set(0, 1.6, -D / 2 - 2.25);
  scene.add(deckOutside);

  const moonDeckLight = new THREE.PointLight('#8ab8ea', 3.2, 9);
  moonDeckLight.position.set(0, 2.5, -D / 2 - 1.5);
  scene.add(moonDeckLight);

  // =========================================================
  // 3. INTERACTIVE HERO FURNITURE & BLENDER .GLB PROPS
  // =========================================================

  // --- A. CAPTAIN'S MAHOGANY DESK ---
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, 1.25);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.95), mahoganyMat);
  deskTop.position.y = 0.78;
  deskGroup.add(deskTop);
  const blotter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.015, 0.62), leatherGreenMat);
  blotter.position.set(0, 0.825, 0.02);
  deskGroup.add(blotter);
  const pedL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.84), mahoganyMat);
  pedL.position.set(-0.66, 0.37, 0);
  deskGroup.add(pedL);
  const pedR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.84), mahoganyMat);
  pedR.position.set(0.66, 0.37, 0);
  deskGroup.add(pedR);
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.62, 0.05), darkOakMat);
  backPanel.position.set(0, 0.42, 0.36);
  deskGroup.add(backPanel);

  tagProcedural(deskGroup);

  // Warm Desk Oil Lamp Light + Volumetric Halo (persists with Blender desk.glb!)
  const deskLampLight = new THREE.PointLight('#ffaa46', 2.8, 5.5, 1.6);
  deskLampLight.position.set(-0.68, 1.24, 0.22);
  deskLampLight.castShadow = true;
  deskLampLight.shadow.mapSize.set(1024, 1024);
  deskLampLight.shadow.bias = -0.0015;
  deskGroup.add(deskLampLight);
  animated.lanternLights.push({ light: deskLampLight, baseIntensity: 2.8, phase: 0.7 });
  addGlowSprite(deskGroup, new THREE.Vector3(-0.68, 1.12, 0.22), 0.52, warmGlowTex, 0.65);

  scene.add(deskGroup);
  addCollider(-1.12, 1.12, 0.62, 1.9);
  tryLoadCustomModel('desk', deskGroup, { interactables });

  // Open 1847 Captain's Logbook (Interactable on Desk)
  const logbookGroup = new THREE.Group();
  logbookGroup.position.set(0.02, 0.84, 1.25);
  logbookGroup.rotation.y = -0.1;
  const bookCover = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.025, 0.3),
    new THREE.MeshStandardMaterial({ color: '#4c1b12', normalMap: pbr.leather.normalMap, roughness: 0.6 })
  );
  bookCover.castShadow = true;
  logbookGroup.add(bookCover);
  const bookPages = new THREE.Mesh(
    new THREE.BoxGeometry(0.39, 0.02, 0.27),
    new THREE.MeshStandardMaterial({ map: createLogbookTexture(), roughness: 0.85 })
  );
  bookPages.position.y = 0.015;
  logbookGroup.add(bookPages);
  scene.add(logbookGroup);
  registerInteractable(logbookGroup, 'logbook', "Captain's Logbook (1847)", 'Read');

  // Slide-out Locked Desk Drawer (animated 3D)
  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(0, 0.66, 0.83);
  const drawerBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.13, 0.55), mahoganyMat);
  drawerBox.position.z = 0.25;
  drawerGroup.add(drawerBox);
  const drawerFace = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.04), darkOakMat);
  drawerGroup.add(drawerFace);
  const drawerPull = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 10, 16, Math.PI), brassMat);
  drawerPull.position.set(0, 0, -0.03);
  drawerPull.rotation.x = Math.PI;
  drawerGroup.add(drawerPull);
  const keyhole = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), brassMat);
  keyhole.position.set(0, 0.032, -0.022);
  keyhole.rotation.y = Math.PI;
  drawerGroup.add(keyhole);

  const spyglassMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.035, 0.34, 14), brassMat);
  spyglassMesh.rotation.z = Math.PI / 2;
  spyglassMesh.position.set(0, 0.03, 0.22);
  spyglassMesh.name = 'drawerSpyglass';
  drawerGroup.add(spyglassMesh);
  scene.add(drawerGroup);
  animated.drawerGroup = drawerGroup;
  registerInteractable(drawerGroup, 'desk_drawer', 'Locked Desk Drawer', 'Open');

  // Wooden Captain's Chair (Blender chair.glb)
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0.1, 0, 2.25);
  chairGroup.rotation.y = 0.22;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.52), mahoganyMat);
  seat.position.y = 0.46;
  chairGroup.add(seat);
  tagProcedural(chairGroup);
  scene.add(chairGroup);
  addCollider(-0.35, 0.55, 1.9, 2.65);
  tryLoadCustomModel('chair', chairGroup);

  // --- B. MAHOGANY BOOKSHELF (West Wall) ---
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-W / 2 + 0.34, 0, -0.5);
  shelfGroup.rotation.y = Math.PI / 2;
  const shelfBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 0.46), darkOakMat);
  shelfBody.position.y = 1.175;
  shelfGroup.add(shelfBody);
  tagProcedural(shelfGroup);

  const keyRevealGroup = new THREE.Group();
  keyRevealGroup.position.set(0, 0.92, 0.18);
  keyRevealGroup.visible = false;
  const keyShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), brassMat);
  keyShaft.rotation.z = Math.PI / 2;
  keyRevealGroup.add(keyShaft);
  const keyBow = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 8, 14), brassMat);
  keyBow.position.x = -0.09;
  keyRevealGroup.add(keyBow);
  shelfGroup.add(keyRevealGroup);
  animated.bookshelfKeyGroup = keyRevealGroup;

  scene.add(shelfGroup);
  registerInteractable(shelfGroup, 'bookshelf', "Captain's Bookshelf", 'Inspect Volumes');
  addCollider(-W / 2, -W / 2 + 0.72, -1.48, 0.48);
  tryLoadCustomModel('bookshelf', shelfGroup, { interactables });

  // --- C. NAVIGATION CHART TABLE (East Wall) ---
  const chartTableGroup = new THREE.Group();
  chartTableGroup.position.set(W / 2 - 0.62, 0, 0.9);
  chartTableGroup.rotation.y = -Math.PI / 2;
  const ctTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.88), mahoganyMat);
  ctTop.position.y = 0.86;
  chartTableGroup.add(ctTop);
  tagProcedural(chartTableGroup);

  // High-res 1847 Nautical Sea Chart unrolled across the Blender chart table
  const seaChartMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 0.74),
    new THREE.MeshStandardMaterial({ map: createSeaChartTexture(), roughness: 0.86 })
  );
  seaChartMesh.rotation.x = -Math.PI / 2;
  seaChartMesh.position.set(-0.05, 0.888, 0);
  seaChartMesh.receiveShadow = true;
  chartTableGroup.add(seaChartMesh);

  scene.add(chartTableGroup);
  registerInteractable(chartTableGroup, 'chart_table', '1847 Nautical Sea Chart', 'Examine Chart');
  addCollider(W / 2 - 1.22, W / 2, -0.02, 1.82);
  tryLoadCustomModel('chart_table', chartTableGroup, { interactables });

  // --- D. WALL-MOUNTED BRASS COMBINATION SAFE (East Wall) ---
  const safeGroup = new THREE.Group();
  safeGroup.position.set(W / 2 - 0.28, 1.52, -0.85);
  safeGroup.rotation.y = -Math.PI / 2;
  const safeFallback = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.42), ironMat);
  safeGroup.add(safeFallback);
  tagProcedural(safeGroup);
  scene.add(safeGroup);
  registerInteractable(safeGroup, 'brass_safe', 'Brass Combination Safe', 'Unlock Dial');
  tryLoadCustomModel('brass_safe', safeGroup, {
    interactables,
    onLoaded: (model) => {
      const doorPivot = model.getObjectByName('SafeDoorPivot');
      if (doorPivot) animated.safeDoorPivot = doorPivot;
      const scrollNode = model.getObjectByName('SafeScrollNode');
      if (scrollNode) animated.safeScrollMesh = scrollNode;
    }
  });

  // --- E. CAPTAIN'S SEA CHEST (North-East Corner) ---
  const chestGroup = new THREE.Group();
  chestGroup.position.set(2.35, 0, -2.75);
  chestGroup.rotation.y = -0.38;
  const chestFallback = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.65, 0.64), darkOakMat);
  chestFallback.position.y = 0.325;
  chestGroup.add(chestFallback);
  tagProcedural(chestGroup);
  scene.add(chestGroup);
  registerInteractable(chestGroup, 'sea_chest', "Captain's Sea Chest", 'Examine Lock');
  addCollider(1.65, 3.05, -3.28, -2.22);
  tryLoadCustomModel('sea_chest', chestGroup, {
    interactables,
    onLoaded: (model) => {
      const lidPivot = model.getObjectByName('ChestLidPivot');
      if (lidPivot) animated.chestLidPivot = lidPivot;
      const keyNode = model.getObjectByName('ChestKeyNode');
      if (keyNode) animated.chestKeyMesh = keyNode;
    }
  });

  // --- F. HEAVY OAK BULKHEAD CABIN DOOR (North Wall Exit) ---
  const doorFrameGroup = new THREE.Group();
  doorFrameGroup.position.set(0, 0, -D / 2 + 0.04);
  const doorFallback = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.11), mahoganyMat);
  doorFallback.position.set(0, doorH / 2, 0);
  doorFrameGroup.add(doorFallback);
  tagProcedural(doorFrameGroup);
  scene.add(doorFrameGroup);
  registerInteractable(doorFrameGroup, 'cabin_door', 'Heavy Oak Bulkhead Door', 'Unlock & Escape');
  tryLoadCustomModel('cabin_door', doorFrameGroup, {
    interactables,
    interact: {
      interactId: 'cabin_door',
      interactLabel: 'Heavy Oak Bulkhead Door',
      actionHint: 'Unlock & Escape'
    },
    onLoaded: (model) => {
      const leafPivot = model.getObjectByName('DoorLeafPivot');
      if (leafPivot) animated.cabinDoorPivot = leafPivot;
    }
  });

  // =========================================================
  // 4. ATMOSPHERIC 1800s DETAILS (Globe, Painting, Bunk, Porthole, Sconces, Rope)
  // =========================================================

  // Antique Terrestrial Floor Globe (Blender globe.glb + high-res antique map)
  const globeGroup = new THREE.Group();
  globeGroup.position.set(-2.55, 0, 2.55);
  const globeTexture = createGlobeTexture();
  const gFallback = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 20, 16),
    new THREE.MeshStandardMaterial({ map: globeTexture, roughness: 0.45 })
  );
  gFallback.position.y = 1.08;
  globeGroup.add(gFallback);
  animated.globeSphere = gFallback;
  tagProcedural(globeGroup);
  scene.add(globeGroup);
  registerInteractable(globeGroup, 'globe', 'Antique Terrestrial Globe', 'Spin Globe');
  addCollider(-3.0, -2.1, 2.1, 3.0);
  tryLoadCustomModel('globe', globeGroup, {
    interactables,
    onLoaded: (model) => {
      const sphere = model.getObjectByName('GlobeSphere');
      if (sphere && sphere.isMesh) {
        sphere.material = new THREE.MeshStandardMaterial({
          map: globeTexture,
          roughness: 0.42,
          metalness: 0.08
        });
        animated.globeSphere = sphere;
      }
    }
  });

  // Ornate Gilded Framed Oil Painting of HMS Meridian (West Wall)
  const paintingGroup = new THREE.Group();
  paintingGroup.position.set(-W / 2 + 0.06, 1.82, 1.75);
  paintingGroup.rotation.y = Math.PI / 2;
  const pOuterFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.12, 0.08), brassMat);
  pOuterFrame.castShadow = true;
  paintingGroup.add(pOuterFrame);
  const pInnerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.98, 0.09), darkOakMat);
  paintingGroup.add(pInnerFrame);
  const pCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 0.88),
    new THREE.MeshStandardMaterial({ map: createShipPaintingTexture(), roughness: 0.62 })
  );
  pCanvas.position.z = 0.048;
  paintingGroup.add(pCanvas);
  // Brass museum picture lamp above frame
  const picLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), brassMat);
  picLamp.rotation.z = Math.PI / 2;
  picLamp.position.set(0, 0.62, 0.16);
  paintingGroup.add(picLamp);
  scene.add(paintingGroup);
  registerInteractable(paintingGroup, 'painting', 'Oil Painting of HMS Meridian', 'Admire');

  // Brass Ship's Porthole on West Wall above the Bunk
  const portholeGroup = new THREE.Group();
  portholeGroup.position.set(-W / 2 + 0.05, 1.78, -2.75);
  portholeGroup.rotation.y = Math.PI / 2;
  const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 14, 28), brassMat);
  portholeGroup.add(portRing);
  const portGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 24),
    new THREE.MeshStandardMaterial({ color: '#142a42', emissive: '#10263d', emissiveIntensity: 0.65, roughness: 0.12, metalness: 0.3 })
  );
  portGlass.position.z = 0.01;
  portholeGroup.add(portGlass);
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), brassMat);
    bolt.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.05);
    portholeGroup.add(bolt);
  }
  scene.add(portholeGroup);

  // Brass Ship's Barometer on East Wall (beside door)
  const baroGroup = new THREE.Group();
  baroGroup.position.set(1.55, 1.82, -D / 2 + 0.05);
  const baroRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 12, 24), brassMat);
  baroGroup.add(baroRim);
  const baroFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 20),
    new THREE.MeshStandardMaterial({ color: '#ebdcb8', roughness: 0.6 })
  );
  baroFace.position.z = 0.01;
  baroGroup.add(baroFace);
  const baroHand = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.12, 0.01), ironMat);
  baroHand.position.set(0.02, 0.03, 0.022);
  baroHand.rotation.z = -0.65;
  baroGroup.add(baroHand);
  scene.add(baroGroup);

  // Captain's Oak Bunk with Velvet Blanket & Bolster Pillow
  const bunkGroup = new THREE.Group();
  bunkGroup.position.set(-2.45, 0, -2.85);
  const bunkFrame = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.54, 1.18), darkOakMat);
  bunkFrame.position.y = 0.27;
  bunkGroup.add(bunkFrame);
  // Headboard & Footboard posts
  [-1.04, 1.04].forEach((bx) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 1.18), mahoganyMat);
    board.position.set(bx, 0.48, 0);
    bunkGroup.add(board);
  });
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 0.18, 1.04),
    new THREE.MeshStandardMaterial({ color: '#d8c9a8', roughness: 0.94 })
  );
  mattress.position.y = 0.58;
  bunkGroup.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.21, 1.07), velvetCrimsonMat);
  blanket.position.set(0.30, 0.59, 0);
  bunkGroup.add(blanket);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.40, 0.16, 0.68),
    new THREE.MeshStandardMaterial({ color: '#efe6d0', roughness: 0.9 })
  );
  pillow.position.set(-0.70, 0.72, 0);
  bunkGroup.add(pillow);
  tagProcedural(bunkGroup);
  bunkGroup.traverse((c) => {
    c.userData.proceduralVisual = false;
  });
  scene.add(bunkGroup);
  addCollider(-3.6, -1.3, -3.6, -2.18);

  // Decorative Ship's Wheel above North Door (Blender ship_wheel.glb)
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 2.75, -D / 2 + 0.14);
  const wheelFallback = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.032, 10, 24), mahoganyMat);
  wheelGroup.add(wheelFallback);
  tagProcedural(wheelGroup);
  scene.add(wheelGroup);
  tryLoadCustomModel('ship_wheel', wheelGroup);

  // Oak Rum Barrel & Coiled Ship's Hemp Rope (South-East Corner)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.78, 18), darkOakMat);
  barrel.position.set(2.95, 0.39, 2.95);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  scene.add(barrel);
  [0.16, 0.39, 0.62].forEach((hy) => {
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.292, 0.292, 0.04, 18), ironMat);
    hoop.position.set(2.95, hy, 2.95);
    scene.add(hoop);
  });
  // Coiled Hemp Rope next to barrel
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#9b7d4e',
    normalMap: pbr.wood.normalMap,
    roughness: 0.95
  });
  for (let r = 0; r < 3; r++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22 - r * 0.025, 0.032, 10, 22), ropeMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(2.35, 0.035 + r * 0.052, 3.05);
    coil.castShadow = true;
    scene.add(coil);
  }
  addCollider(2.5, 3.45, 2.5, 3.45);

  // =========================================================
  // 5. HANGING BRASS LANTERNS, WALL SCONCES, LIGHTING & DUST
  // =========================================================
  function createHangingLantern(x, z, phase) {
    const pivot = new THREE.Group();
    pivot.position.set(x, H - 0.16, z);

    const fallbackCage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.085, 0.22, 10),
      new THREE.MeshBasicMaterial({ color: '#ffd88a', transparent: true, opacity: 0.78 })
    );
    fallbackCage.position.y = -0.62;
    pivot.add(fallbackCage);
    tagProcedural(pivot);

    // Rich warm oil-lantern point light + volumetric additive halo
    const light = new THREE.PointLight('#ff9d3b', 4.8, 11.5, 1.45);
    light.position.y = -0.58;
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.bias = -0.0015;
    pivot.add(light);

    addGlowSprite(pivot, new THREE.Vector3(0, -0.58, 0), 0.92, warmGlowTex, 0.68);

    scene.add(pivot);
    tryLoadCustomModel('lantern', pivot, { castShadow: false });
    animated.lanterns.push({ pivot, phase });
    animated.lanternLights.push({ light, baseIntensity: 4.8, phase });
  }

  createHangingLantern(0, -1.15, 0.0);
  createHangingLantern(1.45, 1.55, 2.1);

  // Brass Wall Candle Sconces (adds warm bounce light & 1800s depth on walls!)
  function createWallSconce(x, y, z, rotY, phase) {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    sg.rotation.y = rotY;

    const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 16), brassMat);
    backplate.rotation.x = Math.PI / 2;
    sg.add(backplate);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), brassMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, -0.02, 0.08);
    sg.add(arm);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.03, 12), brassMat);
    cup.position.set(0, 0.0, 0.16);
    sg.add(cup);

    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.022, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: '#f2e6c9', roughness: 0.75 })
    );
    wax.position.set(0, 0.085, 0.16);
    sg.add(wax);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.016, 0.055, 10),
      new THREE.MeshBasicMaterial({ color: '#ffd97d', toneMapped: false })
    );
    flame.position.set(0, 0.18, 0.16);
    sg.add(flame);
    animated.candleFlames.push({ mesh: flame, phase });

    addGlowSprite(sg, new THREE.Vector3(0, 0.18, 0.16), 0.42, warmGlowTex, 0.65);

    const sconceLight = new THREE.PointLight('#ff9838', 1.45, 4.5, 1.7);
    sconceLight.position.set(0, 0.22, 0.26);
    sg.add(sconceLight);
    animated.lanternLights.push({ light: sconceLight, baseIntensity: 1.45, phase });

    scene.add(sg);
  }

  createWallSconce(-W / 2 + 0.03, 1.92, -1.72, Math.PI / 2, 1.3);
  createWallSconce(W / 2 - 0.03, 1.92, -2.05, -Math.PI / 2, 3.4);
  createWallSconce(-1.55, 1.92, -D / 2 + 0.03, 0, 5.1);

  // Moody Chiaroscuro Fill: subtle warm bounce + crisp cool silver-blue moonlight from Stern Windows
  const hemiLight = new THREE.HemisphereLight('#6f5844', '#160e08', 0.65);
  scene.add(hemiLight);

  const sternMoonLight = new THREE.DirectionalLight('#7eaee6', 1.45);
  sternMoonLight.position.set(-1.5, 4.4, 9.5);
  sternMoonLight.target.position.set(0, 0.3, -1.0);
  sternMoonLight.castShadow = true;
  sternMoonLight.shadow.mapSize.set(1024, 1024);
  sternMoonLight.shadow.camera.near = 1;
  sternMoonLight.shadow.camera.far = 22;
  sternMoonLight.shadow.camera.left = -5;
  sternMoonLight.shadow.camera.right = 5;
  sternMoonLight.shadow.camera.top = 5;
  sternMoonLight.shadow.camera.bottom = -2;
  sternMoonLight.shadow.bias = -0.001;
  scene.add(sternMoonLight);
  scene.add(sternMoonLight.target);

  // Stormy Lightning Flash
  const lightningLight = new THREE.PointLight('#c6e0ff', 0, 32);
  lightningLight.position.set(0, 3.4, 6.8);
  scene.add(lightningLight);
  animated.lightningLight = lightningLight;

  // Drifting Golden Dust Motes in Warm Lamplight
  const dustCount = 170;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * (W - 0.8);
    dustPositions[i * 3 + 1] = 0.4 + Math.random() * (H - 0.7);
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * (D - 0.8);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: '#ffe0a3',
    size: 0.026,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);
  animated.dustPoints = dustPoints;

  return {
    scene,
    interactables,
    colliders,
    bounds: { minX: -W / 2 + 0.55, maxX: W / 2 - 0.55, minZ: -D / 2 + 0.55, maxZ: D / 2 - 0.78 },
    animated
  };
}
