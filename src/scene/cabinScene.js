import * as THREE from 'three';
import {
  createWoodPlankTextures,
  createWallPanelTextures,
  createRugTexture,
  createSeaChartTexture,
  createLogbookTexture,
  createShipPaintingTexture,
  createGlobeTexture
} from './textures.js';
import { tryLoadCustomModel } from '../assets/modelLoader.js';

/**
 * Builds the 1800s Sea Captain's Cabin (HMS Meridian, 1847).
 * Coordinate convention:
 * - X: -3.7 (West / Port) to +3.7 (East / Starboard)
 * - Y: 0 (Floor) to 3.2 (Ceiling)
 * - Z: -3.9 (North / Bulkhead Exit Door) to +3.9 (South / Stern Gallery Windows)
 */
export function buildCabinScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060c14');
  scene.fog = new THREE.FogExp2('#0c0a09', 0.055);

  const interactables = [];
  const colliders = []; // { minX, maxX, minZ, maxZ }
  const animated = {
    lanterns: [],
    lanternLights: [],
    dustPoints: null,
    oceanMesh: null,
    lighthouseBeam: null,
    lightningLight: null,
    // Interactive animated parts:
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

  // Shared materials
  const floorTex = createWoodPlankTextures('#4a2f1c', '#1e1007', 8);
  floorTex.map.repeat.set(4, 4);
  floorTex.bumpMap.repeat.set(4, 4);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.78,
    metalness: 0.06
  });

  const ceilingTex = createWoodPlankTextures('#321d10', '#160b05', 6);
  ceilingTex.map.repeat.set(3, 3);
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: ceilingTex.map,
    roughness: 0.88,
    metalness: 0.04
  });

  const wallTex = createWallPanelTextures();
  wallTex.map.repeat.set(3, 1);
  wallTex.bumpMap.repeat.set(3, 1);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.72,
    metalness: 0.06
  });

  const darkOakMat = new THREE.MeshStandardMaterial({
    color: '#2c180c',
    roughness: 0.72,
    metalness: 0.08
  });

  const mahoganyMat = new THREE.MeshStandardMaterial({
    color: '#4e2414',
    roughness: 0.45,
    metalness: 0.12
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#cfa047',
    roughness: 0.3,
    metalness: 0.85
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#2b2d30',
    roughness: 0.55,
    metalness: 0.75
  });

  const leatherGreenMat = new THREE.MeshStandardMaterial({
    color: '#1f3b2b',
    roughness: 0.65,
    metalness: 0.05
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#8fb4cf',
    transparent: true,
    opacity: 0.24,
    roughness: 0.18,
    metalness: 0.1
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

  // =========================================================
  // 1. CABIN ARCHITECTURE (Floor, Ceiling, Walls, Deck Beams)
  // =========================================================
  const W = 7.4;
  const H = 3.2;
  const D = 7.8;

  // Floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  scene.add(ceiling);

  // Victorian Persian Rug under the desk
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.5),
    new THREE.MeshStandardMaterial({ map: createRugTexture(), roughness: 0.92 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.006, 0.4);
  rug.receiveShadow = true;
  scene.add(rug);

  // West Wall (X = -W/2)
  const westWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  westWall.position.set(-W / 2, H / 2, 0);
  westWall.rotation.y = Math.PI / 2;
  westWall.receiveShadow = true;
  scene.add(westWall);

  // East Wall (X = +W/2)
  const eastWall = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  eastWall.position.set(W / 2, H / 2, 0);
  eastWall.rotation.y = -Math.PI / 2;
  eastWall.receiveShadow = true;
  scene.add(eastWall);

  // North Wall (Bulkhead around the Exit Door at X=0, Z=-D/2)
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

  // South / Stern Gallery Wall (Z = +D/2) with 3 mullioned windows
  const sternLower = new THREE.Mesh(new THREE.BoxGeometry(W, 1.05, 0.22), darkOakMat);
  sternLower.position.set(0, 0.525, D / 2);
  sternLower.receiveShadow = true;
  scene.add(sternLower);

  const sternUpper = new THREE.Mesh(new THREE.BoxGeometry(W, 0.65, 0.22), darkOakMat);
  sternUpper.position.set(0, H - 0.325, D / 2);
  scene.add(sternUpper);

  // Stern window pillars & mullions
  const pillarXs = [-W / 2 + 0.35, -1.35, 1.35, W / 2 - 0.35];
  pillarXs.forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.26), darkOakMat);
    pillar.position.set(px, 1.82, D / 2);
    pillar.castShadow = true;
    scene.add(pillar);
  });

  // Stern window glass & lattice bars (interactable!)
  const sternWindowGroup = new THREE.Group();
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.2, 1.5), glassMat);
  winPane.position.set(0, 1.82, D / 2 - 0.04);
  winPane.rotation.y = Math.PI;
  sternWindowGroup.add(winPane);

  // Decorative brass/wood muntins across stern gallery glass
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

  // Overhead Oak Deck Beams + Curved Hull Knees
  for (let bz = -3.0; bz <= 3.0; bz += 1.5) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W, 0.22, 0.24), darkOakMat);
    beam.position.set(0, H - 0.11, bz);
    beam.castShadow = true;
    scene.add(beam);

    // Side vertical ribs / knees
    [-W / 2 + 0.12, W / 2 - 0.12].forEach((rx) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.2), darkOakMat);
      rib.position.set(rx, H / 2, bz);
      rib.castShadow = true;
      scene.add(rib);
    });
  }

  // Baseboards along walls
  const baseboardW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, D), darkOakMat);
  baseboardW.position.set(-W / 2 + 0.04, 0.08, 0);
  scene.add(baseboardW);
  const baseboardE = baseboardW.clone();
  baseboardE.position.x = W / 2 - 0.04;
  scene.add(baseboardE);

  // =========================================================
  // 2. EXTERIOR STORMY OCEAN & DISTANT LIGHTHOUSE (Aft View)
  // =========================================================
  const oceanGeo = new THREE.PlaneGeometry(70, 50, 28, 22);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#0c2236',
    roughness: 0.28,
    metalness: 0.35,
    flatShading: true
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.6, 26);
  scene.add(ocean);
  animated.oceanMesh = ocean;

  // Distant Moon
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#dde8f5' })
  );
  moon.position.set(-7, 9.5, 36);
  scene.add(moon);

  // Distant Lighthouse Rock & Tower visible through stern windows
  const lhGroup = new THREE.Group();
  lhGroup.position.set(3.2, -0.4, 24);
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.6, 1),
    new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.95 })
  );
  rock.scale.set(1.6, 0.8, 1.1);
  lhGroup.add(rock);

  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.72, 4.4, 12),
    new THREE.MeshStandardMaterial({ color: '#b7b3a8', roughness: 0.85 })
  );
  tower.position.y = 2.8;
  lhGroup.add(tower);

  const beaconGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.6, 10),
    new THREE.MeshBasicMaterial({ color: '#ffe596' })
  );
  beaconGlass.position.y = 5.1;
  lhGroup.add(beaconGlass);

  // Sweeping light cone
  const beamGeo = new THREE.ConeGeometry(2.2, 16, 16, 1, true);
  beamGeo.translate(0, -8, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffe49e',
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 5.1;
  const beamCone = new THREE.Mesh(beamGeo, beamMat);
  beamPivot.add(beamCone);
  lhGroup.add(beamPivot);
  scene.add(lhGroup);
  animated.lighthouseBeam = beamPivot;

  // Outside deck hallway beyond North bulkhead door (visible on escape!)
  const deckOutside = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 3.2, 4.5),
    new THREE.MeshStandardMaterial({ color: '#0d1929', side: THREE.BackSide, roughness: 0.9 })
  );
  deckOutside.position.set(0, 1.6, -D / 2 - 2.25);
  scene.add(deckOutside);

  const moonDeckLight = new THREE.PointLight('#7ea8d8', 2.4, 8);
  moonDeckLight.position.set(0, 2.5, -D / 2 - 1.5);
  scene.add(moonDeckLight);

  // =========================================================
  // 3. INTERACTIVE FURNITURE & 1800s PROPS
  // =========================================================

  // --- A. CAPTAIN'S MAHOGANY DESK (Center-Aft) ---
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, 1.25);

  // Desk top + green leather blotter
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.95), mahoganyMat);
  deskTop.position.y = 0.78;
  deskGroup.add(deskTop);

  const blotter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.015, 0.62), leatherGreenMat);
  blotter.position.set(0, 0.825, 0.02);
  deskGroup.add(blotter);

  // Left & right desk pedestals
  const pedL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.84), mahoganyMat);
  pedL.position.set(-0.66, 0.37, 0);
  deskGroup.add(pedL);

  const pedR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.84), mahoganyMat);
  pedR.position.set(0.66, 0.37, 0);
  deskGroup.add(pedR);

  // Back modesty panel
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.62, 0.05), darkOakMat);
  backPanel.position.set(0, 0.42, 0.36);
  deskGroup.add(backPanel);

  // Brass Oil Desk Lamp (on desk left)
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.06, 16), brassMat);
  lampBase.position.set(-0.68, 0.85, 0.22);
  deskGroup.add(lampBase);
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 16), brassMat);
  lampBody.position.set(-0.68, 0.95, 0.22);
  deskGroup.add(lampBody);
  const lampFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 10, 10),
    new THREE.MeshBasicMaterial({ color: '#ffd984' })
  );
  lampFlame.position.set(-0.68, 1.09, 0.22);
  deskGroup.add(lampFlame);
  const lampChimney = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.2, 14), glassMat);
  lampChimney.position.set(-0.68, 1.11, 0.22);
  deskGroup.add(lampChimney);

  const deskLampLight = new THREE.PointLight('#ffaa4c', 2.2, 5.2, 1.6);
  deskLampLight.position.set(-0.68, 1.24, 0.22);
  deskLampLight.castShadow = true;
  deskLampLight.shadow.mapSize.set(512, 512);
  deskGroup.add(deskLampLight);
  animated.lanternLights.push({ light: deskLampLight, baseIntensity: 2.2, phase: 0.7 });

  // Inkwell & Quill
  const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.06, 10), ironMat);
  inkwell.position.set(0.56, 0.85, 0.18);
  deskGroup.add(inkwell);

  tagProcedural(deskGroup);
  // Keep desk lamp light outside procedural visibility toggle
  deskLampLight.userData.proceduralVisual = false;
  scene.add(deskGroup);
  addCollider(-1.12, 1.12, 0.62, 1.9);
  tryLoadCustomModel('desk', deskGroup, { interactables });

  // Open 1847 Captain's Logbook (Interactable on Desk!)
  const logbookGroup = new THREE.Group();
  logbookGroup.position.set(0.02, 0.84, 1.25);
  logbookGroup.rotation.y = -0.1;
  const bookCover = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.025, 0.3),
    new THREE.MeshStandardMaterial({ color: '#4c1b12', roughness: 0.6 })
  );
  logbookGroup.add(bookCover);
  const bookPages = new THREE.Mesh(
    new THREE.BoxGeometry(0.39, 0.02, 0.27),
    new THREE.MeshStandardMaterial({ map: createLogbookTexture(), roughness: 0.85 })
  );
  bookPages.position.y = 0.015;
  logbookGroup.add(bookPages);
  scene.add(logbookGroup);
  registerInteractable(logbookGroup, 'logbook', "Captain's Logbook (1847)", 'Read');

  // Slide-out Locked Desk Drawer (center-front of desk, facing North -Z)
  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(0, 0.66, 0.83);
  const drawerBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.13, 0.55), mahoganyMat);
  drawerBox.position.z = 0.25;
  drawerGroup.add(drawerBox);
  const drawerFace = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.04), darkOakMat);
  drawerGroup.add(drawerFace);
  const drawerPull = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 8, 14, Math.PI), brassMat);
  drawerPull.position.set(0, 0, -0.03);
  drawerPull.rotation.x = Math.PI;
  drawerGroup.add(drawerPull);
  const keyhole = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), brassMat);
  keyhole.position.set(0, 0.03, -0.022);
  keyhole.rotation.y = Math.PI;
  drawerGroup.add(keyhole);

  // Brass Spyglass resting inside drawer (visible once opened)
  const spyglassMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.035, 0.34, 14), brassMat);
  spyglassMesh.rotation.z = Math.PI / 2;
  spyglassMesh.position.set(0, 0.03, 0.22);
  spyglassMesh.name = 'drawerSpyglass';
  drawerGroup.add(spyglassMesh);

  scene.add(drawerGroup);
  animated.drawerGroup = drawerGroup;
  registerInteractable(drawerGroup, 'desk_drawer', 'Locked Desk Drawer', 'Open');

  // Wooden Captain's Chair (behind desk, near stern window)
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0.1, 0, 2.25);
  chairGroup.rotation.y = 0.22;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.52), mahoganyMat);
  seat.position.y = 0.46;
  chairGroup.add(seat);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.06), mahoganyMat);
  chairBack.position.set(0, 0.78, 0.23);
  chairGroup.add(chairBack);
  [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22]
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.46, 8), darkOakMat);
    leg.position.set(lx, 0.23, lz);
    chairGroup.add(leg);
  });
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

  // Recessed interior dark cavity
  const shelfRecess = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 2.05, 0.06),
    new THREE.MeshStandardMaterial({ color: '#140a05', roughness: 0.95 })
  );
  shelfRecess.position.set(0, 1.18, 0.21);
  shelfGroup.add(shelfRecess);

  // 4 horizontal shelves + decorative leather books
  const bookColors = ['#6e1d16', '#1e3a2f', '#1c2b47', '#5a3a18', '#4d1b32', '#3a2b1d'];
  [0.35, 0.85, 1.35, 1.85].forEach((sy, rowIdx) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.05, 0.44), mahoganyMat);
    plank.position.set(0, sy, 0.04);
    shelfGroup.add(plank);

    // Populate shelf with books
    let bx = -0.68;
    for (let b = 0; b < 11; b++) {
      const bw = 0.08 + (b % 3) * 0.022;
      const bh = 0.28 + ((b + rowIdx) % 3) * 0.05;
      const isExpeditionRow = rowIdx === 2 && b >= 2 && b <= 6;
      const color = isExpeditionRow
        ? ['#7a1f16', '#193b2d', '#1c2c4a', '#5e3c16', '#4a1b34'][b - 2]
        : bookColors[(b + rowIdx * 2) % bookColors.length];
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.26),
        new THREE.MeshStandardMaterial({ color, roughness: 0.65 })
      );
      book.position.set(bx + bw / 2, sy + 0.025 + bh / 2, 0.13);
      if (isExpeditionRow) {
        // Gold embossed spine band
        const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.004, 0.03, 0.265), brassMat);
        band.position.y = 0.07;
        book.add(band);
        animated.bookshelfBooks.push(book);
      }
      shelfGroup.add(book);
      bx += bw + 0.018;
      if (bx > 0.64) break;
    }
  });

  // Hidden brass key that slides forward on shelf when Puzzle 1 is solved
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

  tagProcedural(shelfGroup);
  // Keep the animated reveal key visible even after Blender bookshelf loads
  keyRevealGroup.traverse((c) => {
    c.userData.proceduralVisual = false;
  });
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

  [
    [-0.7, -0.35],
    [0.7, -0.35],
    [-0.7, 0.35],
    [0.7, 0.35]
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.08), darkOakMat);
    leg.position.set(lx, 0.43, lz);
    chartTableGroup.add(leg);
  });

  // Unrolled 1847 Sea Chart on top of table
  const seaChartMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 0.74),
    new THREE.MeshStandardMaterial({ map: createSeaChartTexture(), roughness: 0.88 })
  );
  seaChartMesh.rotation.x = -Math.PI / 2;
  seaChartMesh.position.set(-0.05, 0.902, 0);
  chartTableGroup.add(seaChartMesh);

  // Brass compass weight & rolled chart tube
  const compassDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.03, 18), brassMat);
  compassDisk.position.set(0.56, 0.915, 0.22);
  chartTableGroup.add(compassDisk);

  const rolledChart = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.56, 12),
    new THREE.MeshStandardMaterial({ color: '#dec798', roughness: 0.85 })
  );
  rolledChart.rotation.z = Math.PI / 2;
  rolledChart.position.set(0.32, 0.93, -0.3);
  chartTableGroup.add(rolledChart);

  tagProcedural(chartTableGroup);
  // Keep the high-res canvas Sea Chart plane resting on top of the Blender table
  seaChartMesh.userData.proceduralVisual = false;
  seaChartMesh.position.y = 0.888;
  scene.add(chartTableGroup);
  registerInteractable(chartTableGroup, 'chart_table', '1847 Nautical Sea Chart', 'Examine Chart');
  addCollider(W / 2 - 1.22, W / 2, -0.02, 1.82);
  tryLoadCustomModel('chart_table', chartTableGroup, { interactables });

  // --- D. WALL-MOUNTED BRASS CHRONOMETER SAFE (East Wall, North of Chart Table) ---
  const safeGroup = new THREE.Group();
  safeGroup.position.set(W / 2 - 0.28, 1.52, -0.85);
  safeGroup.rotation.y = -Math.PI / 2;

  // Heavy iron/brass wall box
  const safeBox = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.42), ironMat);
  safeGroup.add(safeBox);

  // Interior recess
  const safeInterior = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.5, 0.34),
    new THREE.MeshStandardMaterial({ color: '#14100d', roughness: 0.9 })
  );
  safeInterior.position.z = 0.05;
  safeGroup.add(safeInterior);

  // Rolled Torn Chart Corner sitting inside the safe
  const safeScroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: '#ebd6a7', roughness: 0.85 })
  );
  safeScroll.rotation.z = Math.PI / 2;
  safeScroll.position.set(0, -0.14, 0.06);
  safeGroup.add(safeScroll);
  animated.safeScrollMesh = safeScroll;

  // Hinged Brass-Trimmed Safe Door
  const safeDoorPivot = new THREE.Group();
  safeDoorPivot.position.set(-0.31, 0, 0.21);
  const safeDoor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.05), ironMat);
  safeDoor.position.x = 0.31;
  safeDoorPivot.add(safeDoor);

  const brassFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.5, 0.06), brassMat);
  brassFrame.position.x = 0.31;
  safeDoorPivot.add(brassFrame);

  const innerFace = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.065), ironMat);
  innerFace.position.x = 0.31;
  safeDoorPivot.add(innerFace);

  // 3 Brass Dials on Safe Face
  [-0.14, 0, 0.14].forEach((dx) => {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.035, 16), brassMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.31 + dx, 0.04, 0.045);
    safeDoorPivot.add(dial);
  });

  // Brass Handle
  const safeHandle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 14), brassMat);
  safeHandle.position.set(0.48, -0.14, 0.055);
  safeDoorPivot.add(safeHandle);

  safeGroup.add(safeDoorPivot);
  animated.safeDoorPivot = safeDoorPivot;

  // Support shelf under safe
  const safeShelf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.48), darkOakMat);
  safeShelf.position.set(0, -0.35, 0.02);
  safeGroup.add(safeShelf);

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

  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.54, 0.64), darkOakMat);
  chestBody.position.y = 0.27;
  chestGroup.add(chestBody);

  // Brass banding straps on chest
  [-0.42, 0, 0.42].forEach((bx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.66), brassMat);
    strap.position.set(bx, 0.275, 0);
    chestGroup.add(strap);
  });

  // Decorative lockplate on front
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.03), brassMat);
  lockPlate.position.set(0, 0.46, 0.33);
  chestGroup.add(lockPlate);

  // Gold treasure & ornate Cabin Master Key resting inside chest
  const treasureGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.12, 0.5),
    new THREE.MeshStandardMaterial({ color: '#d4a135', roughness: 0.3, metalness: 0.85 })
  );
  treasureGlow.position.set(0, 0.36, 0);
  chestGroup.add(treasureGlow);

  const masterKeyGroup = new THREE.Group();
  masterKeyGroup.position.set(0, 0.48, 0.04);
  const mkShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 10), brassMat);
  mkShaft.rotation.z = Math.PI / 2;
  masterKeyGroup.add(mkShaft);
  const mkBow = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 10, 16), brassMat);
  mkBow.position.x = -0.14;
  masterKeyGroup.add(mkBow);
  const mkBit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.018), brassMat);
  mkBit.position.set(0.09, -0.03, 0);
  masterKeyGroup.add(mkBit);
  chestGroup.add(masterKeyGroup);
  animated.chestKeyMesh = masterKeyGroup;

  // Hinged Curved Chest Lid
  const chestLidPivot = new THREE.Group();
  chestLidPivot.position.set(0, 0.54, -0.32);
  const lidMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.12, 14, 1, false, 0, Math.PI),
    darkOakMat
  );
  lidMesh.rotation.z = Math.PI / 2;
  lidMesh.rotation.x = Math.PI / 2;
  lidMesh.position.set(0, 0, 0.32);
  chestLidPivot.add(lidMesh);

  [-0.42, 0, 0.42].forEach((bx) => {
    const lidBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.06, 14, 1, false, 0, Math.PI),
      brassMat
    );
    lidBand.rotation.z = Math.PI / 2;
    lidBand.rotation.x = Math.PI / 2;
    lidBand.position.set(bx, 0, 0.32);
    chestLidPivot.add(lidBand);
  });
  chestGroup.add(chestLidPivot);
  animated.chestLidPivot = chestLidPivot;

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

  // Heavy Timber Door Frame
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorH + 0.1, 0.18), darkOakMat);
  frameL.position.set(-doorW / 2 - 0.05, (doorH + 0.1) / 2, 0);
  doorFrameGroup.add(frameL);
  const frameR = frameL.clone();
  frameR.position.x = doorW / 2 + 0.05;
  doorFrameGroup.add(frameR);
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.24, 0.14, 0.18), darkOakMat);
  frameTop.position.set(0, doorH + 0.07, 0);
  doorFrameGroup.add(frameTop);

  // Pivoting Door Leaf
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW / 2, 0, 0);

  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.11), mahoganyMat);
  doorLeaf.position.set(doorW / 2, doorH / 2, 0);
  doorPivot.add(doorLeaf);

  // Wrought-iron strap hinges
  [0.5, 1.8].forEach((hy) => {
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.13), ironMat);
    hinge.position.set(0.35, hy, 0);
    doorPivot.add(hinge);
  });

  // Brass Deadbolt Plate & Ring Handle
  const doorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.04), brassMat);
  doorPlate.position.set(doorW - 0.18, 1.08, 0.06);
  doorPivot.add(doorPlate);

  const doorRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 10, 18), brassMat);
  doorRing.position.set(doorW - 0.18, 1.02, 0.095);
  doorPivot.add(doorRing);

  doorFrameGroup.add(doorPivot);
  animated.cabinDoorPivot = doorPivot;

  tagProcedural(doorFrameGroup);
  scene.add(doorFrameGroup);
  registerInteractable(doorPivot, 'cabin_door', 'Heavy Oak Bulkhead Door', 'Unlock & Escape');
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
  // 4. DECORATIVE 1800s PROPS (Atmosphere & Richness)
  // =========================================================

  // Antique Brass & Wood Floor Globe (South-West Corner)
  const globeGroup = new THREE.Group();
  globeGroup.position.set(-2.55, 0, 2.55);
  const gBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.08, 16), mahoganyMat);
  gBase.position.y = 0.04;
  globeGroup.add(gBase);
  const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.72, 12), mahoganyMat);
  gPost.position.y = 0.42;
  globeGroup.add(gPost);
  const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 10, 24), brassMat);
  gRing.position.y = 1.08;
  gRing.rotation.z = 0.35;
  globeGroup.add(gRing);
  const globeTexture = createGlobeTexture();
  const gSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 24, 18),
    new THREE.MeshStandardMaterial({ map: globeTexture, roughness: 0.55 })
  );
  gSphere.position.y = 1.08;
  gSphere.rotation.z = 0.35;
  globeGroup.add(gSphere);
  animated.globeSphere = gSphere;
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
          roughness: 0.45,
          metalness: 0.08
        });
        animated.globeSphere = sphere;
      }
    }
  });

  // Framed Oil Painting of HMS Meridian (West Wall, South of Bookshelf)
  const paintingGroup = new THREE.Group();
  paintingGroup.position.set(-W / 2 + 0.06, 1.78, 1.75);
  paintingGroup.rotation.y = Math.PI / 2;
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.04, 0.07), brassMat);
  paintingGroup.add(pFrame);
  const pCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 0.88),
    new THREE.MeshStandardMaterial({ map: createShipPaintingTexture(), roughness: 0.75 })
  );
  pCanvas.position.z = 0.038;
  paintingGroup.add(pCanvas);
  scene.add(paintingGroup);
  registerInteractable(paintingGroup, 'painting', 'Oil Painting of HMS Meridian', 'Admire');

  // Captain's Oak Bunk (North-West Corner)
  const bunkGroup = new THREE.Group();
  bunkGroup.position.set(-2.45, 0, -2.85);
  const bunkFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 1.15), darkOakMat);
  bunkFrame.position.y = 0.26;
  bunkGroup.add(bunkFrame);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, 0.18, 1.04),
    new THREE.MeshStandardMaterial({ color: '#d6c8a9', roughness: 0.92 })
  );
  mattress.position.y = 0.58;
  bunkGroup.add(mattress);
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.2, 1.06),
    new THREE.MeshStandardMaterial({ color: '#5c1f1a', roughness: 0.92 })
  );
  blanket.position.set(0.32, 0.59, 0);
  bunkGroup.add(blanket);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.14, 0.65),
    new THREE.MeshStandardMaterial({ color: '#ece3cc', roughness: 0.9 })
  );
  pillow.position.set(-0.72, 0.71, 0);
  bunkGroup.add(pillow);
  tagProcedural(bunkGroup);
  scene.add(bunkGroup);
  addCollider(-3.6, -1.3, -3.6, -2.18);

  // Decorative Ship's Wheel mounted above the North Door
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 2.75, -D / 2 + 0.12);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.032, 10, 24), mahoganyMat);
  wheelGroup.add(wheelRim);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 14), brassMat);
  wheelHub.rotation.x = Math.PI / 2;
  wheelGroup.add(wheelHub);
  for (let s = 0; s < 8; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.86, 8), mahoganyMat);
    spoke.rotation.z = (s * Math.PI) / 4;
    wheelGroup.add(spoke);
  }
  tagProcedural(wheelGroup);
  scene.add(wheelGroup);
  tryLoadCustomModel('ship_wheel', wheelGroup);

  // Oak Rum Barrel (South-East Corner)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.78, 16), darkOakMat);
  barrel.position.set(2.95, 0.39, 2.95);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  scene.add(barrel);
  [0.18, 0.6].forEach((hy) => {
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 16), ironMat);
    hoop.position.set(2.95, hy, 2.95);
    scene.add(hoop);
  });
  addCollider(2.5, 3.45, 2.5, 3.45);

  // =========================================================
  // 5. HANGING BRASS LANTERNS, LIGHTING & DUST MOTES
  // =========================================================
  function createHangingLantern(x, z, phase) {
    const pivot = new THREE.Group();
    pivot.position.set(x, H - 0.16, z);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 6), ironMat);
    chain.position.y = -0.22;
    pivot.add(chain);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 12), brassMat);
    cap.position.y = -0.46;
    pivot.add(cap);

    const cage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.085, 0.22, 10),
      new THREE.MeshBasicMaterial({ color: '#ffd88a', transparent: true, opacity: 0.78 })
    );
    cage.position.y = -0.62;
    pivot.add(cage);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.06, 12), brassMat);
    base.position.y = -0.75;
    pivot.add(base);

    tagProcedural(pivot);

    const light = new THREE.PointLight('#ffaa46', 4.6, 10.5, 1.45);
    light.position.y = -0.60;
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    light.shadow.bias = -0.002;
    pivot.add(light);

    scene.add(pivot);
    tryLoadCustomModel('lantern', pivot, { castShadow: false });
    animated.lanterns.push({ pivot, phase });
    animated.lanternLights.push({ light, baseIntensity: 4.6, phase });
  }

  createHangingLantern(0, -1.2, 0.0);
  createHangingLantern(1.45, 1.55, 2.1);

  // Warm ambient fill + cool stormy moonlight from the stern windows
  const hemiLight = new THREE.HemisphereLight('#785d46', '#21160e', 0.95);
  scene.add(hemiLight);

  const sternMoonLight = new THREE.DirectionalLight('#6b95c9', 0.9);
  sternMoonLight.position.set(0, 3.6, 8);
  sternMoonLight.target.position.set(0, 0.5, 0);
  scene.add(sternMoonLight);
  scene.add(sternMoonLight.target);

  // Lightning flash light (triggered periodically in main loop)
  const lightningLight = new THREE.PointLight('#b8d8ff', 0, 26);
  lightningLight.position.set(0, 3.2, 6.5);
  scene.add(lightningLight);
  animated.lightningLight = lightningLight;

  // Floating golden dust motes in the warm lamplight
  const dustCount = 140;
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
    size: 0.025,
    transparent: true,
    opacity: 0.45,
    depthWrite: false
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);
  animated.dustPoints = dustPoints;

  return {
    scene,
    interactables,
    colliders,
    bounds: { minX: -W / 2 + 0.55, maxX: W / 2 - 0.55, minZ: -D / 2 + 0.55, maxZ: D / 2 - 0.65 },
    animated
  };
}
