import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildCabinScene } from './scene/cabinScene.js';
import { SoundEngine } from './audio/soundEngine.js';
import {
  ITEMS,
  createInitialGameState,
  getContextualHint
} from './game/gameState.js';
import { openInteractionModal } from './game/puzzles.js';

// DOM Elements
const canvas = document.getElementById('game-canvas');
const startOverlay = document.getElementById('start-overlay');
const victoryOverlay = document.getElementById('victory-overlay');
const victoryStats = document.getElementById('victory-stats');
const modalOverlay = document.getElementById('modal-overlay');
const modalBody = document.getElementById('modal-body');
const btnStart = document.getElementById('btn-start');
const btnReplay = document.getElementById('btn-replay');
const btnModalClose = document.getElementById('btn-modal-close');
const hudTop = document.getElementById('hud-top');
const timerDisplay = document.getElementById('timer-display');
const btnHint = document.getElementById('btn-hint');
const btnSway = document.getElementById('btn-sway');
const btnAudio = document.getElementById('btn-audio');
const crosshair = document.getElementById('crosshair');
const interactPrompt = document.getElementById('interact-prompt');
const toastEl = document.getElementById('toast');
const inventoryBar = document.getElementById('inventory-bar');
const inventorySlots = document.getElementById('inventory-slots');
const controlsHelp = document.getElementById('controls-help');
const touchControls = document.getElementById('touch-controls');
const touchJoyBase = document.getElementById('touch-joy-base');
const touchJoyKnob = document.getElementById('touch-joy-knob');
const btnTouchInteract = document.getElementById('btn-touch-interact');

const isTouchDevice =
  'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;

// Update start screen instructions for touch devices
if (isTouchDevice) {
  const preview = document.querySelector('.controls-preview');
  if (preview) {
    preview.innerHTML = `
      <div><span>Left Thumbstick</span> Walk Around</div>
      <div><span>Drag Screen</span> Look Around</div>
      <div><span>Tap Object / Inspect</span> Solve Puzzles</div>
    `;
  }
}

// Renderer & Camera
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

// PBR environment reflections so Blender metallic brass, iron & varnished mahogany gleam realistically
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const cabinEnvTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
pmremGenerator.dispose();

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.08, 130);
const PLAYER_EYE_HEIGHT = 1.62;
camera.position.set(0, PLAYER_EYE_HEIGHT, -2.1);

const sound = new SoundEngine();
let world = buildCabinScene();
world.scene.environment = cabinEnvTexture;
world.scene.environmentIntensity = 0.62;
let state = createInitialGameState();

// Cinematic Post-Processing (Subtle warm Bloom on oil lanterns, candles, lighthouse & brass glints)
const composer = new EffectComposer(renderer);
let renderPass = new RenderPass(world.scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.34, // strength
  0.55, // radius
  0.78  // threshold — only bright flames, lantern glass, moon & specular highlights bloom
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

// First-person camera orientation (yaw / pitch)
let yaw = Math.PI; // Start facing South toward the Captain's Desk & Stern Windows!
let pitch = -0.06;
let isPointerLocked = false;
let isDragging = false;
let dragMoved = false;
let lastPointerX = 0;
let lastPointerY = 0;
let globeSpinVelocity = 0.25;

// Movement state
const keys = {
  KeyW: false,
  KeyA: false,
  KeyS: false,
  KeyD: false,
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false
};
const touchMove = { x: 0, y: 0 };
let joyTouchId = null;
let lookTouchId = null;
let lookStartX = 0;
let lookStartY = 0;
let lookLastX = 0;
let lookLastY = 0;
let lookMoved = false;

// Raycaster for interaction
const raycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);
let hoveredTarget = null;
let toastTimer = null;

// Lightning timing
let nextLightningTime = 8;
let lightningIntensity = 0;

// Helpers
function formatTime(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const secs = String(Math.floor(totalSeconds % 60)).padStart(2, '0');
  return `${mins}:${secs}`;
}

function showToast(message, durationMs = 4200) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, durationMs);
}

function isModalOpen() {
  return !modalOverlay.classList.contains('hidden');
}

function showModal() {
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
  modalOverlay.classList.remove('hidden');
  crosshair.classList.add('hidden');
  touchControls.classList.add('hidden');
}

function closeModal() {
  modalOverlay.classList.add('hidden');
  if (state.started && !state.escaped) {
    crosshair.classList.remove('hidden');
    if (isTouchDevice) touchControls.classList.remove('hidden');
  }
}

function refreshInventory() {
  const slotCount = 4;
  inventorySlots.innerHTML = '';

  for (let i = 0; i < slotCount; i++) {
    const itemId = state.inventory[i];
    const slot = document.createElement('button');
    slot.className = 'inv-slot';

    if (itemId) {
      const item = ITEMS[itemId];
      slot.classList.add('filled');
      if (state.selectedItemId === itemId) {
        slot.classList.add('selected');
      }
      slot.title = item.description;
      slot.innerHTML = `
        <span class="slot-num">${i + 1}</span>
        <span class="slot-icon">${item.icon}</span>
        <span class="slot-name">${item.name}</span>
      `;
      slot.addEventListener('click', () => {
        state.selectedItemId = itemId;
        sound.playClick();
        showToast(`${item.name}: ${item.description}`, 3200);
        refreshInventory();
      });
    } else {
      slot.innerHTML = `
        <span class="slot-num">${i + 1}</span>
        <span class="slot-name" style="opacity:0.45;">Empty</span>
      `;
    }
    inventorySlots.appendChild(slot);
  }
}

function triggerEscapeSequence() {
  state.escaped = true;
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
  crosshair.classList.add('hidden');
  touchControls.classList.add('hidden');

  setTimeout(() => {
    sound.playVictory();
    victoryStats.innerHTML = `
      <div><span>Escape Time</span><b>${formatTime(state.elapsedSeconds)}</b></div>
      <div><span>Hints Used</span><b>${state.hintsUsed}</b></div>
      <div><span>Items Found</span><b>${state.inventory.length} / 4</b></div>
    `;
    victoryOverlay.classList.remove('hidden');
  }, 1450);
}

function interactWith(targetId) {
  if (!targetId || isModalOpen() || state.escaped) return;
  if (targetId === 'globe') {
    globeSpinVelocity = 5.5;
  }

  openInteractionModal(targetId, {
    state,
    sound,
    modalBody,
    showModal,
    closeModal,
    showToast,
    refreshInventory,
    onTriggerEscape: triggerEscapeSequence
  });
}

function updateHoveredInteractable(ndc = centerNDC) {
  if (!state.started || isModalOpen() || state.escaped) {
    hoveredTarget = null;
    crosshair.classList.remove('interactive');
    interactPrompt.classList.add('hidden');
    return;
  }

  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(world.interactables, false);

  if (hits.length > 0 && hits[0].distance <= 4.8) {
    const obj = hits[0].object;
    const id = obj.userData.interactId;
    const label = obj.userData.interactLabel;
    const action = obj.userData.actionHint || 'Inspect';
    hoveredTarget = { id, label };
    crosshair.classList.add('interactive');
    interactPrompt.textContent = isTouchDevice
      ? `${action}: ${label}`
      : `[Click / E] ${action}: ${label}`;
    interactPrompt.classList.remove('hidden');
    if (isTouchDevice) {
      btnTouchInteract.textContent = action;
      btnTouchInteract.classList.remove('hidden');
    }
  } else {
    hoveredTarget = null;
    crosshair.classList.remove('interactive');
    interactPrompt.classList.add('hidden');
    if (isTouchDevice) {
      btnTouchInteract.classList.add('hidden');
    }
  }
}

// =========================================================
// INPUT & POINTER LOCK + CLICK-DRAG FALLBACK
// =========================================================
btnStart.addEventListener('click', () => {
  sound.init();
  sound.playClick();
  state.started = true;
  state.startTime = performance.now();
  startOverlay.classList.add('hidden');
  hudTop.classList.remove('hidden');
  crosshair.classList.remove('hidden');
  inventoryBar.classList.remove('hidden');
  controlsHelp.classList.remove('hidden');
  if (isTouchDevice) touchControls.classList.remove('hidden');
  refreshInventory();
  showToast("The storm bolted the cabin door shut. Check the Captain's Logbook on the desk!", 5200);
  if (!isTouchDevice) {
    canvas.requestPointerLock?.();
  }
});

btnReplay.addEventListener('click', () => {
  sound.playClick();
  victoryOverlay.classList.add('hidden');
  world = buildCabinScene();
  world.scene.environment = cabinEnvTexture;
  world.scene.environmentIntensity = 0.62;
  renderPass.scene = world.scene;
  state = createInitialGameState();
  state.started = true;
  state.startTime = performance.now();
  camera.position.set(0, PLAYER_EYE_HEIGHT, -2.1);
  yaw = Math.PI;
  pitch = -0.06;
  crosshair.classList.remove('hidden');
  if (isTouchDevice) touchControls.classList.remove('hidden');
  refreshInventory();
  showToast("Back aboard the HMS Meridian. Find the Captain's Master Key to escape!");
  if (!isTouchDevice) {
    canvas.requestPointerLock?.();
  }
});

btnModalClose.addEventListener('click', () => {
  sound.playClick();
  closeModal();
});

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) {
    sound.playClick();
    closeModal();
  }
});

btnHint.addEventListener('click', () => {
  sound.playPaper();
  state.hintsUsed += 1;
  showToast(`Hint: ${getContextualHint(state)}`, 6500);
});

btnSway.addEventListener('click', () => {
  state.swayEnabled = !state.swayEnabled;
  btnSway.textContent = `Sway: ${state.swayEnabled ? 'On' : 'Off'}`;
  sound.playClick();
});

btnAudio.addEventListener('click', () => {
  const next = !sound.enabled;
  sound.setEnabled(next);
  btnAudio.textContent = `Sound: ${next ? 'On' : 'Off'}`;
  if (next) sound.playClick();
});

document.addEventListener('pointerlockchange', () => {
  isPointerLocked = document.pointerLockElement === canvas;
});

document.addEventListener('mousemove', (e) => {
  if (!state.started || isModalOpen() || state.escaped) return;

  if (isPointerLocked) {
    yaw -= e.movementX * 0.0022;
    pitch -= e.movementY * 0.0022;
    pitch = Math.max(-1.15, Math.min(1.15, pitch));
  } else if (isDragging) {
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
    yaw -= dx * 0.0042;
    pitch -= dy * 0.0042;
    pitch = Math.max(-1.15, Math.min(1.15, pitch));
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  }
});

canvas.addEventListener('mousedown', (e) => {
  if (!state.started || isModalOpen() || state.escaped) return;
  sound.init();

  if (isPointerLocked) {
    if (e.button === 0 && hoveredTarget) {
      interactWith(hoveredTarget.id);
    }
    return;
  }

  isDragging = true;
  dragMoved = false;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
});

window.addEventListener('mouseup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (!dragMoved && state.started && !isModalOpen() && !state.escaped && e.target === canvas) {
    // Allow direct click-to-interact on objects even when pointer lock is off!
    const rect = canvas.getBoundingClientRect();
    const pointerNDC = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(world.interactables, false);
    if (hits.length > 0 && hits[0].distance <= 5.5) {
      interactWith(hits[0].object.userData.interactId);
    } else if (hoveredTarget) {
      interactWith(hoveredTarget.id);
    } else {
      canvas.requestPointerLock?.();
    }
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code in keys) keys[e.code] = true;

  if (e.code === 'Escape' && isModalOpen()) {
    closeModal();
    return;
  }

  if (!state.started || isModalOpen() || state.escaped) return;

  if (e.code === 'KeyE' && hoveredTarget) {
    interactWith(hoveredTarget.id);
  }
  if (e.code === 'KeyH') {
    btnHint.click();
  }
  if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    const idx = Number(e.code.replace('Digit', '')) - 1;
    if (state.inventory[idx]) {
      state.selectedItemId = state.inventory[idx];
      const item = ITEMS[state.selectedItemId];
      sound.playClick();
      showToast(`Selected: ${item.name}`, 2200);
      refreshInventory();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) keys[e.code] = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// =========================================================
// MOBILE TOUCH CONTROLS (Virtual Joystick + Drag Look + Tap)
// =========================================================
function updateJoystickFromTouch(touch) {
  const rect = touchJoyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.38;
  let dx = touch.clientX - cx;
  let dy = touch.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  touchJoyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  touchMove.x = dx / maxR;
  touchMove.y = -dy / maxR; // Up = forward (+1)
}

function resetJoystick() {
  joyTouchId = null;
  touchMove.x = 0;
  touchMove.y = 0;
  touchJoyKnob.style.transform = 'translate(0px, 0px)';
}

touchJoyBase.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    sound.init();
    if (joyTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      updateJoystickFromTouch(t);
    }
  },
  { passive: false }
);

touchJoyBase.addEventListener(
  'touchmove',
  (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        updateJoystickFromTouch(t);
      }
    }
  },
  { passive: false }
);

touchJoyBase.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) resetJoystick();
  }
});

touchJoyBase.addEventListener('touchcancel', resetJoystick);

btnTouchInteract.addEventListener('click', (e) => {
  e.stopPropagation();
  if (hoveredTarget) interactWith(hoveredTarget.id);
});

canvas.addEventListener(
  'touchstart',
  (e) => {
    if (!state.started || isModalOpen() || state.escaped) return;
    sound.init();
    if (lookTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lookStartX = lookLastX = t.clientX;
      lookStartY = lookLastY = t.clientY;
      lookMoved = false;
    }
  },
  { passive: true }
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!state.started || isModalOpen() || state.escaped) return;
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        e.preventDefault();
        const dx = t.clientX - lookLastX;
        const dy = t.clientY - lookLastY;
        if (Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY) > 10) {
          lookMoved = true;
        }
        yaw -= dx * 0.0052;
        pitch -= dy * 0.0046;
        pitch = Math.max(-1.15, Math.min(1.15, pitch));
        lookLastX = t.clientX;
        lookLastY = t.clientY;
      }
    }
  },
  { passive: false }
);

canvas.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      lookTouchId = null;
      if (!lookMoved && state.started && !isModalOpen() && !state.escaped) {
        // Direct tap on an object in 3D space!
        const rect = canvas.getBoundingClientRect();
        const tapNDC = new THREE.Vector2(
          ((t.clientX - rect.left) / rect.width) * 2 - 1,
          -((t.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(tapNDC, camera);
        const hits = raycaster.intersectObjects(world.interactables, false);
        if (hits.length > 0 && hits[0].distance <= 5.8) {
          interactWith(hits[0].object.userData.interactId);
        } else if (hoveredTarget) {
          interactWith(hoveredTarget.id);
        }
      }
    }
  }
});

canvas.addEventListener('touchcancel', () => {
  lookTouchId = null;
});

// =========================================================
// MOVEMENT & COLLISION
// =========================================================
function collides(x, z) {
  const b = world.bounds;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return true;
  const r = 0.28;
  for (const box of world.colliders) {
    if (x + r > box.minX && x - r < box.maxX && z + r > box.minZ && z - r < box.maxZ) {
      return true;
    }
  }
  return false;
}

// =========================================================
// MAIN ANIMATION LOOP
// =========================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // Update timer
  if (state.started && !state.escaped) {
    state.elapsedSeconds = (performance.now() - state.startTime) / 1000;
    timerDisplay.textContent = formatTime(state.elapsedSeconds);
  }

  // First-person movement (Keyboard + Mobile Touch Joystick)
  let moving = false;
  if (state.started && !isModalOpen() && !state.escaped) {
    let forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (Math.abs(touchMove.y) > 0.08) forward += touchMove.y;
    if (Math.abs(touchMove.x) > 0.08) strafe += touchMove.x;

    if (Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05) {
      moving = true;
      const speed = 2.65;
      const len = Math.max(1, Math.hypot(forward, strafe));
      const nf = forward / len;
      const ns = strafe / len;

      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      // Forward vector in Three.js for yaw around Y is (-sinY, 0, -cosY)
      const dx = (-sinY * nf + cosY * ns) * speed * dt;
      const dz = (-cosY * nf - sinY * ns) * speed * dt;

      const nextX = camera.position.x + dx;
      const nextZ = camera.position.z + dz;
      if (!collides(nextX, camera.position.z)) camera.position.x = nextX;
      if (!collides(camera.position.x, nextZ)) camera.position.z = nextZ;
    }
  }

  // Gentle ship swell + walking head-bob
  const swayAngle = state.swayEnabled ? Math.sin(t * 0.78) * 0.014 : 0;
  const bob = moving ? Math.sin(t * 9.5) * 0.032 : Math.sin(t * 0.9) * (state.swayEnabled ? 0.015 : 0);
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, PLAYER_EYE_HEIGHT + bob, 0.18);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
  camera.rotation.z = swayAngle;

  // Animate 3D environment
  const anim = world.animated;

  // Hanging lanterns sway & flicker warmly
  anim.lanterns.forEach(({ pivot, phase }) => {
    pivot.rotation.z = Math.sin(t * 0.78 + phase * 0.4) * 0.09;
    pivot.rotation.x = Math.cos(t * 0.62 + phase) * 0.04;
  });
  anim.lanternLights.forEach(({ light, baseIntensity, phase }) => {
    const flicker =
      Math.sin(t * 7.3 + phase) * 0.12 +
      Math.sin(t * 17.1 + phase * 2) * 0.06 +
      Math.cos(t * 3.1 + phase) * 0.08;
    light.intensity = baseIntensity + flicker;
  });

  // Stormy ocean waves outside stern windows
  if (anim.oceanMesh) {
    const pos = anim.oceanMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const wave = Math.sin(vx * 0.18 + t * 1.4) * 0.55 + Math.cos(vy * 0.22 + t * 1.1) * 0.45;
      pos.setZ(i, wave);
    }
    pos.needsUpdate = true;
  }

  // Sweeping distant lighthouse beam
  if (anim.lighthouseBeam) {
    anim.lighthouseBeam.rotation.y = t * 0.55;
  }

  // Periodic stormy lightning flash
  if (t > nextLightningTime) {
    lightningIntensity = 6.5;
    nextLightningTime = t + 11 + Math.random() * 14;
    if (state.started) sound.playThunder();
  }
  if (lightningIntensity > 0.01) {
    lightningIntensity *= Math.pow(0.06, dt);
    anim.lightningLight.intensity = lightningIntensity;
  } else {
    anim.lightningLight.intensity = 0;
  }

  // Drifting golden dust motes
  if (anim.dustPoints) {
    anim.dustPoints.rotation.y = t * 0.018;
    anim.dustPoints.position.y = Math.sin(t * 0.4) * 0.08;
  }

  // Flickering candle flames on wall sconces
  if (anim.candleFlames) {
    anim.candleFlames.forEach(({ mesh, phase }) => {
      const s = 0.92 + Math.sin(t * 14 + phase) * 0.1 + Math.cos(t * 23 + phase) * 0.05;
      mesh.scale.set(0.95, s, 0.95);
    });
  }

  // Slanting storm rain outside stern gallery windows
  if (anim.rainPoints) {
    const rPos = anim.rainPoints.geometry.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      let ry = rPos.getY(i) - dt * 9.5;
      let rx = rPos.getX(i) - dt * 1.4;
      if (ry < 0.0) {
        ry = 4.6 + Math.random() * 0.6;
        rx = (Math.random() - 0.5) * 9.0;
      }
      rPos.setX(i, rx);
      rPos.setY(i, ry);
    }
    rPos.needsUpdate = true;
  }

  // Spinning globe
  if (anim.globeSphere) {
    anim.globeSphere.rotation.y += globeSpinVelocity * dt;
    globeSpinVelocity = THREE.MathUtils.lerp(globeSpinVelocity, 0.16, dt * 1.5);
  }

  // Interactive 3D puzzle animations
  if (anim.bookshelfKeyGroup) {
    anim.bookshelfKeyGroup.visible = state.bookshelfSolved && !state.drawerUnlocked;
    if (state.bookshelfSolved) {
      anim.bookshelfBooks.forEach((book, i) => {
        if (i === 0 || i === 2 || i === 4) {
          book.position.z = THREE.MathUtils.lerp(book.position.z, 0.04, dt * 5);
        }
      });
    }
  }

  if (anim.drawerGroup) {
    const targetZ = state.drawerUnlocked ? 0.42 : 0.83;
    anim.drawerGroup.position.z = THREE.MathUtils.lerp(anim.drawerGroup.position.z, targetZ, dt * 5);
    const spyMesh = anim.drawerGroup.getObjectByName('drawerSpyglass');
    if (spyMesh) spyMesh.visible = !state.drawerUnlocked;
  }

  if (anim.safeDoorPivot) {
    const targetRot = state.safeUnlocked ? -1.85 : 0;
    anim.safeDoorPivot.rotation.y = THREE.MathUtils.lerp(anim.safeDoorPivot.rotation.y, targetRot, dt * 4.5);
    if (anim.safeScrollMesh) anim.safeScrollMesh.visible = !state.safeUnlocked;
  }

  if (anim.chestLidPivot) {
    const targetLid = state.chestUnlocked ? -1.45 : 0;
    anim.chestLidPivot.rotation.x = THREE.MathUtils.lerp(anim.chestLidPivot.rotation.x, targetLid, dt * 4.5);
    if (anim.chestKeyMesh) anim.chestKeyMesh.visible = !state.chestUnlocked;
  }

  if (anim.cabinDoorPivot) {
    const targetDoor = state.doorUnlocked ? 1.75 : 0;
    anim.cabinDoorPivot.rotation.y = THREE.MathUtils.lerp(anim.cabinDoorPivot.rotation.y, targetDoor, dt * 2.8);
  }

  updateHoveredInteractable();
  composer.render();
}

animate();
