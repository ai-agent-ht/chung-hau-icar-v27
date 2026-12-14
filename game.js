// game.js — Next-Gen GTA 6 Visual Pipeline (Sky + UnrealBloom), Driving Discipline, & Q/P FPS Street Brawler
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { createICarV27 } from './icar_v27.js';
import { GTAOffroadVehiclePhysics } from './physics.js';
import { buildChungHauWorld, worldToGps, headingToCompassDeg } from './world_chunghau.js';
import { GoogleStreetViewSync } from './streetview_sync.js';
import { ORIGIN_GPS } from './chunghau_data.js';

// === 1. SYNTHESIZED WEB AUDIO (REEV Dual-Motor + Tire Screech + Fist Punch Whoosh & KO Impact!) ===
class GameAudioEngine {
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
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);

      this.motorOsc = this.ctx.createOscillator();
      this.motorOsc.type = 'sawtooth';
      this.motorFilter = this.ctx.createBiquadFilter();
      this.motorFilter.type = 'lowpass';
      this.motorFilter.frequency.value = 320;
      this.motorGain = this.ctx.createGain();
      this.motorGain.gain.value = 0.05;
      this.motorOsc.connect(this.motorFilter);
      this.motorFilter.connect(this.motorGain);
      this.motorGain.connect(this.master);
      this.motorOsc.start();

      this.whineOsc = this.ctx.createOscillator();
      this.whineOsc.type = 'sine';
      this.whineGain = this.ctx.createGain();
      this.whineGain.gain.value = 0.02;
      this.whineOsc.connect(this.whineGain);
      this.whineGain.connect(this.master);
      this.whineOsc.start();

      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = noiseBuf;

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

  updateDriving(speedKmh, throttle, isDrifting, isOffroad, isBoosting, onFoot) {
    if (!this.started || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const t = this.ctx.currentTime;
    if (onFoot) {
      // Quiet idle hum when parked on foot
      this.motorGain.gain.setTargetAtTime(0.015, t, 0.08);
      this.whineGain.gain.setTargetAtTime(0.0, t, 0.08);
      this.screechGain.gain.setTargetAtTime(0.0, t, 0.05);
      return;
    }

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

  playPunchSwing() {
    this.init();
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(520, now);
    filt.frequency.exponentialRampToValueAtTime(190, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.16);
  }

  playPunchHit(isKO = false) {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Heavy sub-bass thud + crisp slap crack!
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isKO ? 175 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (isKO ? 0.26 : 0.14));
    g.gain.setValueAtTime(isKO ? 0.55 : 0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isKO ? 0.28 : 0.16));
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.30);

    if (isKO) {
      // GTA KO Cash/Bounty Chime!
      [523.25, 659.25, 1046.5].forEach((freq, i) => {
        const bell = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bell.type = 'sine';
        bell.frequency.value = freq;
        const st = now + 0.06 + i * 0.07;
        bg.gain.setValueAtTime(0.16, st);
        bg.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
        bell.connect(bg);
        bg.connect(this.master);
        bell.start(st);
        bell.stop(st + 0.25);
      });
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

// === 2. NEXT-GEN RENDERER, PHYSICAL SKY & UNREAL BLOOM POST-PROCESSING ===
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
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 6000);
scene.add(camera); // camera added to scene so First-Person 3D Arms render cleanly as children of camera!

// Post-Processing Composer (ACES + HDR UnrealBloom for Headlights, Taillights & HK Neon Signs!)
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.42, // subtle next-gen bloom strength
  0.38, // tight radius
  0.88  // high threshold so only HDR lights/neon/sparks bloom!
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Physical Atmospheric Sky (Default: GTA 6 Golden-Hour Kowloon Sunset!)
const sky = new Sky();
sky.scale.setScalar(3200);
sky.frustumCulled = false;
scene.add(sky);

const hemiLight = new THREE.HemisphereLight(0xffd6a5, 0x2b3340, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffb870, 3.2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 8;
sunLight.shadow.camera.far = 340;
const dShadow = 52;
sunLight.shadow.camera.left = -dShadow;
sunLight.shadow.camera.right = dShadow;
sunLight.shadow.camera.top = dShadow;
sunLight.shadow.camera.bottom = -dShadow;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);
scene.add(sunLight.target);

// 3 Lighting Presets: 0 = GTA 6 Golden Sunset (Default!), 1 = Kowloon Neon Night, 2 = Bright HK Noon
let timePresetIdx = 0;
const timePresets = [
  {
    name: 'GTA Golden Sunset',
    elevation: 6.2,
    azimuth: 238,
    turbidity: 7.5,
    rayleigh: 2.8,
    sunColor: 0xffa95c,
    sunIntensity: 3.3,
    hemiSky: 0xffcda2,
    hemiGround: 0x282c37,
    hemiInt: 0.92,
    fogColor: 0xd98a6c,
    fogDensity: 0.0011,
    exposure: 1.06,
    bloom: 0.45
  },
  {
    name: 'HK Neon Night',
    elevation: -6.0,
    azimuth: 230,
    turbidity: 4.0,
    rayleigh: 0.4,
    sunColor: 0x475569,
    sunIntensity: 0.35,
    hemiSky: 0x1e293b,
    hemiGround: 0x090d16,
    hemiInt: 0.38,
    fogColor: 0x080e1c,
    fogDensity: 0.0016,
    exposure: 1.24,
    bloom: 0.68
  },
  {
    name: 'HK Clear Noon',
    elevation: 48.0,
    azimuth: 165,
    turbidity: 3.8,
    rayleigh: 1.35,
    sunColor: 0xfff8eb,
    sunIntensity: 2.9,
    hemiSky: 0xdbeafe,
    hemiGround: 0x3a433b,
    hemiInt: 1.15,
    fogColor: 0xa6ccf0,
    fogDensity: 0.0009,
    exposure: 1.02,
    bloom: 0.34
  }
];

let envTexture = null;
const sunDirVec = new THREE.Vector3();

function applyTimePreset(idx, worldRef = null, carRef = null) {
  const p = timePresets[idx];
  const skyUniforms = sky.material.uniforms;
  skyUniforms['turbidity'].value = p.turbidity;
  skyUniforms['rayleigh'].value = p.rayleigh;
  skyUniforms['mieCoefficient'].value = 0.006;
  skyUniforms['mieDirectionalG'].value = 0.82;

  const phi = THREE.MathUtils.degToRad(90 - p.elevation);
  const theta = THREE.MathUtils.degToRad(p.azimuth);
  sunDirVec.setFromSphericalCoords(1, phi, theta);
  skyUniforms['sunPosition'].value.copy(sunDirVec);

  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunIntensity;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiInt;
  renderer.toneMappingExposure = p.exposure;
  bloomPass.strength = p.bloom;

  if (svSync?.viewMode !== 'ar_backdrop') {
    sky.visible = true;
    scene.background = new THREE.Color(p.fogColor);
    renderer.setClearColor(p.fogColor, 1);
    scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
  }

  // Generate Real Physical Atmospheric + Neon City Reflection Cubemap!
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const envSky = new Sky();
    envSky.scale.setScalar(500);
    envSky.material.uniforms['turbidity'].value = p.turbidity;
    envSky.material.uniforms['rayleigh'].value = p.rayleigh;
    envSky.material.uniforms['mieCoefficient'].value = 0.006;
    envSky.material.uniforms['mieDirectionalG'].value = 0.82;
    envSky.material.uniforms['sunPosition'].value.copy(sunDirVec);
    envScene.add(envSky);

    // Add glowing neon city horizon strips so glossy black clearcoat catches vibrant Kowloon reflections!
    const stripColors = [0xff2a85, 0x00f0ff, 0xffaa33, 0xffffff, 0x38bdf8];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const neonCard = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 20),
        new THREE.MeshBasicMaterial({ color: stripColors[i % stripColors.length], side: THREE.DoubleSide })
      );
      neonCard.position.set(Math.cos(ang) * 60, 12, Math.sin(ang) * 60);
      neonCard.lookAt(0, 10, 0);
      envScene.add(neonCard);
    }

    if (envTexture) envTexture.dispose();
    envTexture = pmrem.fromScene(envScene, 0.015).texture;
    pmrem.dispose();
    scene.environment = envTexture;
  } catch (envErr) {
    console.warn('PMREM reflection map skipped:', envErr);
  }

  if (carRef) carRef.updateEnvMap(envTexture);
  if (worldRef) worldRef.updateEnvMap(envTexture);

  const btnNight = document.getElementById('btn-night');
  if (btnNight) btnNight.textContent = `Atmosphere: ${p.name}`;
}

// === 3. BUILD 3D FIRST-PERSON BRAWLER ARMS & FISTS (Attached to Camera for On-Foot Mode!) ===
function buildFirstPersonFists() {
  const fpsGroup = new THREE.Group();
  fpsGroup.visible = false;

  const jacketMat = new THREE.MeshPhysicalMaterial({ color: 0x101318, roughness: 0.3, clearcoat: 0.5 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2b181, roughness: 0.5 });
  const redWrapMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

  const makeArm = (isLeft) => {
    const s = isLeft ? -1 : 1; // In camera local space (-Z forward, +X right, -X left, +Y up)
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.27, -0.26, -0.44);

    // Forearm sleeve
    const sleeve = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.11, 0.36, 3, 0.035), jacketMat);
    sleeve.position.set(0, -0.04, 0.14);
    sleeve.rotation.x = 0.32;
    sleeve.rotation.y = -s * 0.18;
    pivot.add(sleeve);

    // Wrist wrap
    const wrap = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.095, 0.07, 2, 0.02), redWrapMat);
    wrap.position.set(-s * 0.03, 0.02, -0.03);
    pivot.add(wrap);

    // Sculpted Fist + Knuckles + Tactical Half-Glove
    const fist = new THREE.Mesh(new RoundedBoxGeometry(0.115, 0.105, 0.13, 3, 0.035), skinMat);
    fist.position.set(-s * 0.04, 0.04, -0.11);
    pivot.add(fist);

    const gloveBack = new THREE.Mesh(new RoundedBoxGeometry(0.118, 0.06, 0.09, 2, 0.02), gloveMat);
    gloveBack.position.set(-s * 0.04, 0.065, -0.09);
    pivot.add(gloveBack);

    fpsGroup.add(pivot);
    return pivot;
  };

  const leftFist = makeArm(true);
  const rightFist = makeArm(false);
  camera.add(fpsGroup);

  return { fpsGroup, leftFist, rightFist };
}

// === 4. INITIALIZE WORLD, VEHICLE, AUDIO & STREET VIEW ===
const svSync = new GoogleStreetViewSync({
  container: document.getElementById('sv-panel'),
  frameA: document.getElementById('sv-frame-a'),
  frameB: document.getElementById('sv-frame-b'),
  jsPanoDiv: document.getElementById('sv-js-pano'),
  statusBadge: document.getElementById('sv-status-text'),
  coordsLabel: document.getElementById('sv-coords'),
  externalLink: document.getElementById('sv-open-ext')
});

applyTimePreset(0);
const world = buildChungHauWorld(scene, envTexture);
const carModel = createICarV27(envTexture);
scene.add(carModel.root);

const physics = new GTAOffroadVehiclePhysics(carModel, world);
const sound = new GameAudioEngine();
const fpsArms = buildFirstPersonFists();

// Optional Google Photorealistic 3D Tiles Streaming (T key / button)
let photorealTiles = null;
let tilesMode = 'off'; // 'off' | 'hybrid' | 'photoreal'

async function cyclePhotorealTiles() {
  if (!svSync.apiKey) {
    document.getElementById('gmap-modal')?.classList.remove('hidden');
    showToast('Enter a Google Maps API Key (with Map Tiles API enabled) to stream 3D Tiles!');
    return;
  }
  const order = ['off', 'hybrid', 'photoreal'];
  tilesMode = order[(order.indexOf(tilesMode) + 1) % order.length];

  if (tilesMode !== 'off' && !photorealTiles) {
    try {
      const { PhotorealTiles } = await import('./photoreal_tiles.js');
      photorealTiles = new PhotorealTiles({
        scene,
        camera,
        renderer,
        apiKey: svSync.apiKey,
        originGps: ORIGIN_GPS,
        baseElevation: 35.0,
        attributionEl: document.getElementById('tiles-attribution'),
        onError: (msg) => showToast(msg)
      });
    } catch (err) {
      console.error('3D Tiles load failed:', err);
      tilesMode = 'off';
      showToast('Failed to load 3D Tiles renderer module.');
      return;
    }
  }
  if (photorealTiles) {
    photorealTiles.setVisible(tilesMode !== 'off');
    photorealTiles.setNight(timePresetIdx === 1);
  }
  world.setProceduralCityVisible(tilesMode !== 'photoreal');

  const btnTiles = document.getElementById('btn-3d-tiles');
  if (btnTiles) btnTiles.textContent = `🏙️ 3D Tiles: ${tilesMode.toUpperCase()} [T]`;
  showToast(`Google Photorealistic 3D Tiles: ${tilesMode.toUpperCase()}`);
}

// === 5. PLAYER ON-FOOT FIRST-PERSON STATE (Q to Exit/Enter Car, P / Left-Click to Punch!) ===
const playerFoot = {
  active: false, // false = driving iCAR V27, true = On-Foot First-Person Mode!
  pos: new THREE.Vector3(),
  velY: 0,
  grounded: true,
  yaw: 0,
  pitch: 0,
  walkCycle: 0,
  hp: 100,
  armor: 100,
  regenTimer: 0,
  // Punch Combo State
  punchTimer: 0,
  punchDuration: 0.26,
  comboStep: 0, // 0 = Left Jab, 1 = Right Cross, 2 = Heavy Uppercut!
  punchHand: 'left',
  cameraShake: 0,
  hitStopTimer: 0,
  cash: 1500
};

function toggleExitEnterVehicle() {
  if (!playerFoot.active) {
    // Exit the iCAR V27! (Brake car cleanly and step out driver's right door!)
    if (physics.speedKmh > 42) {
      showToast('Slow down below 40 km/h before jumping out of the iCAR V27!');
      return;
    }
    physics.vel.set(0, 0, 0);
    physics.speedKmh = 0;

    // Right-hand HK driver door offset (-X local is Right!)
    const exitOffset = new THREE.Vector3(-1.85, 0, 0.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), physics.heading);
    playerFoot.pos.copy(physics.pos).add(exitOffset);
    playerFoot.pos.y = world.getGroundInfo(playerFoot.pos.x, playerFoot.pos.z).height;
    playerFoot.velY = 0;
    playerFoot.yaw = physics.heading;
    playerFoot.pitch = -0.04;
    playerFoot.active = true;

    // Auto-face nearest gangster if one is within 24m!
    const nearG = world.findNearestActiveGangster(playerFoot.pos.x, playerFoot.pos.z);
    if (nearG.gangster && nearG.dist < 24) {
      playerFoot.yaw = Math.atan2(nearG.gangster.pos.x - playerFoot.pos.x, nearG.gangster.pos.z - playerFoot.pos.z);
    }

    fpsArms.fpsGroup.visible = true;
    document.body.dataset.playerMode = 'onfoot';
    showToast('🥊 ON FOOT (FIRST-PERSON) — Move [WASD] · Look [Mouse] · Punch Gangsters [P / Click] · Enter Car [Q]');
  } else {
    // Re-enter the parked iCAR V27!
    const distToCar = playerFoot.pos.distanceTo(physics.pos);
    if (distToCar > 8.5) {
      showToast(`Walk closer to your parked iCAR V27 (${Math.round(distToCar)}m away — follow Cyan Radar Icon!)`);
      return;
    }
    playerFoot.active = false;
    fpsArms.fpsGroup.visible = false;
    carModel.setParkedMode(false);
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
    document.body.dataset.playerMode = 'driving';
    camInitialized = false;
    showToast('🚙 Back in iCAR V27 Off-Road 4WD — Punch the Throttle [W]!');
  }
}

function triggerPlayerPunch() {
  if (!playerFoot.active) return;
  if (playerFoot.punchTimer > 0.05) return; // mid-swing

  const isUppercut = playerFoot.comboStep === 2;
  playerFoot.punchHand = playerFoot.comboStep === 0 ? 'left' : 'right';
  playerFoot.punchDuration = isUppercut ? 0.32 : 0.23;
  playerFoot.punchTimer = playerFoot.punchDuration;
  playerFoot.comboStep = (playerFoot.comboStep + 1) % 3;

  sound.playPunchSwing();

  // Forward look direction in XZ plane
  const lookDir = new THREE.Vector3(Math.sin(playerFoot.yaw), 0, Math.cos(playerFoot.yaw)).normalize();
  const res = world.tryPunchGangster(playerFoot.pos, lookDir, isUppercut);

  if (res.hit) {
    sound.playPunchHit(res.knockedOut);
    playerFoot.cameraShake = res.knockedOut ? 0.16 : 0.075;
    if (res.knockedOut) playerFoot.hitStopTimer = 0.045; // crisp GTA/arcade KO hit-stop!

    // Burst golden/crimson punch sparks!
    for (let s = 0; s < (res.knockedOut ? 14 : 7); s++) {
      emitSpark(res.impactPos.x, res.impactPos.y, res.impactPos.z, res.knockedOut);
    }

    flashHitmarker(res.knockedOut);

    if (res.knockedOut) {
      raceState.counts.gangstersKO++;
      playerFoot.cash += 500;
      recordDrivingEvent(`🥊 KO'd Street Gangster! (+$500 Bounty)`, +250, -3.0, 'bonus');
    } else {
      playerFoot.cash += 100;
      raceState.merit += 50;
      spawnFloatingPopup(isUppercut ? 'UPPERCUT! +50 PTS' : 'HIT! +50 PTS', '#fbbf24');
    }
  }
}

function onGangsterCounterPunch() {
  if (!playerFoot.active) return;
  playerFoot.regenTimer = 4.0;
  playerFoot.cameraShake = 0.11;
  sound.playPunchHit(false);
  triggerScreenFlash('rgba(220, 38, 38, 0.36)');

  if (playerFoot.armor > 0) {
    playerFoot.armor = Math.max(0, playerFoot.armor - 18);
  } else {
    playerFoot.hp = Math.max(15, playerFoot.hp - 16);
  }
}

function flashHitmarker(isKO) {
  const hm = document.getElementById('fps-hitmarker');
  if (!hm) return;
  hm.classList.add('active');
  hm.style.color = isKO ? '#fbbf24' : '#ef4444';
  hm.style.transform = isKO ? 'translate(-50%, -50%) scale(1.45)' : 'translate(-50%, -50%) scale(1.1)';
  setTimeout(() => hm.classList.remove('active'), 150);
}

function spawnFloatingPopup(text, color = '#4ade80') {
  const wrap = document.getElementById('floating-popups');
  if (!wrap) return;
  const div = document.createElement('div');
  div.className = 'bounty-popup';
  div.style.color = color;
  div.textContent = text;
  wrap.appendChild(div);
  setTimeout(() => div.remove(), 1150);
}

function updateOnFootFPS(dt, input, nowSec) {
  // Regenerate health slowly out of combat
  if (playerFoot.regenTimer > 0) {
    playerFoot.regenTimer -= dt;
  } else if (playerFoot.hp < 100) {
    playerFoot.hp = Math.min(100, playerFoot.hp + 12 * dt);
  }

  // Keyboard turning fallback if user hasn't clicked pointer lock
  if (document.pointerLockElement !== canvas && !isPointerDragging) {
    if (keys['ArrowLeft']) playerFoot.yaw += 2.1 * dt;
    if (keys['ArrowRight']) playerFoot.yaw -= 2.1 * dt;
  }

  // First-person WASD movement + Sprint + Jump
  let moveFwd = 0;
  let moveStrafe = 0;
  if (keys['KeyW'] || keys['ArrowUp']) moveFwd += 1;
  if (keys['KeyS'] || keys['ArrowDown']) moveFwd -= 1;
  if (keys['KeyA']) moveStrafe += 1;  // +Left
  if (keys['KeyD']) moveStrafe -= 1;  // -Left = Right

  const speed = input.boost ? 8.4 : 5.2;
  const fwdX = Math.sin(playerFoot.yaw);
  const fwdZ = Math.cos(playerFoot.yaw);
  const leftX = Math.cos(playerFoot.yaw);
  const leftZ = -Math.sin(playerFoot.yaw);

  let vx = fwdX * moveFwd + leftX * moveStrafe;
  let vz = fwdZ * moveFwd + leftZ * moveStrafe;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 0.01) {
    vx = (vx / vLen) * speed;
    vz = (vz / vLen) * speed;
    playerFoot.walkCycle += dt * (input.boost ? 14 : 9.5);
  }

  const nextX = playerFoot.pos.x + vx * dt;
  const nextZ = playerFoot.pos.z + vz * dt;
  const col = world.resolveCollision(nextX, nextZ, 0.45);
  playerFoot.pos.x = col.hit ? col.x : nextX;
  playerFoot.pos.z = col.hit ? col.z : nextZ;

  // Jump & Grounding
  const groundY = world.getGroundInfo(playerFoot.pos.x, playerFoot.pos.z).height;
  if (input.handbrake && playerFoot.grounded) {
    playerFoot.velY = 6.4;
    playerFoot.grounded = false;
  }
  playerFoot.velY -= 18.5 * dt;
  playerFoot.pos.y += playerFoot.velY * dt;
  if (playerFoot.pos.y <= groundY) {
    playerFoot.pos.y = groundY;
    playerFoot.velY = 0;
    playerFoot.grounded = true;
  }

  // First-Person Eye Camera + Walk Head-Bob + Punch Recoil Shake
  const bobY = vLen > 0.1 && playerFoot.grounded ? Math.sin(playerFoot.walkCycle) * 0.045 : 0;
  const bobX = vLen > 0.1 && playerFoot.grounded ? Math.cos(playerFoot.walkCycle * 0.5) * 0.025 : 0;
  playerFoot.cameraShake *= Math.exp(-14 * dt);
  const shakeX = (Math.random() - 0.5) * playerFoot.cameraShake;
  const shakeY = (Math.random() - 0.5) * playerFoot.cameraShake;

  camera.fov += (74 - camera.fov) * Math.min(1, 10 * dt);
  camera.updateProjectionMatrix();

  camera.position.set(
    playerFoot.pos.x + leftX * bobX + shakeX,
    playerFoot.pos.y + 1.68 + bobY + shakeY,
    playerFoot.pos.z + leftZ * bobX
  );

  // Remember Three.js camera looks down local -Z!
  // To face world (sin(yaw), 0, cos(yaw)) = +Z when yaw=0, camera Y rotation is (yaw + Math.PI)!
  const camEuler = new THREE.Euler(playerFoot.pitch, playerFoot.yaw + Math.PI, 0, 'YXZ');
  camera.quaternion.setFromEuler(camEuler);

  // Animate 3D First-Person Brawler Fists!
  const idleSwayX = Math.sin(nowSec * 2.6) * 0.012;
  const idleSwayY = Math.cos(nowSec * 5.2) * 0.01 + bobY * 0.45;

  let leftThrust = 0, rightThrust = 0, uppercutLift = 0;
  if (playerFoot.punchTimer > 0) {
    playerFoot.punchTimer = Math.max(0, playerFoot.punchTimer - dt);
    const prog = 1.0 - playerFoot.punchTimer / playerFoot.punchDuration;
    const curve = Math.sin(prog * Math.PI); // smooth snap out & retract
    if (playerFoot.punchHand === 'left') {
      leftThrust = curve * 0.44;
    } else {
      rightThrust = curve * 0.48;
      if (playerFoot.comboStep === 0) uppercutLift = curve * 0.22; // 3rd hit uppercut!
    }
  }

  fpsArms.leftFist.position.set(-0.25 + idleSwayX + leftThrust * 0.22, -0.25 + idleSwayY + leftThrust * 0.08, -0.42 - leftThrust);
  fpsArms.leftFist.rotation.set(leftThrust * 0.45, -leftThrust * 0.35, 0);

  fpsArms.rightFist.position.set(0.25 - idleSwayX - rightThrust * 0.24, -0.25 + idleSwayY + uppercutLift + rightThrust * 0.08, -0.42 - rightThrust);
  fpsArms.rightFist.rotation.set(rightThrust * 0.5 + uppercutLift * 1.4, rightThrust * 0.38, 0);

  // Keep parked iCAR V27 hazard lights & cyan entry ring pulsing!
  carModel.setParkedMode(true, nowSec);
}

// === 6. TIRE SMOKE & PUNCH IMPACT SPARK PARTICLE POOLS ===
const smokeParticles = [];
const smokeGeo = new THREE.SphereGeometry(0.34, 10, 10);
for (let i = 0; i < 60; i++) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xd1d5db, transparent: true, opacity: 0 });
  const m = new THREE.Mesh(smokeGeo, mat);
  m.visible = false;
  scene.add(m);
  smokeParticles.push({ mesh: m, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, isSpark: false });
}
let smokeCursor = 0;

function emitWheelSmoke(x, y, z, isDirt) {
  const p = smokeParticles[smokeCursor];
  smokeCursor = (smokeCursor + 1) % smokeParticles.length;
  p.isSpark = false;
  p.mesh.position.set(x + (Math.random() - 0.5) * 0.3, y + 0.15, z + (Math.random() - 0.5) * 0.3);
  p.mesh.scale.setScalar(0.55);
  p.mesh.material.color.setHex(isDirt ? 0x9c7a54 : 0xe5e7eb);
  p.mesh.material.opacity = isDirt ? 0.46 : 0.38;
  p.mesh.visible = true;
  p.vx = (Math.random() - 0.5) * 1.4;
  p.vy = 0.9 + Math.random() * 1.1;
  p.vz = (Math.random() - 0.5) * 1.4;
  p.life = 0.001;
  p.maxLife = 0.65 + Math.random() * 0.35;
}

function emitSpark(x, y, z, isGold) {
  const p = smokeParticles[smokeCursor];
  smokeCursor = (smokeCursor + 1) % smokeParticles.length;
  p.isSpark = true;
  p.mesh.position.set(x, y, z);
  p.mesh.scale.setScalar(0.16);
  p.mesh.material.color.setHex(isGold ? 0xfbbf24 : 0xff4444);
  p.mesh.material.opacity = 1.0;
  p.mesh.visible = true;
  p.vx = (Math.random() - 0.5) * 5.5;
  p.vy = 1.5 + Math.random() * 3.8;
  p.vz = (Math.random() - 0.5) * 5.5;
  p.life = 0.001;
  p.maxLife = 0.34 + Math.random() * 0.18;
}

function updateParticles(dt) {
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
    if (p.isSpark) {
      p.vy -= 12 * dt;
      p.mesh.scale.setScalar(0.18 * (1 - prog));
      p.mesh.material.opacity = 1 - prog;
    } else {
      p.mesh.scale.setScalar(0.55 + prog * 1.9);
      p.mesh.material.opacity = (1 - prog) * 0.38;
    }
  }
}

function teleportToCurveT(t, laneShift = -2.2) {
  if (playerFoot.active) {
    playerFoot.active = false;
    fpsArms.fpsGroup.visible = false;
    carModel.setParkedMode(false);
    document.body.dataset.playerMode = 'driving';
  }
  const idx = Math.floor(((t % 1) + 1) % 1 * world.roadSamples.length);
  const s = world.roadSamples[idx];
  const heading = Math.atan2(s.tan.x, s.tan.z);
  const spawnPos = s.pos.clone().addScaledVector(s.right, laneShift);
  physics.reset(spawnPos.x, spawnPos.y + 0.05, spawnPos.z, heading);
  camOrbitYaw = 0;
  camOrbitPitch = 0.08;
  camInitialized = false;
  const gps = worldToGps(spawnPos.x, spawnPos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(heading), true);
}

function applySvVisualMode(mode) {
  svSync.setViewMode(mode);
  const modeBtn = document.getElementById('btn-sv-mode');
  const labels = {
    pip: 'Street View: PIP',
    split: 'Street View: 50/50',
    ar_backdrop: 'Street View: AR',
    hidden: 'Street View: Off'
  };
  if (modeBtn) modeBtn.textContent = labels[mode] || 'Street View';

  if (mode === 'ar_backdrop') {
    sky.visible = false;
    scene.background = null;
    scene.fog = null;
    renderer.setClearColor(0x000000, 0);
    world.worldGroup.visible = false;
  } else {
    world.worldGroup.visible = true;
    sky.visible = true;
    const p = timePresets[timePresetIdx];
    scene.background = new THREE.Color(p.fogColor);
    renderer.setClearColor(p.fogColor, 1);
    scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
  }
  handleResize();
}

// === 7. INPUT CONTROLS (Keyboard + Pointer-Lock FPS Look + GTA Mouse Orbit + Gamepad) ===
const keys = {};
let roofLightsOn = true;
let cameraMode = 0;
const cameraModeNames = ['GTA 6 Low Chase', 'GTA Wide Action', 'Hood & Bullbar POV', '4x4 Coilover Cam'];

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
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    e.preventDefault();
  }
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;

  sound.init();

  if (e.code === 'KeyQ') {
    toggleExitEnterVehicle();
  } else if (e.code === 'KeyP') {
    if (playerFoot.active) {
      triggerPlayerPunch();
    } else {
      showToast('Press [Q] to exit your iCAR V27 first, then press [P] to punch gangsters!');
    }
  } else if (e.code === 'KeyT') {
    cyclePhotorealTiles();
  } else if (e.code === 'KeyM') {
    document.getElementById('gta-menu-drawer')?.classList.toggle('hidden');
  } else if (e.code === 'Tab') {
    toggleRankModal();
  } else if (e.code === 'KeyC' && !playerFoot.active) {
    cameraMode = (cameraMode + 1) % cameraModeNames.length;
    showToast(`Camera: ${cameraModeNames[cameraMode]}`);
  } else if (e.code === 'KeyV') {
    const next = svSync.cycleViewMode();
    applySvVisualMode(next);
    const activePos = playerFoot.active ? playerFoot.pos : physics.pos;
    const activeHeading = playerFoot.active ? playerFoot.yaw : physics.heading;
    const gps = worldToGps(activePos.x, activePos.z);
    svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(activeHeading), true);
  } else if (e.code === 'KeyG') {
    const activePos = playerFoot.active ? playerFoot.pos : physics.pos;
    const activeHeading = playerFoot.active ? playerFoot.yaw : physics.heading;
    const gps = worldToGps(activePos.x, activePos.z);
    svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(activeHeading), true);
    showToast('Google Street View synced to exact GPS spot!');
  } else if (e.code === 'KeyL') {
    roofLightsOn = !roofLightsOn;
    carModel.setRoofLights(roofLightsOn);
    showToast(`6-Pod Roof Off-Road LEDs: ${roofLightsOn ? 'ON' : 'OFF'}`);
  } else if (e.code === 'KeyN') {
    timePresetIdx = (timePresetIdx + 1) % timePresets.length;
    applyTimePreset(timePresetIdx, world, carModel);
    showToast(`Atmosphere: ${timePresets[timePresetIdx].name}`);
  } else if (e.code === 'KeyH' && !playerFoot.active) {
    sound.honk();
  } else if (e.code === 'KeyR') {
    const info = world.getGroundInfo(physics.pos.x, physics.pos.z);
    teleportToCurveT(info.nearestSample.t, -2.0);
    showToast('Vehicle recovered onto Chung Hau Street');
  }
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('pointerdown', (e) => {
  sound.init();
  if (playerFoot.active) {
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
    if (e.button === 0) triggerPlayerPunch();
  } else {
    isPointerDragging = true;
  }
});
window.addEventListener('pointerup', () => { isPointerDragging = false; });

window.addEventListener('pointermove', (e) => {
  if (playerFoot.active) {
    if (document.pointerLockElement === canvas || isPointerDragging || e.buttons === 1) {
      playerFoot.yaw -= e.movementX * 0.0032;
      playerFoot.pitch = THREE.MathUtils.clamp(playerFoot.pitch - e.movementY * 0.0028, -0.85, 0.85);
    }
    return;
  }
  if (!isPointerDragging) return;
  camOrbitYaw -= e.movementX * 0.0055;
  camOrbitPitch = THREE.MathUtils.clamp(camOrbitPitch + e.movementY * 0.004, -0.12, 0.55);
  lastOrbitInteraction = performance.now();
});

const touchState = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
document.querySelectorAll('[data-ctrl]').forEach((btn) => {
  const act = btn.dataset.ctrl;
  const setFlag = (down) => {
    sound.init();
    if (act === 'exit' && down) { toggleExitEnterVehicle(); return; }
    if (act === 'punch' && down) { triggerPlayerPunch(); return; }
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

  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    if (gp.buttons[7]?.value > 0.05) throttle = Math.max(throttle, gp.buttons[7].value);
    if (gp.buttons[6]?.value > 0.05) brake = Math.max(brake, gp.buttons[6].value);
    if (Math.abs(gp.axes[0]) > 0.12) steer = -gp.axes[0];
    if (gp.buttons[5]?.pressed || gp.buttons[0]?.pressed) handbrake = true;
    if (gp.buttons[2]?.pressed) boost = true;
  }

  return { throttle, brake, steer, handbrake, boost, lookBack };
}

// === 8. RACE, DRIVING MERIT, GANGSTER BOUNTIES & CHUNG HAU ST. LEADERBOARD ===
const LEADERBOARD_KEY = 'chunghau_v27_leaderboard_v2';

const DEFAULT_BENCHMARKS = [
  { driver: 'Red Minibus Uncle (紅Van車神)', netMs: 76400, rawMs: 76400, merit: 1250, rank: 'S+', badge: 'HO MAN TIN TOUGE GOD', isAi: true },
  { driver: 'Oi Man Taxi King (愛民紅的王)', netMs: 85800, rawMs: 85800, merit: 1060, rank: 'S', badge: 'RED MINIBUS KING', isAi: true },
  { driver: 'iCAR V27 Off-Road Spec', netMs: 97500, rawMs: 99000, merit: 920, rank: 'A', badge: 'OI MAN PRO RACER', isAi: true },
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
  try { localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(trimmed)); } catch (_) {}
  return trimmed;
}

export function computeChungHauRank(netMs, merit, counts, mode = 'chung_hau_sprint') {
  const scale = mode === 'circuit' ? 2.25 : 1.0;
  const netSec = netMs / 1000;
  const severeHits = counts.pedestrianHits + counts.cyclistHits;

  if (merit < 250 || severeHits >= 3) return { grade: 'F', title: 'LICENSE REVOKED · 釘牌重考', color: '#ef4444' };
  if (netSec <= 78 * scale && merit >= 920 && severeHits === 0) return { grade: 'S+', title: 'HO MAN TIN LEGEND · 忠孝街車神', color: '#fbbf24' };
  if (netSec <= 89 * scale && merit >= 800 && severeHits === 0) return { grade: 'S', title: 'RED MINIBUS KING · 紅Van王', color: '#38bdf8' };
  if (netSec <= 104 * scale && merit >= 650) return { grade: 'A', title: 'OI MAN PRO RACER · 高級車手', color: '#22c55e' };
  if (netSec <= 125 * scale && merit >= 480) return { grade: 'B', title: 'HKTD PASS (P-PLATE) · 考牌合格', color: '#a3e635' };
  return { grade: 'C', title: 'RECKLESS DRIVER · 危險駕駛扣分', color: '#fb923c' };
}

const raceState = {
  mode: 'chung_hau_sprint',
  active: true,
  nextCp: 1,
  lap: 1,
  totalLaps: 1,
  startTime: performance.now(),
  elapsedMs: 0,
  bestNetMs: null,
  finished: false,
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
    gangstersKO: 0,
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
  playerFoot.hp = 100;
  playerFoot.armor = 100;
  raceState.counts = {
    pedestrianHits: 0,
    cyclistHits: 0,
    zebraViolations: 0,
    zebraYields: 0,
    footpathRollOns: 0,
    trafficCollisions: 0,
    speedCameraFlashes: 0,
    gangstersKO: 0,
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
  const entry = { label, meta: `${signPts} PTS ${signSec}`.trim(), type };
  raceState.incidents.unshift(entry);
  if (raceState.incidents.length > 4) raceState.incidents.pop();

  if (type === 'penalty') {
    sound.playPenalty();
    triggerScreenFlash('rgba(239, 68, 68, 0.28)');
    spawnFloatingPopup(`${signPts} PTS`, '#f87171');
  } else if (type === 'camera_flash') {
    sound.playPenalty();
    triggerScreenFlash('rgba(255, 255, 255, 0.85)', true);
    spawnFloatingPopup(`FLASHED! ${signPts} PTS`, '#fb7185');
  } else {
    sound.playBonus();
    spawnFloatingPopup(`${signPts} PTS ${signSec}`, '#4ade80');
  }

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
    .map((it) => `<div class="inc-item ${it.type === 'bonus' ? 'inc-bonus' : 'inc-penalty'}"><span>${it.label}</span><strong>${it.meta}</strong></div>`)
    .join('');
}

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
  showToast('CHUNG HAU ST. RANKED RUN — Race Fast, Yield Zebra Crossings, & Press [Q] + [P] to Brawl Street Gangsters!');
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
  showToast('FREE ROAM: Cruise Chung Hau St, Off-Road Trail & Fight Gangster Crews [Q] + [P]!');
}

function highlightCheckpoint(targetIdx) {
  world.checkpoints.forEach((cp, idx) => {
    if (raceState.mode === 'chung_hau_sprint' && idx === 7) {
      cp.gateGroup.visible = false;
      return;
    }
    cp.gateGroup.visible = true;
    const isTarget = idx === targetIdx;
    const baseHex = cp.isChungHauFinish ? 0xf59e0b : 0x38bdf8;
    cp.archMat.color.setHex(isTarget ? 0x22c55e : baseHex);
    cp.archMat.emissive.setHex(isTarget ? 0x22c55e : baseHex);
    cp.archMat.opacity = isTarget ? 0.90 : (cp.isChungHauFinish ? 0.55 : 0.22);
  });
}

function finishRankedRun() {
  raceState.finished = true;
  const rawMs = raceState.elapsedMs;
  const netMs = Math.max(10000, rawMs + (raceState.penaltySec - raceState.bonusSec) * 1000);
  if (!raceState.bestNetMs || netMs < raceState.bestNetMs) raceState.bestNetMs = netMs;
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

  const checkPos = playerFoot.active ? playerFoot.pos : physics.pos;
  const targetCp = world.checkpoints[raceState.nextCp];
  if (checkPos.distanceTo(targetCp.pos) < 14.0) {
    const gps = worldToGps(checkPos.x, checkPos.z);
    svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), false);

    if (raceState.mode === 'chung_hau_sprint' && targetCp.isChungHauFinish) {
      finishRankedRun();
      return;
    }
    if (raceState.nextCp === 0) {
      if (raceState.lap >= raceState.totalLaps) {
        finishRankedRun();
        return;
      }
      raceState.lap++;
      showToast(`LAP ${raceState.lap}/${raceState.totalLaps}`);
    } else {
      showToast(`✓ ${targetCp.label}`);
    }
    raceState.nextCp = (raceState.nextCp + 1) % world.checkpoints.length;
    highlightCheckpoint(raceState.nextCp);
  }
}

function checkDrivingRulesAndPrompts(dt, ground) {
  if (raceState.finished) return;
  if (trafficCrashCooldown > 0) trafficCrashCooldown = Math.max(0, trafficCrashCooldown - dt);

  // Contextual GTA 6 Action Prompt (Top-Center Prompt for Q Exit/Enter Car & P Punch Gangsters!)
  const elPrompt = document.getElementById('gta-action-prompt');
  const activePos = playerFoot.active ? playerFoot.pos : physics.pos;
  const nearGang = world.findNearestActiveGangster(activePos.x, activePos.z);

  if (playerFoot.active) {
    const distToCar = playerFoot.pos.distanceTo(physics.pos);
    if (nearGang.gangster && nearGang.dist < 3.0) {
      elPrompt.innerHTML = `🥊 PRESS <span class="prompt-key">P</span> OR <span class="prompt-key">CLICK</span> TO PUNCH GANGSTER (+250 PTS BOUNTY)`;
      elPrompt.classList.remove('hidden');
    } else if (distToCar <= 6.5) {
      elPrompt.innerHTML = `🚙 PRESS <span class="prompt-key">Q</span> TO ENTER GLOSS BLACK iCAR V27`;
      elPrompt.classList.remove('hidden');
    } else if (nearGang.gangster && nearGang.dist < 24) {
      elPrompt.innerHTML = `🔴 GANGSTER ${Math.round(nearGang.dist)}m AHEAD — SPRINT <span class="prompt-key">SHIFT+W</span> &amp; PUNCH <span class="prompt-key">P</span>`;
      elPrompt.classList.remove('hidden');
    } else {
      elPrompt.classList.add('hidden');
    }
    // Driving penalties don't apply while walking on foot!
    document.getElementById('zebra-alert-banner')?.classList.add('hidden');
    return;
  }

  // While Driving: Prompt player when passing a Black-Suit Street Gangster crew!
  if (nearGang.gangster && nearGang.dist < 30) {
    elPrompt.innerHTML = `🔴 STREET GANGSTERS SPOTTED (${Math.round(nearGang.dist)}m) — BRAKE &amp; PRESS <span class="prompt-key">Q</span> TO EXIT CAR &amp; PUNCH <span class="prompt-key">P</span>!`;
    elPrompt.classList.remove('hidden');
  } else {
    elPrompt.classList.add('hidden');
  }

  const carX = physics.pos.x;
  const carZ = physics.pos.z;
  const speedKmh = physics.speedKmh;
  const carFwdX = Math.sin(physics.heading);
  const carFwdZ = Math.cos(physics.heading);

  // 1. Footpath Roll-On Penalty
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
        recordDrivingEvent('⚠️ Driving on Footpath', -35, 1.0, 'penalty');
      }
    }
  } else {
    footpathWasActive = false;
  }

  // 2. Legal No.12 Hill Off-Road Trail Bonus
  if (ground.surface === 'offroad' && !offroadBonusAwarded && speedKmh > 20) {
    offroadBonusAwarded = true;
    raceState.counts.skillBonuses++;
    recordDrivingEvent('🪨 V27 Off-Road 4x4 Trail Bonus!', +120, -3.0, 'bonus');
  }

  // 3. Pedestrian Hit Penalty (-300 PTS)
  for (const ped of world.pedestrians) {
    if (ped.hitCooldown > 0) continue;
    if (Math.hypot(carX - ped.pos.x, carZ - ped.pos.z) < 1.68 && speedKmh > 2.5) {
      ped.hitCooldown = 4.0;
      ped.knockOffset = 2.6;
      raceState.counts.pedestrianHits++;
      recordDrivingEvent('🚨 HIT PEDESTRIAN! (撞到行人)', -300, 10.0, 'penalty');
    }
  }

  // 4. Cyclist Hit Penalty (-250 PTS) & Safe Overtake Bonus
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
      recordDrivingEvent('✓ Safe Cyclist Overtake', +30, -0.5, 'bonus');
    }
  }

  // 5. Zebra Crossing Stop/Yield Rule
  const elZebraAlert = document.getElementById('zebra-alert-banner');
  let activeAlertHtml = '';
  let activeAlertState = '';

  for (const zc of world.zebraCrossings) {
    const dx = zc.pos.x - carX;
    const dz = zc.pos.z - carZ;
    const dist = Math.hypot(dx, dz);
    const aheadDist = dx * carFwdX + dz * carFwdZ;

    if (dist > 36) {
      if (dist > 44) { zc.playerStoppedBefore = false; zc.yieldRewarded = false; }
      continue;
    }

    if (zc.pedestrianOnCrossing) {
      if (aheadDist > 3.2 && aheadDist < 28) {
        if (speedKmh < 8.5) {
          zc.playerStoppedBefore = true;
          if (!zc.yieldRewarded) {
            zc.yieldRewarded = true;
            raceState.counts.zebraYields++;
            recordDrivingEvent('✓ Yielded at Zebra Crossing', +50, -1.5, 'bonus');
          }
        }
        activeAlertHtml = zc.playerStoppedBefore
          ? `✓ ZEBRA YIELD VERIFIED — ${zc.name}`
          : `⚠️ ZEBRA CROSSING ${Math.round(aheadDist)}m — STOP / SLOW BELOW 8 KM/H!`;
        activeAlertState = zc.playerStoppedBefore ? 'safe' : 'warn';
      }
      if (dist < 4.5 && speedKmh > 11.5 && !zc.playerStoppedBefore && zc.violationCooldown <= 0) {
        zc.violationCooldown = 6.0;
        raceState.counts.zebraViolations++;
        recordDrivingEvent('🚨 IGNORED ZEBRA CROSSING! (衝斑馬線)', -150, 5.0, 'penalty');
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

  // 6. Speed Camera Trap
  for (const sc of world.speedCameras) {
    if (sc.cooldown > 0) continue;
    if (Math.hypot(carX - sc.pos.x, carZ - sc.pos.z) < 8.5 && speedKmh > sc.limitKmh + 3) {
      sc.cooldown = 12.0;
      raceState.counts.speedCameraFlashes++;
      recordDrivingEvent(`📸 Speed Camera ${Math.round(speedKmh)} km/h!`, -80, 2.0, 'camera_flash');
    }
  }

  // 7. Traffic Crash
  if (physics.lastCollision?.hit && physics.lastCollision.hitKind === 'traffic' && trafficCrashCooldown <= 0 && speedKmh > 14) {
    trafficCrashCooldown = 2.8;
    raceState.counts.trafficCollisions++;
    recordDrivingEvent('💥 Traffic Collision', -120, 4.0, 'penalty');
  }

  // 8. Clean Drift Bonus
  if (physics.isDrifting && ground.surface === 'asphalt' && speedKmh > 36) {
    driftHoldTimer += dt;
    if (driftHoldTimer >= 1.15) {
      driftHoldTimer = -2.0;
      raceState.counts.skillBonuses++;
      recordDrivingEvent('🔥 Clean V27 AWD Touge Drift!', +40, -0.8, 'bonus');
    }
  } else {
    driftHoldTimer = Math.min(0, driftHoldTimer + dt);
  }
}

// === 9. RANK & LEADERBOARD MODAL ===
function openRankModal(isFinishReport = false, summary = null) {
  const modalEl = document.getElementById('rank-modal');
  if (!modalEl) return;
  if (document.pointerLockElement === canvas) document.exitPointerLock();

  const rawMs = summary ? summary.rawMs : raceState.elapsedMs;
  const netMs = summary ? summary.netMs : Math.max(0, rawMs + (raceState.penaltySec - raceState.bonusSec) * 1000);
  const rankObj = summary ? summary.rankObj : computeChungHauRank(netMs || 999000, raceState.merit, raceState.counts, raceState.mode);

  document.getElementById('rank-modal-title').textContent = isFinishReport
    ? '🏁 CHUNG HAU ST. MISSION PASSED — OFFICIAL RANK'
    : '🏆 CHUNG HAU ST. TIME RANKINGS & STREET RECORD';

  const gradeBadge = document.getElementById('rank-grade-letter');
  gradeBadge.textContent = isFinishReport || raceState.elapsedMs > 2000 ? rankObj.grade : '—';
  gradeBadge.style.color = rankObj.color;
  gradeBadge.style.borderColor = rankObj.color;

  document.getElementById('rank-grade-title').textContent = isFinishReport
    ? rankObj.title
    : 'Race Whole Chung Hau St. (1.96 km) — Obey Road Rules & KO Street Gangsters for S+ Rank';

  document.getElementById('rank-raw-time').textContent = formatTime(rawMs);
  const netAdj = raceState.penaltySec - raceState.bonusSec;
  document.getElementById('rank-pen-time').textContent = `${netAdj >= 0 ? '+' : ''}${netAdj.toFixed(1)}s`;
  document.getElementById('rank-net-time').textContent = formatTime(netMs);
  document.getElementById('rank-merit-pts').textContent = `${raceState.merit} PTS`;

  const c = raceState.counts;
  document.getElementById('rank-breakdown').innerHTML = `
    <div style="color:#fbbf24;">🥊 Street Gangsters KO'd (+250 / -3s): <strong>${c.gangstersKO}</strong></div>
    <div style="color:#4ade80;">✓ Zebra Yields &amp; 4WD Bonuses: <strong>${c.zebraYields + c.skillBonuses}</strong></div>
    <div>🚶 Pedestrians Hit (-300 / +10s): <strong>${c.pedestrianHits}</strong></div>
    <div>🚲 Cyclists Hit (-250 / +8s): <strong>${c.cyclistHits}</strong></div>
    <div>🦓 Zebra Crossings Ignored (-150 / +5s): <strong>${c.zebraViolations}</strong></div>
    <div>🧱 Footpath Roll-Ons (-80 / +2.5s): <strong>${c.footpathRollOns}</strong></div>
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

function closeRankModal() { document.getElementById('rank-modal')?.classList.add('hidden'); }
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

// === 10. GTA 6 CINEMATIC DRIVING CAMERA ===
function updateGTADrivingCamera(dt, input) {
  if (!isPointerDragging && performance.now() - lastOrbitInteraction > 1600 && physics.speedKmh > 3) {
    camOrbitYaw *= Math.exp(-3.4 * dt);
    camOrbitPitch += (0.07 - camOrbitPitch) * Math.min(1, 3.0 * dt);
  }

  const carPos = physics.pos;
  const lookBackOffset = input.lookBack ? Math.PI : 0;
  const camAngle = physics.heading + camOrbitYaw + lookBackOffset;
  const fwdX = Math.sin(camAngle);
  const fwdZ = Math.cos(camAngle);

  const targetFov = 58 + Math.min(19, physics.speedKmh * 0.12) + (physics.isBoosting ? 6.0 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, 6.0 * dt);
  camera.updateProjectionMatrix();

  if (cameraMode === 2) {
    const hoodPos = new THREE.Vector3(0, 1.56, 0.72).applyQuaternion(carModel.root.quaternion).add(carPos);
    const hoodLook = new THREE.Vector3(0, 1.38, 16.0).applyQuaternion(carModel.root.quaternion).add(carPos);
    camera.position.copy(hoodPos);
    camera.lookAt(hoodLook);
    return;
  }

  if (cameraMode === 3) {
    const wheelCamPos = new THREE.Vector3(1.52, 0.82, -0.45).applyQuaternion(carModel.root.quaternion).add(carPos);
    const wheelLook = new THREE.Vector3(0.85, 0.65, 6.5).applyQuaternion(carModel.root.quaternion).add(carPos);
    camera.position.copy(wheelCamPos);
    camera.lookAt(wheelLook);
    return;
  }

  // Tight, low-slung GTA 6 Next-Gen Chase Framing (shows off vehicle reflection, exhaust stance & street horizon!)
  const dist = cameraMode === 0 ? 6.1 : 8.8;
  const height = (cameraMode === 0 ? 2.08 : 3.25) + Math.sin(camOrbitPitch) * 3.0;
  const driftSwing = -physics.steerAngle * 1.25;
  const rightX = -Math.cos(camAngle);
  const rightZ = Math.sin(camAngle);

  const desiredPos = new THREE.Vector3(
    carPos.x - fwdX * dist + rightX * driftSwing,
    carPos.y + height,
    carPos.z - fwdZ * dist + rightZ * driftSwing
  );

  const camGround = world.getGroundInfo(desiredPos.x, desiredPos.z).height;
  if (desiredPos.y < camGround + 0.92) desiredPos.y = camGround + 0.92;

  const desiredLook = new THREE.Vector3(
    carPos.x + Math.sin(physics.heading) * 2.9,
    carPos.y + 1.18,
    carPos.z + Math.cos(physics.heading) * 2.9
  );

  if (!camInitialized) {
    smoothedCamPos.copy(desiredPos);
    smoothedCamLook.copy(desiredLook);
    camInitialized = true;
  } else {
    smoothedCamPos.lerp(desiredPos, Math.min(1, 11.0 * dt));
    smoothedCamLook.lerp(desiredLook, Math.min(1, 15.0 * dt));
  }

  camera.position.copy(smoothedCamPos);
  camera.lookAt(smoothedCamLook);
}

// === 11. GTA 6 GPS RADAR MINIMAP (With Gangster Red Blips & Parked Car Icon!) ===
const minimapCanvas = document.getElementById('minimap-canvas');
const mmCtx = minimapCanvas.getContext('2d');

function renderGTAMinimap() {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  mmCtx.clearRect(0, 0, w, h);

  mmCtx.fillStyle = 'rgba(10, 14, 22, 0.92)';
  mmCtx.fillRect(0, 0, w, h);

  const refPos = playerFoot.active ? playerFoot.pos : physics.pos;
  const refHeading = playerFoot.active ? playerFoot.yaw : physics.heading;

  mmCtx.save();
  mmCtx.translate(w * 0.5, h * 0.64);
  const scale = playerFoot.active ? 0.78 : 0.44; // zoom radar in automatically when on foot!
  mmCtx.rotate(refHeading);

  const px = refPos.x;
  const pz = refPos.z;
  const toCanvasX = (wx) => -(wx - px) * scale;
  const toCanvasY = (wz) => -(wz - pz) * scale;

  // Buildings
  mmCtx.fillStyle = 'rgba(56, 68, 84, 0.62)';
  for (const poly of world.buildingMinimapPolys) {
    if (Math.abs(poly[0].x - px) > 250 || Math.abs(poly[0].z - pz) > 250) continue;
    mmCtx.beginPath();
    mmCtx.moveTo(toCanvasX(poly[0].x), toCanvasY(poly[0].z));
    for (let i = 1; i < poly.length; i++) mmCtx.lineTo(toCanvasX(poly[i].x), toCanvasY(poly[i].z));
    mmCtx.closePath();
    mmCtx.fill();
  }

  // Off-Road Trail
  mmCtx.strokeStyle = '#d97706';
  mmCtx.lineWidth = 4;
  mmCtx.beginPath();
  world.offroadSamples.forEach((s, i) => {
    const cx = toCanvasX(s.pos.x), cy = toCanvasY(s.pos.z);
    if (i === 0) mmCtx.moveTo(cx, cy); else mmCtx.lineTo(cx, cy);
  });
  mmCtx.stroke();

  // Main Chung Hau St Road
  mmCtx.strokeStyle = '#94a3b8';
  mmCtx.lineWidth = 7;
  mmCtx.lineJoin = 'round';
  mmCtx.beginPath();
  world.roadSamples.forEach((s, i) => {
    const cx = toCanvasX(s.pos.x), cy = toCanvasY(s.pos.z);
    if (i === 0) mmCtx.moveTo(cx, cy); else mmCtx.lineTo(cx, cy);
  });
  mmCtx.closePath();
  mmCtx.stroke();

  // Active Checkpoint Blip (GTA Yellow/Green Waypoint)
  if (raceState.active) {
    const targetCp = world.checkpoints[raceState.nextCp];
    mmCtx.fillStyle = '#facc15';
    mmCtx.strokeStyle = '#000';
    mmCtx.lineWidth = 1.5;
    mmCtx.beginPath();
    mmCtx.arc(toCanvasX(targetCp.pos.x), toCanvasY(targetCp.pos.z), 6.5, 0, Math.PI * 2);
    mmCtx.fill();
    mmCtx.stroke();
  }

  // Zebra Crossings
  for (const zc of world.zebraCrossings) {
    mmCtx.fillStyle = zc.pedestrianOnCrossing ? '#fbbf24' : '#e2e8f0';
    mmCtx.fillRect(toCanvasX(zc.pos.x) - 4, toCanvasY(zc.pos.z) - 2, 8, 4);
  }

  // Cyclists
  mmCtx.fillStyle = '#a3e635';
  for (const cyc of world.cyclists) {
    mmCtx.beginPath();
    mmCtx.arc(toCanvasX(cyc.pos.x), toCanvasY(cyc.pos.z), 2.8, 0, Math.PI * 2);
    mmCtx.fill();
  }

  // Street Gangsters (Pulsing Crimson Rival Dots!)
  for (const g of world.gangsters) {
    if (g.state !== 'active') continue;
    mmCtx.fillStyle = '#ef4444';
    mmCtx.strokeStyle = '#ffffff';
    mmCtx.lineWidth = 1;
    mmCtx.beginPath();
    mmCtx.arc(toCanvasX(g.pos.x), toCanvasY(g.pos.z), 4.2, 0, Math.PI * 2);
    mmCtx.fill();
    mmCtx.stroke();
  }

  // Parked iCAR V27 Cyan Blip when player is On Foot!
  if (playerFoot.active) {
    mmCtx.fillStyle = '#38bdf8';
    mmCtx.strokeStyle = '#0f172a';
    mmCtx.lineWidth = 1.5;
    mmCtx.fillRect(toCanvasX(physics.pos.x) - 4.5, toCanvasY(physics.pos.z) - 4.5, 9, 9);
    mmCtx.strokeRect(toCanvasX(physics.pos.x) - 4.5, toCanvasY(physics.pos.z) - 4.5, 9, 9);
  }

  mmCtx.restore();

  // Player White GTA Arrow
  mmCtx.save();
  mmCtx.translate(w * 0.5, h * 0.64);
  mmCtx.fillStyle = '#ffffff';
  mmCtx.strokeStyle = '#090d16';
  mmCtx.lineWidth = 2;
  mmCtx.beginPath();
  mmCtx.moveTo(0, -8);
  mmCtx.lineTo(6.5, 6.5);
  mmCtx.lineTo(0, 3);
  mmCtx.lineTo(-6.5, 6.5);
  mmCtx.closePath();
  mmCtx.fill();
  mmCtx.stroke();
  mmCtx.restore();
}

// === 12. HUD DOM BINDINGS ===
const elSpeed = document.getElementById('hud-speed');
const elSpeedUnit = document.getElementById('hud-speed-unit');
const elGear = document.getElementById('hud-gear');
const elBoostBar = document.getElementById('gta-stamina-fill');
const elHpBar = document.getElementById('gta-hp-fill');
const elArmorBar = document.getElementById('gta-armor-fill');
const elStreet = document.getElementById('hud-street-name');
const elLandmark = document.getElementById('hud-landmark');
const elLap = document.getElementById('hud-lap');
const elTimer = document.getElementById('hud-timer');
const elCpLabel = document.getElementById('hud-cp-label');
const elMerit = document.getElementById('hud-merit');
const elCash = document.getElementById('hud-cash');
const elPenalty = document.getElementById('hud-penalty');
const elWeaponIcon = document.getElementById('gta-weapon-badge');
const elToast = document.getElementById('hud-toast');

let toastTimer = null;
function showToast(msg) {
  if (!elToast) return;
  elToast.textContent = msg;
  elToast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.remove('visible'), 2900);
}

document.getElementById('btn-menu-toggle')?.addEventListener('click', () => {
  document.getElementById('gta-menu-drawer')?.classList.toggle('hidden');
});
document.getElementById('btn-3d-tiles')?.addEventListener('click', () => cyclePhotorealTiles());
document.getElementById('btn-exit-car')?.addEventListener('click', () => toggleExitEnterVehicle());
document.getElementById('btn-race')?.addEventListener('click', () => startWholeChungHauSprint());
document.getElementById('btn-circuit')?.addEventListener('click', () => startFullCircuitRace());
document.getElementById('btn-freeroam')?.addEventListener('click', () => setFreeRoam());
document.getElementById('btn-ranks')?.addEventListener('click', () => openRankModal(false));
document.getElementById('btn-rank-close')?.addEventListener('click', () => closeRankModal());
document.getElementById('btn-rank-retry')?.addEventListener('click', () => startWholeChungHauSprint());
document.getElementById('btn-cam')?.addEventListener('click', () => {
  if (!playerFoot.active) {
    cameraMode = (cameraMode + 1) % cameraModeNames.length;
    showToast(`Camera: ${cameraModeNames[cameraMode]}`);
  }
});
document.getElementById('btn-sv-mode')?.addEventListener('click', () => {
  const next = svSync.cycleViewMode();
  applySvVisualMode(next);
  const pos = playerFoot.active ? playerFoot.pos : physics.pos;
  const gps = worldToGps(pos.x, pos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(playerFoot.active ? playerFoot.yaw : physics.heading), true);
});
document.getElementById('btn-sv-sync')?.addEventListener('click', () => {
  const pos = playerFoot.active ? playerFoot.pos : physics.pos;
  const gps = worldToGps(pos.x, pos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(playerFoot.active ? playerFoot.yaw : physics.heading), true);
  showToast('Google Street View snapped to exact GPS!');
});
document.getElementById('btn-night')?.addEventListener('click', () => {
  timePresetIdx = (timePresetIdx + 1) % timePresets.length;
  applyTimePreset(timePresetIdx, world, carModel);
  showToast(`Atmosphere: ${timePresets[timePresetIdx].name}`);
});

const gmapModal = document.getElementById('gmap-modal');
const keyInput = document.getElementById('gmap-key-input');
document.getElementById('btn-gmap-key')?.addEventListener('click', () => {
  keyInput.value = svSync.apiKey;
  gmapModal.classList.remove('hidden');
});
document.getElementById('btn-gmap-close')?.addEventListener('click', () => gmapModal.classList.add('hidden'));
document.getElementById('btn-gmap-save')?.addEventListener('click', () => {
  svSync.initGoogleMapsJsApi(keyInput.value);
  gmapModal.classList.add('hidden');
  const pos = playerFoot.active ? playerFoot.pos : physics.pos;
  const gps = worldToGps(pos.x, pos.z);
  svSync.syncNow(gps.lat, gps.lon, headingToCompassDeg(physics.heading), true);
});

document.querySelectorAll('[data-tp]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tVal = parseFloat(btn.dataset.tp);
    setFreeRoam();
    teleportToCurveT(tVal, -1.8);
    document.getElementById('gta-menu-drawer')?.classList.add('hidden');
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
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
}
window.addEventListener('resize', handleResize);

startWholeChungHauSprint();
handleResize();

// === 13. MAIN 60FPS NEXT-GEN GAME LOOP ===
let lastTime = performance.now();
let useComposer = true;

function renderSceneFrame() {
  sky.position.copy(camera.position);
  if (svSync.viewMode === 'ar_backdrop' || !useComposer) {
    renderer.render(scene, camera);
    return;
  }
  try {
    composer.render();
  } catch (err) {
    console.warn('Composer fallback to direct WebGLRenderer:', err);
    useComposer = false;
    renderer.render(scene, camera);
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  // Crisp KO Hit-Stop pause effect!
  if (playerFoot.hitStopTimer > 0) {
    playerFoot.hitStopTimer -= rawDt;
    renderSceneFrame();
    return;
  }
  const dt = rawDt;
  const nowSec = now * 0.001;

  const input = pollControls();
  world.updateTraffic(dt, raceState.active);

  const activePlayerPos = playerFoot.active ? playerFoot.pos : physics.pos;
  world.updateRoadHazards(dt, nowSec, activePlayerPos, playerFoot.active, onGangsterCounterPunch);

  if (playerFoot.active) {
    updateOnFootFPS(dt, input, nowSec);
  } else {
    physics.update(dt, input);
    updateGTADrivingCamera(dt, input);
  }

  // Keep directional sun shadow centered around active player position!
  sunLight.position.copy(activePlayerPos).addScaledVector(sunDirVec, 140);
  sunLight.target.position.copy(activePlayerPos);

  const isOffroad = !playerFoot.active && physics.surfaceType === 'offroad';
  if (!playerFoot.active && (physics.isDrifting || (isOffroad && physics.speedKmh > 18)) && Math.random() < 0.65) {
    for (const rearIdx of [2, 3]) {
      const wp = new THREE.Vector3();
      carModel.wheels[rearIdx].steerHub.getWorldPosition(wp);
      emitWheelSmoke(wp.x, wp.y - 0.25, wp.z, isOffroad);
    }
  }
  updateParticles(dt);

  const ground = world.getGroundInfo(activePlayerPos.x, activePlayerPos.z);
  checkDrivingRulesAndPrompts(dt, ground);
  updateRaceProgress();

  // Live GPS & Google Maps Street View Sync
  const gps = worldToGps(activePlayerPos.x, activePlayerPos.z);
  const compassDeg = headingToCompassDeg(playerFoot.active ? playerFoot.yaw : physics.heading);
  svSync.syncNow(gps.lat, gps.lon, compassDeg, false);

  sound.updateDriving(physics.speedKmh, input.throttle, physics.isDrifting, isOffroad, physics.isBoosting, playerFoot.active);

  // Update GTA 6 HUD
  elHpBar.style.width = `${Math.round(playerFoot.hp)}%`;
  elArmorBar.style.width = `${Math.round(playerFoot.armor)}%`;
  elBoostBar.style.width = `${Math.round(physics.boostEnergy * 100)}%`;

  elCash.textContent = `$${playerFoot.cash.toLocaleString()}`;
  elMerit.textContent = `${raceState.merit} PTS`;
  elMerit.style.color = raceState.merit >= 800 ? '#4ade80' : (raceState.merit >= 500 ? '#fbbf24' : '#f87171');
  const netAdj = raceState.penaltySec - raceState.bonusSec;
  elPenalty.textContent = `${netAdj >= 0 ? '+' : ''}${netAdj.toFixed(1)}s`;
  elPenalty.style.color = netAdj <= 0 ? '#38bdf8' : '#fb7185';

  elStreet.textContent = ground.roadName;
  elLandmark.textContent = world.getNearestLandmarkName(ground.nearestSample.t);

  if (playerFoot.active) {
    elWeaponIcon.textContent = '🥊 FISTS [P] · ON FOOT [Q]';
    elSpeed.textContent = `${raceState.counts.gangstersKO}`;
    elSpeedUnit.textContent = 'GANG KO';
    elGear.textContent = 'FPS';
  } else {
    elWeaponIcon.textContent = '🚙 iCAR V27 4WD · EXIT [Q]';
    elSpeed.textContent = Math.round(physics.speedKmh);
    elSpeedUnit.textContent = 'KM/H';
    elGear.textContent = physics.gear;
  }

  if (raceState.active) {
    elLap.textContent = raceState.mode === 'chung_hau_sprint'
      ? `STAGE ${Math.min(6, raceState.nextCp)}/6`
      : `LAP ${raceState.lap}/${raceState.totalLaps}`;
    elTimer.textContent = formatTime(raceState.elapsedMs);
    elCpLabel.textContent = world.checkpoints[raceState.nextCp].label;
  } else {
    elLap.textContent = 'FREE ROAM';
    elTimer.textContent = 'HO MAN TIN';
    elCpLabel.textContent = 'Chung Hau St · Press [Q] near Red Turf Rings to Brawl Gangsters!';
  }

  // Update Google Photorealistic 3D Tiles height-calibration & streaming if active
  if (photorealTiles && tilesMode !== 'off') {
    photorealTiles.setNight(timePresetIdx === 1);
    const probes = [
      { x: activePlayerPos.x, z: activePlayerPos.z, groundY: ground.height },
      { x: activePlayerPos.x + 8, z: activePlayerPos.z, groundY: world.getGroundInfo(activePlayerPos.x + 8, activePlayerPos.z).height },
      { x: activePlayerPos.x - 8, z: activePlayerPos.z, groundY: world.getGroundInfo(activePlayerPos.x - 8, activePlayerPos.z).height }
    ];
    photorealTiles.update(dt, probes, tilesMode === 'hybrid' ? 0.22 : 0.04);
  }

  renderGTAMinimap();
  renderSceneFrame();
}

requestAnimationFrame(animate);
