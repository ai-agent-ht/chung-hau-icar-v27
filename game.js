// game.js — Main Engine: GTA 6 Camera, Audio, Tire Smoke, Minimap, Race Manager & Street View Modes
import * as THREE from 'three';
import { createICarV27 } from './icar_v27.js';
import { GTAOffroadVehiclePhysics } from './physics.js';
import { buildChungHauWorld, worldToGps, headingToCompassDeg } from './world_chunghau.js';
import { GoogleStreetViewSync } from './streetview_sync.js';

// === 1. PROCEDURAL HONG KONG SKYLINE ENVIRONMENT REFLECTION MAP (for Mirror-Gloss Black Clearcoat!) ===
function buildHKReflectionEnv(renderer, isNight = false) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  // Sky dome gradient
  const skyGeo = new THREE.SphereGeometry(80, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0x0b1326 : 0x7cb2e8,
    side: THREE.BackSide
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Bright horizon studio/city reflection strips so glossy black clearcoat shows crisp body lines!
  const horizonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(65, 65, 16, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: isNight ? 0xffa94d : 0xf8fbff,
      side: THREE.BackSide
    })
  );
  horizonRing.position.y = 8;
  envScene.add(horizonRing);

  // Overhead softbox / sun bounce
  const sunBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(75, 75),
    new THREE.MeshBasicMaterial({ color: isNight ? 0x38bdf8 : 0xffffff, side: THREE.DoubleSide })
  );
  sunBounce.position.set(15, 55, 20);
  sunBounce.lookAt(0, 0, 0);
  envScene.add(sunBounce);

  // Warm HK neon/sodium reflection accents
  const colors = isNight ? [0xff6b35, 0x38bdf8, 0xfbbf24, 0xf43f5e] : [0xffe8cc, 0xdbeafe, 0xffffff];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(8, 22, 2),
      new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
    );
    panel.position.set(Math.cos(ang) * 52, 14, Math.sin(ang) * 52);
    panel.lookAt(0, 10, 0);
    envScene.add(panel);
  }

  const rt = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();
  return rt.texture;
}

// === 2. SYNTHESIZED WEB AUDIO ENGINE (iCAR V27 REEV Dual-Motor + Tire Drift Screech + Horn) ===
class VehicleSoundEngine {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = false;
  }

  init() {
    if (this.started) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.24;
      this.master.connect(this.ctx.destination);

      // Dual-motor EV inverter harmonic + 1.5T REEV growl
      this.motorOsc = this.ctx.createOscillator();
      this.motorOsc.type = 'sawtooth';
      this.motorFilter = this.ctx.createBiquadFilter();
      this.motorFilter.type = 'lowpass';
      this.motorFilter.frequency.value = 340;
      this.motorGain = this.ctx.createGain();
      this.motorGain.gain.value = 0.08;
      this.motorOsc.connect(this.motorFilter);
      this.motorFilter.connect(this.motorGain);
      this.motorGain.connect(this.master);
      this.motorOsc.start();

      this.whineOsc = this.ctx.createOscillator();
      this.whineOsc.type = 'sine';
      this.whineGain = this.ctx.createGain();
      this.whineGain.gain.value = 0.03;
      this.whineOsc.connect(this.whineGain);
      this.whineGain.connect(this.master);
      this.whineOsc.start();

      // Tire screech / off-road gravel noise
      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      this.noiseSrc = this.ctx.createBufferSource();
      this.noiseSrc.buffer = noiseBuf;
      this.noiseSrc.loop = true;
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1150;
      this.screechFilter.Q.value = 4.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0.0;
      this.noiseSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.master);
      this.noiseSrc.start();

      this.started = true;
    } catch (err) {
      console.warn('Audio init skipped:', err);
    }
  }

  update(speedKmh, throttle, isDrifting, isOffroad, isBoosting) {
    if (!this.started || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const t = this.ctx.currentTime;
    const norm = Math.min(1, speedKmh / 145);
    this.motorOsc.frequency.setTargetAtTime(52 + norm * 175 + throttle * 35, t, 0.05);
    this.motorFilter.frequency.setTargetAtTime(240 + norm * 900 + (isBoosting ? 450 : 0), t, 0.06);
    this.motorGain.gain.setTargetAtTime(0.06 + throttle * 0.14 + norm * 0.08, t, 0.05);

    this.whineOsc.frequency.setTargetAtTime(210 + norm * 1150, t, 0.05);
    this.whineGain.gain.setTargetAtTime(0.015 + norm * 0.05 + (isBoosting ? 0.04 : 0), t, 0.05);

    if (isDrifting && !isOffroad) {
      this.screechFilter.frequency.setTargetAtTime(1250, t, 0.04);
      this.screechFilter.Q.setTargetAtTime(5.5, t, 0.04);
      this.screechGain.gain.setTargetAtTime(Math.min(0.22, speedKmh * 0.003), t, 0.04);
    } else if (isOffroad && speedKmh > 6) {
      this.screechFilter.frequency.setTargetAtTime(320, t, 0.05);
      this.screechFilter.Q.setTargetAtTime(1.1, t, 0.05);
      this.screechGain.gain.setTargetAtTime(Math.min(0.16, speedKmh * 0.0022), t, 0.05);
    } else {
      this.screechGain.gain.setTargetAtTime(0.0, t, 0.06);
    }
  }

  honk() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    for (const freq of [392, 493.88]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.37);
    }
  }

  playPenalty() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Two-tone HK traffic enforcement warning chirp
    [680, 440].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      const start = now + idx * 0.11;
      g.gain.setValueAtTime(0.13, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(g);
      g.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.13);
    });
  }

  playBonus() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = now + idx * 0.08;
      g.gain.setValueAtTime(0.14, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(g);
      g.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }
}

// === 3. MAIN GAME BOOTSTRAP ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
let isNightMode = false;
const daySkyColor = new THREE.Color(0x8ec5fc);
const nightSkyColor = new THREE.Color(0x09101f);
scene.background = daySkyColor;
scene.fog = new THREE.FogExp2(0x9dc9f2, 0.0014);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 1400);

// Lighting (Golden Hong Kong Sun + Hemisphere Bounce)
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4238, 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.5);
sunLight.position.set(-80, 140, 90);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 360;
const dShadow = 55;
sunLight.shadow.camera.left = -dShadow;
sunLight.shadow.camera.right = dShadow;
sunLight.shadow.camera.top = dShadow;
sunLight.shadow.camera.bottom = -dShadow;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

// Build Reflection Environment + Glossy Black Off-Road iCAR V27 + 3D Chung Hau Street World!
let envTexture = buildHKReflectionEnv(renderer, false);
scene.environment = envTexture;

const world = buildChungHauWorld(scene);
const carModel = createICarV27(envTexture);
scene.add(carModel.root);

const physics = new GTAOffroadVehiclePhysics(carModel, world);
const sound = new VehicleSoundEngine();

// Place iCAR V27 at Chung Hau Street Starting Grid (near MTR Ho Man Tin Station & ONMANTIN!)
function teleportToCurveT(t, laneShift = -2.2) {
  const idx = Math.floor(((t % 1) + 1) % 1 * world.roadSamples.length);
  const s = world.roadSamples[idx];
  const heading = Math.atan2(s.tan.x, s.tan.z);
  const spawnPos = s.pos.clone().addScaledVector(s.right, laneShift);
  physics.reset(spawnPos.x, spawnPos.y + 0.05, spawnPos.z, heading);
  // Snap camera immediately behind car
  camOrbitYaw = 0;
  camOrbitPitch = 0.08;
  const gps = worldToGps(spawnPos.x, spawnPos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(heading), true);
}

// === 4. TIRE SMOKE & OFF-ROAD DUST PARTICLE POOL ===
const smokeParticles = [];
const smokeGeo = new THREE.SphereGeometry(0.32, 8, 8);
for (let i = 0; i < 55; i++) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xd1d5db,
    transparent: true,
    opacity: 0
  });
  const m = new THREE.Mesh(smokeGeo, mat);
  m.visible = false;
  scene.add(m);
  smokeParticles.push({ mesh: m, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
}
let smokeCursor = 0;

function emitWheelSmoke(x, y, z, isDirt) {
  const p = smokeParticles[smokeCursor];
  smokeCursor = (smokeCursor + 1) % smokeParticles.length;
  p.mesh.position.set(x + (Math.random() - 0.5) * 0.3, y + 0.15, z + (Math.random() - 0.5) * 0.3);
  p.mesh.scale.setScalar(0.55);
  p.mesh.material.color.setHex(isDirt ? 0x9c7a54 : 0xe5e7eb);
  p.mesh.material.opacity = isDirt ? 0.48 : 0.42;
  p.mesh.visible = true;
  p.vx = (Math.random() - 0.5) * 1.4;
  p.vy = 0.9 + Math.random() * 1.1;
  p.vz = (Math.random() - 0.5) * 1.4;
  p.life = 0.001;
  p.maxLife = 0.65 + Math.random() * 0.35;
}

function updateSmoke(dt) {
  for (const p of smokeParticles) {
    if (p.life <= 0) continue;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.life = 0;
      p.mesh.visible = false;
      continue;
    }
    const prog = p.life / p.maxLife;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.mesh.scale.setScalar(0.55 + prog * 1.9);
    p.mesh.material.opacity = (1 - prog) * 0.42;
  }
}

// === 5. GOOGLE STREET VIEW LIVE SYNC INITIALIZATION ===
const svSync = new GoogleStreetViewSync({
  container: document.getElementById('sv-panel'),
  frameA: document.getElementById('sv-frame-a'),
  frameB: document.getElementById('sv-frame-b'),
  jsPanoDiv: document.getElementById('sv-js-pano'),
  statusBadge: document.getElementById('sv-status-text'),
  coordsLabel: document.getElementById('sv-coords'),
  externalLink: document.getElementById('sv-open-ext')
});

function applySvVisualMode(mode) {
  svSync.setViewMode(mode);
  const modeBtn = document.getElementById('btn-sv-mode');
  const labels = {
    pip: 'G-Map View: PIP Live',
    split: 'G-Map View: 50/50 Split',
    ar_backdrop: 'G-Map View: Street View AR',
    hidden: 'G-Map View: Hidden'
  };
  if (modeBtn) modeBtn.textContent = labels[mode] || 'G-Map View';

  if (mode === 'ar_backdrop') {
    // Transparent WebGL background so Live Google Street View fills the windshield backdrop behind our 3D iCAR V27!
    scene.background = null;
    scene.fog = null;
    renderer.setClearColor(0x000000, 0);
    world.worldGroup.visible = false;
  } else {
    world.worldGroup.visible = true;
    scene.background = isNightMode ? nightSkyColor : daySkyColor;
    scene.fog = new THREE.FogExp2(isNightMode ? 0x09101f : 0x9dc9f2, 0.0014);
  }
  handleResize();
}

// === 6. INPUT CONTROLS (Keyboard + Mouse Orbit + Gamepad + Touch Buttons) ===
const keys = {};
let roofLightsOn = true;
// Camera modes: 0 = GTA Dynamic Chase, 1 = GTA Far Action Chase, 2 = Hood/Bullbar Offroad POV, 3 = Front Wheel Suspension Cam
let cameraMode = 0;
const cameraModeNames = ['GTA Dynamic Chase', 'GTA Wide Action Cam', 'Hood & Bullbar POV', '4x4 Coilover Wheel Cam'];

// Mouse free-look GTA orbit around vehicle
let isPointerDragging = false;
let camOrbitYaw = 0;
let camOrbitPitch = 0.08;
let lastOrbitInteraction = 0;
let smoothedCamPos = new THREE.Vector3();
let smoothedCamLook = new THREE.Vector3();
let camInitialized = false;

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
    // Don't block typing inside API key input
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    e.preventDefault();
  }
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;

  sound.init();

  if (e.code === 'Tab') {
    toggleRankModal();
  } else if (e.code === 'KeyC') {
    cameraMode = (cameraMode + 1) % cameraModeNames.length;
    showToast(`Camera: ${cameraModeNames[cameraMode]}`);
  } else if (e.code === 'KeyV') {
    const next = svSync.cycleViewMode();
    applySvVisualMode(next);
    const gps = worldToGps(physics.pos.x, physics.pos.z);
    svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), true);
    showToast(`Google Street View Mode: ${next.toUpperCase()}`);
  } else if (e.code === 'KeyG') {
    const gps = worldToGps(physics.pos.x, physics.pos.z);
    svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), true);
    showToast('Synced Google Street View to exact GPS spot!');
  } else if (e.code === 'KeyL') {
    roofLightsOn = !roofLightsOn;
    carModel.setRoofLights(roofLightsOn);
    showToast(`6-Pod Roof Off-Road Spotlights: ${roofLightsOn ? 'ON' : 'OFF'}`);
  } else if (e.code === 'KeyN') {
    toggleNightMode();
  } else if (e.code === 'KeyH') {
    sound.honk();
  } else if (e.code === 'KeyR') {
    const info = world.getGroundInfo(physics.pos.x, physics.pos.z);
    teleportToCurveT(info.nearestSample.t, -2.0);
    showToast('Vehicle recovered onto Chung Hau Street');
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

canvas.addEventListener('pointerdown', (e) => {
  isPointerDragging = true;
  sound.init();
});
window.addEventListener('pointerup', () => {
  isPointerDragging = false;
});
window.addEventListener('pointermove', (e) => {
  if (!isPointerDragging) return;
  camOrbitYaw -= e.movementX * 0.0055;
  camOrbitPitch = THREE.MathUtils.clamp(camOrbitPitch + e.movementY * 0.004, -0.12, 0.55);
  lastOrbitInteraction = performance.now();
});

// Touch / On-Screen Pedals support
const touchState = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
document.querySelectorAll('[data-ctrl]').forEach((btn) => {
  const act = btn.dataset.ctrl;
  const setFlag = (down) => {
    sound.init();
    if (act === 'gas') touchState.throttle = down ? 1 : 0;
    if (act === 'brake') touchState.brake = down ? 1 : 0;
    if (act === 'left') touchState.steer = down ? 1 : 0;
    if (act === 'right') touchState.steer = down ? -1 : 0;
    if (act === 'drift') touchState.handbrake = down;
    if (act === 'boost') touchState.boost = down;
  };
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); setFlag(true); });
  btn.addEventListener('pointerup', () => setFlag(false));
  btn.addEventListener('pointerleave', () => setFlag(false));
});

function pollControls() {
  let throttle = (keys['KeyW'] || keys['ArrowUp']) ? 1 : touchState.throttle;
  let brake = (keys['KeyS'] || keys['ArrowDown']) ? 1 : touchState.brake;
  let steer = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) steer += 1;
  if (keys['KeyD'] || keys['ArrowRight']) steer -= 1;
  if (steer === 0) steer = touchState.steer;

  let handbrake = Boolean(keys['Space'] || touchState.handbrake);
  let boost = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || touchState.boost);
  let lookBack = Boolean(keys['KeyB']);

  // Standard Gamepad Support (Xbox / DualSense GTA layout: R2 throttle, L2 brake, Left Stick steer, R1 handbrake, X/A boost)
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    if (gp.buttons[7]?.value > 0.05) throttle = Math.max(throttle, gp.buttons[7].value);
    if (gp.buttons[6]?.value > 0.05) brake = Math.max(brake, gp.buttons[6].value);
    if (Math.abs(gp.axes[0]) > 0.12) steer = -gp.axes[0];
    if (gp.buttons[5]?.pressed || gp.buttons[0]?.pressed) handbrake = true;
    if (gp.buttons[2]?.pressed) boost = true;
    if (Math.abs(gp.axes[2]) > 0.15) {
      camOrbitYaw -= gp.axes[2] * 0.04;
      lastOrbitInteraction = performance.now();
    }
  }

  return { throttle, brake, steer, handbrake, boost, lookBack };
}

// === 7. DAY / HONG KONG NIGHT LIGHTING TOGGLE ===
function toggleNightMode() {
  isNightMode = !isNightMode;
  envTexture = buildHKReflectionEnv(renderer, isNightMode);
  scene.environment = envTexture;
  carModel.updateEnvMap(envTexture);

  if (svSync.viewMode !== 'ar_backdrop') {
    scene.background = isNightMode ? nightSkyColor : daySkyColor;
    scene.fog = new THREE.FogExp2(isNightMode ? 0x09101f : 0x9dc9f2, 0.0014);
  }
  sunLight.intensity = isNightMode ? 0.35 : 2.5;
  sunLight.color.setHex(isNightMode ? 0x64748b : 0xfff5e4);
  hemiLight.intensity = isNightMode ? 0.32 : 1.15;
  renderer.toneMappingExposure = isNightMode ? 1.35 : 1.18;

  const btnNight = document.getElementById('btn-night');
  if (btnNight) btnNight.textContent = isNightMode ? 'Time: HK Night' : 'Time: HK Day';
  showToast(isNightMode ? 'Hong Kong Neon Night Mode (Gloss Black Reflections Enhanced)' : 'Hong Kong Daylight Mode');
}

// === 8. RACE, DRIVING MERIT PENALTIES & CHUNG HAU ST. RANKING MANAGER ===
const LEADERBOARD_KEY = 'chunghau_v27_leaderboard_v1';

const DEFAULT_BENCHMARKS = [
  { driver: 'Red Minibus Uncle (紅Van車神)', netMs: 76400, rawMs: 76400, merit: 1050, rank: 'S+', badge: 'HO MAN TIN TOUGE GOD', isAi: true },
  { driver: 'Oi Man Taxi King (愛民紅的王)', netMs: 85800, rawMs: 85800, merit: 960, rank: 'S', badge: 'RED MINIBUS KING', isAi: true },
  { driver: 'iCAR V27 Off-Road Spec', netMs: 97500, rawMs: 99000, merit: 880, rank: 'A', badge: 'OI MAN PRO RACER', isAi: true },
  { driver: 'HKTD Driving Examiner (考牌主任)', netMs: 115000, rawMs: 115000, merit: 1000, rank: 'B', badge: 'HKTD PASS · P-PLATE', isAi: true }
];

function loadLeaderboard() {
  try {
    const saved = JSON.parse(localStorage.getItem(LEADERBOARD_KEY) || '[]');
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch (_) {}
  return [...DEFAULT_BENCHMARKS];
}

function saveRunToLeaderboard(entry) {
  const list = loadLeaderboard();
  list.push(entry);
  list.sort((a, b) => a.netMs - b.netMs);
  const trimmed = list.slice(0, 8);
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(trimmed));
  } catch (_) {}
  return trimmed;
}

export function computeChungHauRank(netMs, merit, counts, mode = 'chung_hau_sprint') {
  const scale = mode === 'circuit' ? 2.25 : 1.0; // scale thresholds if 2-lap full circuit
  const netSec = netMs / 1000;
  const severeHits = counts.pedestrianHits + counts.cyclistHits;

  if (merit < 250 || severeHits >= 3) {
    return { grade: 'F', title: 'LICENSE REVOKED · 釘牌重考', color: '#ef4444' };
  }
  if (netSec <= 78 * scale && merit >= 920 && severeHits === 0) {
    return { grade: 'S+', title: 'HO MAN TIN TOUGE GOD · 忠孝街車神', color: '#fbbf24' };
  }
  if (netSec <= 89 * scale && merit >= 800 && severeHits === 0) {
    return { grade: 'S', title: 'RED MINIBUS KING · 紅Van王', color: '#38bdf8' };
  }
  if (netSec <= 104 * scale && merit >= 650) {
    return { grade: 'A', title: 'OI MAN PRO RACER · 高級車手', color: '#22c55e' };
  }
  if (netSec <= 125 * scale && merit >= 480) {
    return { grade: 'B', title: 'HKTD PASS (P-PLATE) · 考牌合格', color: '#a3e635' };
  }
  return { grade: 'C', title: 'RECKLESS DRIVER · 危險駕駛扣分', color: '#fb923c' };
}

const raceState = {
  mode: 'chung_hau_sprint', // 'chung_hau_sprint' (Whole Chung Hau St. End-to-End) | 'circuit' (2-Lap Loop) | 'freeroam'
  active: true,
  nextCp: 1,
  lap: 1,
  totalLaps: 1,
  startTime: performance.now(),
  elapsedMs: 0,
  bestNetMs: null,
  finished: false,
  // Merit & Penalty Ledger
  merit: 1000,
  penaltySec: 0,
  bonusSec: 0,
  counts: {
    pedestrianHits: 0,
    cyclistHits: 0,
    zebraViolations: 0,
    zebraYields: 0,
    footpathRollOns: 0,
    trafficCollisions: 0,
    speedCameraFlashes: 0,
    skillBonuses: 0
  },
  incidents: []
};

let footpathWasActive = false;
let footpathRepeatTimer = 0;
let trafficCrashCooldown = 0;
let offroadBonusAwarded = false;
let driftHoldTimer = 0;

function resetDisciplineLedger() {
  raceState.merit = 1000;
  raceState.penaltySec = 0;
  raceState.bonusSec = 0;
  raceState.counts = {
    pedestrianHits: 0,
    cyclistHits: 0,
    zebraViolations: 0,
    zebraYields: 0,
    footpathRollOns: 0,
    trafficCollisions: 0,
    speedCameraFlashes: 0,
    skillBonuses: 0
  };
  raceState.incidents = [];
  footpathWasActive = false;
  footpathRepeatTimer = 0;
  trafficCrashCooldown = 0;
  offroadBonusAwarded = false;
  driftHoldTimer = 0;
  renderIncidentFeed();
}

function recordDrivingEvent(label, pointsDelta, timeDeltaSec, type = 'penalty') {
  raceState.merit = Math.max(0, raceState.merit + pointsDelta);
  if (timeDeltaSec > 0) raceState.penaltySec += timeDeltaSec;
  else if (timeDeltaSec < 0) raceState.bonusSec += Math.abs(timeDeltaSec);

  const signPts = pointsDelta >= 0 ? `+${pointsDelta}` : `${pointsDelta}`;
  const signSec = timeDeltaSec > 0 ? `+${timeDeltaSec.toFixed(1)}s` : (timeDeltaSec < 0 ? `${timeDeltaSec.toFixed(1)}s` : '');
  const entry = {
    label,
    meta: `${signPts} PTS ${signSec}`.trim(),
    type,
    ts: performance.now()
  };
  raceState.incidents.unshift(entry);
  if (raceState.incidents.length > 5) raceState.incidents.pop();

  if (type === 'penalty') {
    sound.playPenalty();
    triggerScreenFlash('rgba(239, 68, 68, 0.30)');
  } else if (type === 'camera_flash') {
    sound.playPenalty();
    triggerScreenFlash('rgba(255, 255, 255, 0.85)', true);
  } else {
    sound.playBonus();
  }

  showToast(`${label} (${entry.meta})`);
  renderIncidentFeed();
}

function triggerScreenFlash(colorCss, doubleStrobe = false) {
  const el = document.getElementById('penalty-flash');
  if (!el) return;
  el.style.background = colorCss;
  el.style.opacity = '1';
  setTimeout(() => { el.style.opacity = '0'; }, 130);
  if (doubleStrobe) {
    setTimeout(() => { el.style.opacity = '0.9'; }, 210);
    setTimeout(() => { el.style.opacity = '0'; }, 330);
  }
}

function renderIncidentFeed() {
  const feed = document.getElementById('hud-incident-list');
  if (!feed) return;
  feed.innerHTML = raceState.incidents
    .map((it) => {
      const cls = it.type === 'bonus' ? 'inc-bonus' : 'inc-penalty';
      return `<div class="inc-item ${cls}"><span>${it.label}</span><strong>${it.meta}</strong></div>`;
    })
    .join('');
}

// Start Whole Chung Hau St. Ranked Point-to-Point Sprint (CP 0 -> CP 6 Finish Arch at end of Chung Hau St!)
function startWholeChungHauSprint() {
  raceState.mode = 'chung_hau_sprint';
  raceState.active = true;
  raceState.finished = false;
  raceState.nextCp = 1;
  raceState.lap = 1;
  raceState.totalLaps = 1;
  raceState.startTime = performance.now();
  resetDisciplineLedger();
  world.resetRivals();
  teleportToCurveT(0.0, -2.0);
  highlightCheckpoint(1);
  closeRankModal();
  showToast('RANKED RUN: Race the Whole Chung Hau St. — Obey Zebra Crossings & Avoid Pedestrians/Cyclists!');
}

function startFullCircuitRace() {
  raceState.mode = 'circuit';
  raceState.active = true;
  raceState.finished = false;
  raceState.nextCp = 1;
  raceState.lap = 1;
  raceState.totalLaps = 2;
  raceState.startTime = performance.now();
  resetDisciplineLedger();
  world.resetRivals();
  teleportToCurveT(0.0, -2.0);
  highlightCheckpoint(1);
  closeRankModal();
  showToast('2-LAP CIRCUIT: Chung Hau St + Fat Kwong St Loop!');
}

function setFreeRoam() {
  raceState.mode = 'freeroam';
  raceState.active = false;
  resetDisciplineLedger();
  world.checkpoints.forEach(cp => { cp.gateGroup.visible = false; });
  closeRankModal();
  showToast('Free Roam: Cruise Chung Hau Street & No.12 Hill Off-Road Trail');
}

function highlightCheckpoint(targetIdx) {
  world.checkpoints.forEach((cp, idx) => {
    // In Whole Chung Hau St. Sprint, hide CP 7 (Fat Kwong return gate) so finish at CP 6 is unmistakable!
    if (raceState.mode === 'chung_hau_sprint' && idx === 7) {
      cp.gateGroup.visible = false;
      return;
    }
    cp.gateGroup.visible = true;
    const isTarget = idx === targetIdx;
    const baseHex = cp.isChungHauFinish ? 0xf59e0b : 0x38bdf8;
    cp.archMat.color.setHex(isTarget ? 0x22c55e : baseHex);
    cp.archMat.emissive.setHex(isTarget ? 0x22c55e : baseHex);
    cp.archMat.opacity = isTarget ? 0.90 : (cp.isChungHauFinish ? 0.55 : 0.24);
  });
}

function finishRankedRun() {
  raceState.finished = true;
  const rawMs = raceState.elapsedMs;
  const netMs = Math.max(10000, rawMs + (raceState.penaltySec - raceState.bonusSec) * 1000);
  if (!raceState.bestNetMs || netMs < raceState.bestNetMs) {
    raceState.bestNetMs = netMs;
  }
  const rankObj = computeChungHauRank(netMs, raceState.merit, raceState.counts, raceState.mode);

  if (raceState.mode === 'chung_hau_sprint') {
    saveRunToLeaderboard({
      driver: 'YOU (Gloss Black iCAR V27 4WD)',
      netMs,
      rawMs,
      merit: raceState.merit,
      rank: rankObj.grade,
      badge: rankObj.title,
      isPlayer: true
    });
  }

  openRankModal(true, { rawMs, netMs, rankObj });
}

function updateRaceProgress() {
  if (!raceState.active || raceState.finished) return;
  raceState.elapsedMs = performance.now() - raceState.startTime;

  const targetCp = world.checkpoints[raceState.nextCp];
  const dist = physics.pos.distanceTo(targetCp.pos);
  if (dist < 14.0) {
    const gps = worldToGps(physics.pos.x, physics.pos.z);
    svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), false);

    // Check if player just crossed the Whole Chung Hau St. Finish Gate (CP 6)!
    if (raceState.mode === 'chung_hau_sprint' && targetCp.isChungHauFinish) {
      finishRankedRun();
      return;
    }

    if (raceState.nextCp === 0) {
      if (raceState.lap >= raceState.totalLaps) {
        finishRankedRun();
        return;
      } else {
        raceState.lap++;
        showToast(`LAP ${raceState.lap}/${raceState.totalLaps} — Keep Pushing Up Chung Hau St!`);
      }
    } else {
      showToast(`✓ ${targetCp.label}`);
    }

    raceState.nextCp = (raceState.nextCp + 1) % world.checkpoints.length;
    highlightCheckpoint(raceState.nextCp);
  }
}

// === 8B. REAL-TIME ROAD SAFETY VIOLATION & SKILL BONUS DETECTOR ===
function checkDrivingRulesAndPenalties(dt, ground) {
  if (raceState.finished) return;

  if (trafficCrashCooldown > 0) trafficCrashCooldown = Math.max(0, trafficCrashCooldown - dt);

  const carX = physics.pos.x;
  const carZ = physics.pos.z;
  const speedKmh = physics.speedKmh;
  const carFwdX = Math.sin(physics.heading);
  const carFwdZ = Math.cos(physics.heading);

  // 1. FOOTPATH ROLL-ON PENALTY (剷上行人路) — Distinct from legal No.12 Hill Off-Road 4x4 Trail!
  if (ground.surface === 'footpath') {
    if (!footpathWasActive && speedKmh > 3.5) {
      footpathWasActive = true;
      footpathRepeatTimer = 1.45;
      raceState.counts.footpathRollOns++;
      recordDrivingEvent('⚠️ Rolled Onto Footpath (剷上行人路)', -80, 2.5, 'penalty');
    } else if (footpathWasActive && speedKmh > 5.0) {
      footpathRepeatTimer -= dt;
      if (footpathRepeatTimer <= 0) {
        footpathRepeatTimer = 1.5;
        raceState.counts.footpathRollOns++;
        recordDrivingEvent('⚠️ Driving on Footpath (持續佔用行人路)', -35, 1.0, 'penalty');
      }
    }
  } else {
    footpathWasActive = false;
  }

  // 2. BONUS FOR TAKING THE DESIGNATED NO.12 HILL 4WD OFF-ROAD TRAIL
  if (ground.surface === 'offroad' && !offroadBonusAwarded && speedKmh > 20) {
    offroadBonusAwarded = true;
    raceState.counts.skillBonuses++;
    recordDrivingEvent('🪨 V27 Off-Road 4x4 Trail Bonus!', +120, -3.0, 'bonus');
  }

  // 3. PEDESTRIAN COLLISION CHECK (-300 PTS, +10.0s Penalty)
  for (const ped of world.pedestrians) {
    if (ped.hitCooldown > 0) continue;
    const d = Math.hypot(carX - ped.pos.x, carZ - ped.pos.z);
    if (d < 1.68 && speedKmh > 2.5) {
      ped.hitCooldown = 4.0;
      ped.knockOffset = 2.6;
      raceState.counts.pedestrianHits++;
      recordDrivingEvent('🚨 HIT PEDESTRIAN! (撞到行人)', -300, 10.0, 'penalty');
    }
  }

  // 4. CYCLIST COLLISION (-250 PTS, +8.0s Penalty) & SAFE PASS BONUS (+30 PTS)
  for (const cyc of world.cyclists) {
    const d = Math.hypot(carX - cyc.pos.x, carZ - cyc.pos.z);
    if (cyc.hitCooldown <= 0 && d < 1.92 && speedKmh > 3.0) {
      cyc.hitCooldown = 4.0;
      cyc.dodgeOffset = cyc.laneOffset < 0 ? -1.45 : 1.45;
      raceState.counts.cyclistHits++;
      recordDrivingEvent('🚲 HIT CYCLIST! (撞到單車手)', -250, 8.0, 'penalty');
    } else if (cyc.hitCooldown <= 0 && cyc.passRewardCooldown <= 0 && d >= 2.35 && d <= 4.6 && speedKmh > 28) {
      cyc.passRewardCooldown = 14.0;
      raceState.counts.skillBonuses++;
      recordDrivingEvent('✓ Safe Cyclist Overtake (安全超越單車)', +30, -0.5, 'bonus');
    }
  }

  // 5. HONG KONG ZEBRA CROSSING YIELD / STOP RULE (斑馬線停車讓行人)
  const elZebraAlert = document.getElementById('zebra-alert-banner');
  let activeAlertHtml = '';
  let activeAlertState = '';

  for (const zc of world.zebraCrossings) {
    const dx = zc.pos.x - carX;
    const dz = zc.pos.z - carZ;
    const dist = Math.hypot(dx, dz);
    // Positive aheadDist means zebra crossing is ahead of the vehicle
    const aheadDist = dx * carFwdX + dz * carFwdZ;

    if (dist > 36) {
      // Reset crossing visit flags once vehicle leaves zone
      if (dist > 44) {
        zc.playerStoppedBefore = false;
        zc.yieldRewarded = false;
      }
      continue;
    }

    if (zc.pedestrianOnCrossing) {
      // Approaching within 4m..28m ahead of crossing
      if (aheadDist > 3.2 && aheadDist < 28) {
        if (speedKmh < 8.5) {
          zc.playerStoppedBefore = true;
          if (!zc.yieldRewarded) {
            zc.yieldRewarded = true;
            raceState.counts.zebraYields++;
            recordDrivingEvent('✓ Yielded Before Zebra Crossing (斑馬線禮讓行人)', +50, -1.5, 'bonus');
          }
        }
        if (zc.playerStoppedBefore) {
          activeAlertHtml = `✓ ZEBRA YIELD VERIFIED — ${zc.name}`;
          activeAlertState = 'safe';
        } else {
          activeAlertHtml = `⚠️ ZEBRA CROSSING ${Math.round(aheadDist)}m — STOP / SLOW BELOW 8 KM/H FOR PEDESTRIANS!`;
          activeAlertState = 'warn';
        }
      }

      // Crossing right over the zebra stripes without having stopped!
      if (dist < 4.5 && speedKmh > 11.5 && !zc.playerStoppedBefore && zc.violationCooldown <= 0) {
        zc.violationCooldown = 6.0;
        raceState.counts.zebraViolations++;
        recordDrivingEvent('🚨 DID NOT STOP BEFORE ZEBRA CROSSING! (衝斑馬線)', -150, 5.0, 'penalty');
      }
    }
  }

  if (elZebraAlert) {
    if (activeAlertHtml) {
      elZebraAlert.textContent = activeAlertHtml;
      elZebraAlert.dataset.state = activeAlertState;
      elZebraAlert.classList.remove('hidden');
    } else {
      elZebraAlert.classList.add('hidden');
    }
  }

  // 6. HONG KONG SPEED CAMERA ENFORCEMENT (75 KM/H ESTATE/SCHOOL ZONE)
  for (const sc of world.speedCameras) {
    if (sc.cooldown > 0) continue;
    const d = Math.hypot(carX - sc.pos.x, carZ - sc.pos.z);
    if (d < 8.5 && speedKmh > sc.limitKmh + 3) {
      sc.cooldown = 12.0;
      raceState.counts.speedCameraFlashes++;
      recordDrivingEvent(`📸 Speed Camera Flashed ${Math.round(speedKmh)} km/h! (快相超速)`, -80, 2.0, 'camera_flash');
    }
  }

  // 7. TRAFFIC COLLISION PENALTY (HK Red Taxi / KMB Bus / Minibus)
  if (physics.lastCollision?.hit && physics.lastCollision.hitKind === 'traffic' && trafficCrashCooldown <= 0 && speedKmh > 14) {
    trafficCrashCooldown = 2.8;
    raceState.counts.trafficCollisions++;
    recordDrivingEvent('💥 Traffic Collision (撞到香港巴士/的士)', -120, 4.0, 'penalty');
  }

  // 8. CLEAN TOUGE DRIFT SKILL BONUS
  if (physics.isDrifting && ground.surface === 'asphalt' && speedKmh > 36) {
    driftHoldTimer += dt;
    if (driftHoldTimer >= 1.15) {
      driftHoldTimer = -2.0; // cooldown before next drift bonus
      raceState.counts.skillBonuses++;
      recordDrivingEvent('🔥 Clean V27 AWD Touge Drift!', +40, -0.8, 'bonus');
    }
  } else {
    driftHoldTimer = Math.min(0, driftHoldTimer + dt);
  }
}

// === 8C. RANK & LEADERBOARD MODAL UI ===
function openRankModal(isFinishReport = false, summary = null) {
  const modalEl = document.getElementById('rank-modal');
  if (!modalEl) return;

  const rawMs = summary ? summary.rawMs : raceState.elapsedMs;
  const netMs = summary
    ? summary.netMs
    : Math.max(0, rawMs + (raceState.penaltySec - raceState.bonusSec) * 1000);
  const rankObj = summary
    ? summary.rankObj
    : computeChungHauRank(netMs || 999000, raceState.merit, raceState.counts, raceState.mode);

  document.getElementById('rank-modal-title').textContent = isFinishReport
    ? '🏁 CHUNG HAU ST. OFFICIAL RACE REPORT & RANK'
    : '🏆 CHUNG HAU ST. TIME RANKINGS & DRIVING RECORD';

  const gradeBadge = document.getElementById('rank-grade-letter');
  gradeBadge.textContent = isFinishReport || raceState.elapsedMs > 2000 ? rankObj.grade : '—';
  gradeBadge.style.color = rankObj.color;
  gradeBadge.style.borderColor = rankObj.color;

  document.getElementById('rank-grade-title').textContent = isFinishReport
    ? rankObj.title
    : 'Race Whole Chung Hau St. (1.96 km) — Fast Time + Clean HK Driving = S+ Rank';

  document.getElementById('rank-raw-time').textContent = formatTime(rawMs);
  const netAdj = raceState.penaltySec - raceState.bonusSec;
  document.getElementById('rank-pen-time').textContent = `${netAdj >= 0 ? '+' : ''}${netAdj.toFixed(1)}s`;
  document.getElementById('rank-net-time').textContent = formatTime(netMs);
  document.getElementById('rank-merit-pts').textContent = `${raceState.merit} PTS`;

  const c = raceState.counts;
  document.getElementById('rank-breakdown').innerHTML = `
    <div>🚶 Pedestrians Hit (-300 / +10s): <strong>${c.pedestrianHits}</strong></div>
    <div>🚲 Cyclists Hit (-250 / +8s): <strong>${c.cyclistHits}</strong></div>
    <div>🦓 Zebra Crossings Ignored (-150 / +5s): <strong>${c.zebraViolations}</strong></div>
    <div>🧱 Rolled Onto Footpath (-80 / +2.5s): <strong>${c.footpathRollOns}</strong></div>
    <div>📸 Speed Cameras / Crashes: <strong>${c.speedCameraFlashes + c.trafficCollisions}</strong></div>
    <div style="color:#4ade80;">✓ Zebra Yields &amp; 4WD Skill Bonuses: <strong>${c.zebraYields + c.skillBonuses}</strong></div>
  `;

  const board = loadLeaderboard();
  document.getElementById('rank-leaderboard-rows').innerHTML = board
    .map((row, i) => `
      <tr class="${row.isPlayer ? 'player-row' : ''}">
        <td>#${i + 1}</td>
        <td><strong>${row.rank}</strong></td>
        <td>${row.driver}</td>
        <td>${formatTime(row.netMs)}</td>
        <td>${row.merit}</td>
      </tr>
    `)
    .join('');

  modalEl.classList.remove('hidden');
}

function closeRankModal() {
  document.getElementById('rank-modal')?.classList.add('hidden');
}

function toggleRankModal() {
  const m = document.getElementById('rank-modal');
  if (!m) return;
  if (m.classList.contains('hidden')) openRankModal(false);
  else closeRankModal();
}

function formatTime(ms) {
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(tenths).padStart(2, '0')}`;
}

// === 9. GTA 6 DYNAMIC CAMERA CONTROLLER ===
function updateGTACamera(dt, input) {
  // Auto-recenter free-look orbit after 1.6s when driving
  if (!isPointerDragging && performance.now() - lastOrbitInteraction > 1600 && physics.speedKmh > 3) {
    camOrbitYaw *= Math.exp(-3.4 * dt);
    camOrbitPitch += (0.08 - camOrbitPitch) * Math.min(1, 3.0 * dt);
  }

  const carPos = physics.pos;
  const lookBackOffset = input.lookBack ? Math.PI : 0;
  const camAngle = physics.heading + camOrbitYaw + lookBackOffset;
  const fwdX = Math.sin(camAngle);
  const fwdZ = Math.cos(camAngle);

  // Dynamic FOV warp with speed & REEV Overboost!
  const targetFov = 60 + Math.min(18, physics.speedKmh * 0.11) + (physics.isBoosting ? 5.5 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, 6.0 * dt);
  camera.updateProjectionMatrix();

  if (cameraMode === 2) {
    // Hood & Bullbar Off-Road POV (great with Street View AR Backdrop too!)
    const hoodPos = new THREE.Vector3(0, 1.56, 0.72).applyQuaternion(carModel.root.quaternion).add(carPos);
    const hoodLook = new THREE.Vector3(0, 1.38, 16.0).applyQuaternion(carModel.root.quaternion).add(carPos);
    camera.position.copy(hoodPos);
    camera.lookAt(hoodLook);
    return;
  }

  if (cameraMode === 3) {
    // Action Front-Left 4x4 Coilover & Mud-Terrain Wheel Cam
    const wheelCamPos = new THREE.Vector3(1.52, 0.82, -0.45).applyQuaternion(carModel.root.quaternion).add(carPos);
    const wheelLook = new THREE.Vector3(0.85, 0.65, 6.5).applyQuaternion(carModel.root.quaternion).add(carPos);
    camera.position.copy(wheelCamPos);
    camera.lookAt(wheelLook);
    return;
  }

  // GTA Chase Cam (Mode 0 = tight cinematic low chase, Mode 1 = wide touge chase)
  const dist = cameraMode === 0 ? 6.6 : 9.4;
  const height = (cameraMode === 0 ? 2.35 : 3.45) + Math.sin(camOrbitPitch) * 3.2;
  // Subtle lateral swing on steering/drift so you see the boxy side profile of the glossy black iCAR V27!
  const driftSwing = -physics.steerAngle * 1.15;
  const rightX = -Math.cos(camAngle);
  const rightZ = Math.sin(camAngle);

  const desiredPos = new THREE.Vector3(
    carPos.x - fwdX * dist + rightX * driftSwing,
    carPos.y + height,
    carPos.z - fwdZ * dist + rightZ * driftSwing
  );

  // Prevent camera clipping beneath steep Chung Hau Street uphill terrain
  const camGround = world.getGroundInfo(desiredPos.x, desiredPos.z).height;
  if (desiredPos.y < camGround + 0.95) {
    desiredPos.y = camGround + 0.95;
  }

  const desiredLook = new THREE.Vector3(
    carPos.x + Math.sin(physics.heading) * 2.6,
    carPos.y + 1.28,
    carPos.z + Math.cos(physics.heading) * 2.6
  );

  if (!camInitialized) {
    smoothedCamPos.copy(desiredPos);
    smoothedCamLook.copy(desiredLook);
    camInitialized = true;
  } else {
    smoothedCamPos.lerp(desiredPos, Math.min(1, 10.5 * dt));
    smoothedCamLook.lerp(desiredLook, Math.min(1, 14.0 * dt));
  }

  camera.position.copy(smoothedCamPos);
  camera.lookAt(smoothedCamLook);
}

// === 10. GTA 6 GPS RADAR MINIMAP RENDERER ===
const minimapCanvas = document.getElementById('minimap-canvas');
const mmCtx = minimapCanvas.getContext('2d');

function renderGTAMinimap() {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  mmCtx.clearRect(0, 0, w, h);

  // Dark translucent GTA radar background
  mmCtx.fillStyle = 'rgba(11, 17, 29, 0.92)';
  mmCtx.fillRect(0, 0, w, h);

  mmCtx.save();
  // Position player arrow slightly below center like GTA 6 radar, rotating map so player heading points UP!
  mmCtx.translate(w * 0.5, h * 0.62);
  // In our world: +Z is forward at heading=0, +X is Left, -X is Right.
  // On 2D canvas with player facing UP (0, -1):
  // World offset (dx, dz): when heading=0, ahead (+dz) -> canvas -y; left (+dx) -> canvas -x!
  // Let's verify: world right is (-dx), which maps to canvas +x!
  const scale = 0.42; // pixels per meter
  mmCtx.rotate(physics.heading);

  const px = physics.pos.x;
  const pz = physics.pos.z;
  const toCanvasX = (wx) => -(wx - px) * scale;
  const toCanvasY = (wz) => -(wz - pz) * scale;

  // Draw real Ho Man Tin building footprints
  mmCtx.fillStyle = 'rgba(71, 85, 105, 0.55)';
  for (const poly of world.buildingMinimapPolys) {
    if (Math.abs(poly[0].x - px) > 260 || Math.abs(poly[0].z - pz) > 260) continue;
    mmCtx.beginPath();
    mmCtx.moveTo(toCanvasX(poly[0].x), toCanvasY(poly[0].z));
    for (let i = 1; i < poly.length; i++) {
      mmCtx.lineTo(toCanvasX(poly[i].x), toCanvasY(poly[i].z));
    }
    mmCtx.closePath();
    mmCtx.fill();
  }

  // Draw Off-Road Ho Man Tin Rocky Trail (Amber dashed/dirt line)
  mmCtx.strokeStyle = '#d97706';
  mmCtx.lineWidth = 4;
  mmCtx.beginPath();
  world.offroadSamples.forEach((s, i) => {
    const cx = toCanvasX(s.pos.x), cy = toCanvasY(s.pos.z);
    if (i === 0) mmCtx.moveTo(cx, cy);
    else mmCtx.lineTo(cx, cy);
  });
  mmCtx.stroke();

  // Draw Main Chung Hau Street + Fat Kwong Street Circuit
  mmCtx.strokeStyle = '#cbd5e1';
  mmCtx.lineWidth = 6.5;
  mmCtx.lineJoin = 'round';
  mmCtx.beginPath();
  world.roadSamples.forEach((s, i) => {
    const cx = toCanvasX(s.pos.x), cy = toCanvasY(s.pos.z);
    if (i === 0) mmCtx.moveTo(cx, cy);
    else mmCtx.lineTo(cx, cy);
  });
  mmCtx.closePath();
  mmCtx.stroke();

  // Highlight active race GPS route checkpoint
  if (raceState.active) {
    const targetCp = world.checkpoints[raceState.nextCp];
    mmCtx.fillStyle = targetCp.isChungHauFinish ? '#f59e0b' : '#22c55e';
    mmCtx.beginPath();
    mmCtx.arc(toCanvasX(targetCp.pos.x), toCanvasY(targetCp.pos.z), 7.0, 0, Math.PI * 2);
    mmCtx.fill();
  }

  // Draw Zebra Crossings on GTA Minimap (Amber/White warning bands)
  for (const zc of world.zebraCrossings) {
    mmCtx.fillStyle = zc.pedestrianOnCrossing ? '#fbbf24' : '#e2e8f0';
    mmCtx.fillRect(toCanvasX(zc.pos.x) - 4, toCanvasY(zc.pos.z) - 2, 8, 4);
  }

  // Draw Road Cyclists (Bright Lime Dots) & Pedestrians (Yellow Micro-Dots)
  mmCtx.fillStyle = '#a3e635';
  for (const cyc of world.cyclists) {
    mmCtx.beginPath();
    mmCtx.arc(toCanvasX(cyc.pos.x), toCanvasY(cyc.pos.z), 3.1, 0, Math.PI * 2);
    mmCtx.fill();
  }

  // Draw AI HK Traffic & Rivals
  for (const tv of world.trafficVehicles) {
    if (!tv.mesh.visible) continue;
    mmCtx.fillStyle = tv.isRival ? '#38bdf8' : '#f43f5e';
    mmCtx.beginPath();
    mmCtx.arc(toCanvasX(tv.pos.x), toCanvasY(tv.pos.z), tv.isRival ? 4.2 : 3.0, 0, Math.PI * 2);
    mmCtx.fill();
  }

  mmCtx.restore();

  // Player GTA Arrow Icon at (w*0.5, h*0.62)
  mmCtx.save();
  mmCtx.translate(w * 0.5, h * 0.62);
  mmCtx.fillStyle = '#ffffff';
  mmCtx.strokeStyle = '#0f172a';
  mmCtx.lineWidth = 2;
  mmCtx.beginPath();
  mmCtx.moveTo(0, -9);
  mmCtx.lineTo(7, 7);
  mmCtx.lineTo(0, 3.5);
  mmCtx.lineTo(-7, 7);
  mmCtx.closePath();
  mmCtx.fill();
  mmCtx.stroke();
  mmCtx.restore();
}

// === 11. HUD DOM REFERENCES & TOASTS ===
const elSpeed = document.getElementById('hud-speed');
const elGear = document.getElementById('hud-gear');
const elBoostBar = document.getElementById('hud-boost-fill');
const elRpmBar = document.getElementById('hud-rpm-fill');
const elStreet = document.getElementById('hud-street-name');
const elLandmark = document.getElementById('hud-landmark');
const elElevation = document.getElementById('hud-elevation');
const elSurface = document.getElementById('hud-surface');
const elLap = document.getElementById('hud-lap');
const elTimer = document.getElementById('hud-timer');
const elBest = document.getElementById('hud-best');
const elCpLabel = document.getElementById('hud-cp-label');
const elMerit = document.getElementById('hud-merit');
const elPenalty = document.getElementById('hud-penalty');
const elToast = document.getElementById('hud-toast');

let toastTimer = null;
function showToast(msg) {
  if (!elToast) return;
  elToast.textContent = msg;
  elToast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.remove('visible'), 2700);
}

// Wire UI Toolbar & Teleport Buttons
document.getElementById('btn-race')?.addEventListener('click', () => startWholeChungHauSprint());
document.getElementById('btn-circuit')?.addEventListener('click', () => startFullCircuitRace());
document.getElementById('btn-freeroam')?.addEventListener('click', () => setFreeRoam());
document.getElementById('btn-ranks')?.addEventListener('click', () => openRankModal(false));
document.getElementById('btn-rank-close')?.addEventListener('click', () => closeRankModal());
document.getElementById('btn-rank-retry')?.addEventListener('click', () => startWholeChungHauSprint());
document.getElementById('btn-cam')?.addEventListener('click', () => {
  cameraMode = (cameraMode + 1) % cameraModeNames.length;
  showToast(`Camera: ${cameraModeNames[cameraMode]}`);
});
document.getElementById('btn-sv-mode')?.addEventListener('click', () => {
  const next = svSync.cycleViewMode();
  applySvVisualMode(next);
  const gps = worldToGps(physics.pos.x, physics.pos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), true);
});
document.getElementById('btn-sv-sync')?.addEventListener('click', () => {
  const gps = worldToGps(physics.pos.x, physics.pos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), true);
  showToast('Google Street View snapped to vehicle GPS!');
});
document.getElementById('btn-night')?.addEventListener('click', () => toggleNightMode());

// Google Maps API Key Modal
const modal = document.getElementById('gmap-modal');
const keyInput = document.getElementById('gmap-key-input');
document.getElementById('btn-gmap-key')?.addEventListener('click', () => {
  keyInput.value = svSync.apiKey;
  modal.classList.remove('hidden');
});
document.getElementById('btn-gmap-close')?.addEventListener('click', () => {
  modal.classList.add('hidden');
});
document.getElementById('btn-gmap-save')?.addEventListener('click', () => {
  svSync.initGoogleMapsJsApi(keyInput.value);
  modal.classList.add('hidden');
  const gps = worldToGps(physics.pos.x, physics.pos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), true);
  showToast(keyInput.value.trim() ? 'Google Maps JS StreetView 60fps enabled!' : 'Using keyless Google Street View mode');
});

// Quick Chung Hau Street Landmark Teleports
document.querySelectorAll('[data-tp]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tVal = parseFloat(btn.dataset.tp);
    setFreeRoam();
    teleportToCurveT(tVal, -1.8);
    showToast(`Teleported to ${btn.textContent}`);
  });
});

function handleResize() {
  const viewport = document.getElementById('viewport-3d');
  const w = viewport.clientWidth || window.innerWidth;
  const h = viewport.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', handleResize);

// Initialize Ranked Whole Chung Hau St. Sprint!
startWholeChungHauSprint();
handleResize();

// === 12. MAIN 60FPS ANIMATION LOOP ===
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const input = pollControls();
  world.updateTraffic(dt, raceState.active);
  world.updateRoadHazards(dt, now * 0.001);
  physics.update(dt, input);

  // Move directional shadow frustum with iCAR V27 so glossy shadows stay razor-sharp everywhere on Chung Hau St!
  sunLight.position.set(physics.pos.x - 75, physics.pos.y + 125, physics.pos.z + 85);
  sunLight.target.position.copy(physics.pos);

  // Emit tire smoke on GTA handbrake drift or mud-terrain dust on No.12 Hill Off-Road Trail
  const isOffroad = physics.surfaceType === 'offroad';
  if ((physics.isDrifting || (isOffroad && physics.speedKmh > 18)) && Math.random() < 0.65) {
    for (const rearIdx of [2, 3]) {
      const wp = new THREE.Vector3();
      carModel.wheels[rearIdx].steerHub.getWorldPosition(wp);
      emitWheelSmoke(wp.x, wp.y - 0.25, wp.z, isOffroad);
    }
  }
  updateSmoke(dt);

  const ground = world.getGroundInfo(physics.pos.x, physics.pos.z);
  checkDrivingRulesAndPenalties(dt, ground);

  updateGTACamera(dt, input);
  updateRaceProgress();

  // Live GPS & Google Maps Street View Sync
  const gps = worldToGps(physics.pos.x, physics.pos.z);
  const compassDeg = headingToCompassDeg(physics.heading);
  svSync.syncNow(gps.lat, gps.lon, compassDeg, false);

  // Audio update
  sound.update(physics.speedKmh, input.throttle, physics.isDrifting, isOffroad, physics.isBoosting);

  // HUD Telemetry Update
  elSpeed.textContent = Math.round(physics.speedKmh);
  elGear.textContent = physics.gear;
  elBoostBar.style.width = `${Math.round(physics.boostEnergy * 100)}%`;
  elRpmBar.style.width = `${Math.round(physics.rpmNorm * 100)}%`;
  elStreet.textContent = ground.roadName;
  elLandmark.textContent = world.getNearestLandmarkName(ground.nearestSample.t);
  const realAltMeters = Math.round(35 + physics.pos.y / 0.92);
  const gradePct = Math.round(physics.roadGrade * 100);
  elElevation.textContent = `ALT ${realAltMeters}m · GRADE ${gradePct >= 0 ? '+' : ''}${gradePct}%`;

  const isFootpath = ground.surface === 'footpath';
  elSurface.textContent = isFootpath
    ? '⚠️ ON FOOTPATH (-PTS!)'
    : (isOffroad ? '4WD MUD-TERRAIN · OFF-ROAD' : (physics.isDrifting ? 'AWD DRIFT SLIP' : '4WD ASPHALT GRIP'));
  elSurface.dataset.state = isFootpath ? 'drift' : (isOffroad ? 'offroad' : (physics.isDrifting ? 'drift' : 'normal'));

  if (elMerit) {
    elMerit.textContent = `${raceState.merit} PTS`;
    elMerit.style.color = raceState.merit >= 800 ? '#4ade80' : (raceState.merit >= 500 ? '#fbbf24' : '#f87171');
  }
  if (elPenalty) {
    const netAdj = raceState.penaltySec - raceState.bonusSec;
    elPenalty.textContent = `${netAdj >= 0 ? '+' : ''}${netAdj.toFixed(1)}s PEN`;
    elPenalty.style.color = netAdj <= 0 ? '#38bdf8' : '#fb7185';
  }

  if (raceState.active) {
    elLap.textContent = raceState.mode === 'chung_hau_sprint'
      ? `STAGE ${Math.min(6, raceState.nextCp)}/6`
      : `LAP ${raceState.lap}/${raceState.totalLaps}`;
    elTimer.textContent = formatTime(raceState.elapsedMs);
    elBest.textContent = raceState.bestNetMs ? `BEST ${formatTime(raceState.bestNetMs)}` : 'RANK TARGET ≤01:18 (S+)';
    elCpLabel.textContent = world.checkpoints[raceState.nextCp].label;
  } else {
    elLap.textContent = 'FREE ROAM';
    elTimer.textContent = '455 HP REEV';
    elBest.textContent = 'iCAR V27 4WD';
    elCpLabel.textContent = 'Explore Chung Hau St — Watch Zebra Crossings, Cyclists & Footpaths!';
  }

  renderGTAMinimap();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
