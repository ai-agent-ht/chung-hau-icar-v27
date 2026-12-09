// icar_v27.js — Next-Gen Chamfered 3D Chery iCAR V27 (Glossy Obsidian Black Off-Road Edition)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function createMetallicFlakeNormalMap() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(256, 256);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 128 + (Math.random() - 0.5) * 14;
    d[i + 1] = 128 + (Math.random() - 0.5) * 14;
    d[i + 2] = 255;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return tex;
}

function createTireTreadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#121316';
  ctx.fillRect(0, 0, 512, 512);

  // Deep sculpted Mud-Terrain (M/T) blocks + sipes
  const rows = 20;
  const stepY = 512 / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * stepY;
    const alt = i % 2;
    ctx.fillStyle = '#2e3137';
    // Aggressive shoulder biting lugs
    ctx.fillRect(6, y + 3, 118, stepY - 6);
    ctx.fillRect(388, y + 3, 118, stepY - 6);

    // Interlocking center chevron blocks
    ctx.save();
    ctx.translate(256, y + stepY * 0.5);
    ctx.rotate((alt === 0 ? 1 : -1) * 0.2);
    ctx.fillStyle = '#343840';
    ctx.fillRect(-118 + alt * 14, -stepY * 0.35, 106, stepY * 0.7);
    ctx.fillRect(12 - alt * 14, -stepY * 0.35, 106, stepY * 0.7);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

function createHKPlateTexture(text, bgColor, textColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#0a0a0c';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = textColor;
  ctx.font = '900 38px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBadgeTexture(text, fg = '#f1f5f9', bg = '#050608') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = fg;
  ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createICarV27(envMap = null) {
  const root = new THREE.Group();
  root.name = 'iCAR_V27_Offroad_NextGen';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const flakeNormal = createMetallicFlakeNormalMap();

  // === NEXT-GEN AUTOMOTIVE PBR MATERIALS ===
  // Deep Mirror-Gloss Obsidian Black Metallic Clearcoat
  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x050609,
    metalness: 0.88,
    roughness: 0.08,
    normalMap: flakeNormal,
    normalScale: new THREE.Vector2(0.05, 0.05),
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    reflectivity: 1.0,
    ior: 1.55,
    envMapIntensity: 2.6,
    envMap
  });

  const pianoBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x020204,
    metalness: 0.72,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    envMapIntensity: 2.8,
    envMap
  });

  // Rugged Textured Satin Powder-Coat Steel (Bullbar, Rock Sliders, Roof Rack, Widebody Flares)
  const armorBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x131519,
    metalness: 0.52,
    roughness: 0.42,
    normalMap: flakeNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    clearcoat: 0.18,
    clearcoatRoughness: 0.45,
    envMapIntensity: 1.35,
    envMap
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b424d,
    metalness: 0.85,
    roughness: 0.26,
    envMap
  });

  const chromeRotorMat = new THREE.MeshStandardMaterial({
    color: 0x9aa3ad,
    metalness: 0.92,
    roughness: 0.22,
    envMap
  });

  // Semi-transparent Automotive Glass showing 3D Interior Cockpit!
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1018,
    metalness: 0.1,
    roughness: 0.03,
    transparent: true,
    opacity: 0.74,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 3.0,
    envMap
  });

  const interiorLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x17191e,
    roughness: 0.65,
    metalness: 0.1
  });

  const screenGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
    roughness: 0.2
  });

  const redAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc1e28,
    metalness: 0.6,
    roughness: 0.22,
    clearcoat: 0.8
  });

  const shockGoldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.9,
    roughness: 0.18
  });

  const treadTex = createTireTreadTexture();
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.8,
    metalness: 0.08,
    bumpMap: treadTex,
    bumpScale: 0.05
  });

  // High-HDR Emissive Materials (Triggers UnrealBloomPass Halo Glow!)
  const ledWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdbeafe,
    emissiveIntensity: 5.2,
    roughness: 0.08
  });

  const amberMarkerMat = new THREE.MeshStandardMaterial({
    color: 0xffaa00,
    emissive: 0xff8800,
    emissiveIntensity: 3.8,
    roughness: 0.15
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x99000c,
    emissive: 0xff1122,
    emissiveIntensity: 2.2,
    roughness: 0.12
  });

  const roofPodLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 6.0,
    roughness: 0.08
  });

  const addPart = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const baseClearance = 0.44;

  // === 1. CHAMFERED COACHWORK LOWER BODY & SCULPTED SHOULDERS ===
  // Ladder frame chassis underbody
  addPart(bodyGroup, new RoundedBoxGeometry(1.68, 0.20, 4.48, 3, 0.04), armorBlackMat, 0, baseClearance + 0.07, 0);

  // Main Sculpted Chamfered Body Tub (Glossy Obsidian Black)
  addPart(bodyGroup, new RoundedBoxGeometry(1.90, 0.66, 4.64, 5, 0.085), glossBlackMat, 0, baseClearance + 0.46, -0.02);

  // Muscular Beveled Beltline Shoulder Flare (catches continuous horizon reflection!)
  addPart(bodyGroup, new RoundedBoxGeometry(1.97, 0.14, 4.56, 4, 0.055), glossBlackMat, 0, baseClearance + 0.76, -0.02);

  // Sculpted Clamshell Hood + V27 Power Bulge + Hood Vents
  addPart(bodyGroup, new RoundedBoxGeometry(1.86, 0.13, 1.36, 5, 0.055), glossBlackMat, 0, baseClearance + 0.83, 1.56);
  addPart(bodyGroup, new RoundedBoxGeometry(1.18, 0.08, 1.16, 4, 0.035), glossBlackMat, 0, baseClearance + 0.89, 1.54);
  for (const side of [-1, 1]) {
    // Hood trail tie-down loops
    addPart(bodyGroup, new RoundedBoxGeometry(0.09, 0.065, 0.24, 3, 0.02), armorBlackMat, side * 0.72, baseClearance + 0.90, 2.02);
    // Side door lower armor rub-strips & sculpted door recesses
    addPart(bodyGroup, new RoundedBoxGeometry(0.06, 0.21, 1.92, 3, 0.025), armorBlackMat, side * 0.96, baseClearance + 0.25, -0.02);
    addPart(bodyGroup, new RoundedBoxGeometry(0.04, 0.07, 3.82, 3, 0.02), glossBlackMat, side * 0.97, baseClearance + 0.65, -0.04);
    // Grab handles
    addPart(bodyGroup, new RoundedBoxGeometry(0.055, 0.048, 0.19, 3, 0.015), pianoBlackMat, side * 0.98, baseClearance + 0.63, 0.42);
    addPart(bodyGroup, new RoundedBoxGeometry(0.055, 0.048, 0.19, 3, 0.015), pianoBlackMat, side * 0.98, baseClearance + 0.63, -0.52);
    // Fender intake breather + glowing amber side marker
    addPart(bodyGroup, new RoundedBoxGeometry(0.045, 0.20, 0.15, 2, 0.015), armorBlackMat, side * 0.965, baseClearance + 0.64, 1.15);
    addPart(bodyGroup, new THREE.BoxGeometry(0.05, 0.03, 0.09), amberMarkerMat, side * 0.972, baseClearance + 0.64, 1.15);
  }

  // === 2. DETAILED 3D INTERIOR COCKPIT (Visible through Glass!) ===
  // Dashboard + 15.4" Snapdragon Central Infotainment Touchscreen + RHD HK Steering Wheel (-X is Right!)
  addPart(bodyGroup, new RoundedBoxGeometry(1.58, 0.34, 0.48, 3, 0.05), interiorLeatherMat, 0, baseClearance + 0.86, 0.66);
  addPart(bodyGroup, new RoundedBoxGeometry(0.38, 0.21, 0.03, 2, 0.01), screenGlowMat, 0.0, baseClearance + 1.03, 0.52, -0.15, 0, 0);
  // Right-Hand-Drive (Hong Kong!) Steering Wheel
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 10, 24), interiorLeatherMat);
  wheelRim.position.set(-0.44, baseClearance + 0.99, 0.42);
  wheelRim.rotation.x = 0.32;
  bodyGroup.add(wheelRim);
  // 4 Sculpted Sport Bucket Off-Road Seats with Red Headrest Stitching
  for (const sx of [-0.44, 0.44]) {
    for (const sz of [0.02, -0.85]) {
      addPart(bodyGroup, new RoundedBoxGeometry(0.48, 0.56, 0.22, 3, 0.05), interiorLeatherMat, sx, baseClearance + 0.88, sz, -0.14, 0, 0);
      addPart(bodyGroup, new RoundedBoxGeometry(0.24, 0.18, 0.12, 3, 0.03), interiorLeatherMat, sx, baseClearance + 1.21, sz - 0.04);
    }
  }

  // === 3. CHAMFERED BOXY GREENHOUSE CABIN, PILLARS & DUAL STARSHIP ROOF ===
  // Tinted reflective windshield, side windows, rear glass
  addPart(bodyGroup, new RoundedBoxGeometry(1.74, 0.56, 2.96, 4, 0.05), glassMat, 0, baseClearance + 1.11, -0.56);

  // Chamfered Glossy Black Roof Cap
  addPart(bodyGroup, new RoundedBoxGeometry(1.80, 0.10, 3.08, 5, 0.045), glossBlackMat, 0, baseClearance + 1.40, -0.58);
  // Split "Starship" Panoramic Glass Strips
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.45, 0.02, 2.15), glassMat, side * 0.42, baseClearance + 1.448, -0.52);
  }
  // Roof Smart LiDAR Sensor Pod
  addPart(bodyGroup, new RoundedBoxGeometry(0.38, 0.07, 0.24, 3, 0.025), pianoBlackMat, 0, baseClearance + 1.465, 0.78);
  addPart(bodyGroup, new THREE.BoxGeometry(0.26, 0.028, 0.03), screenGlowMat, 0, baseClearance + 1.47, 0.90);

  for (const side of [-1, 1]) {
    // Raked A-Pillars
    addPart(bodyGroup, new RoundedBoxGeometry(0.095, 0.62, 0.12, 3, 0.025), glossBlackMat, side * 0.85, baseClearance + 1.10, 0.88, -0.24, 0, 0);
    // B-Pillars
    addPart(bodyGroup, new RoundedBoxGeometry(0.065, 0.56, 0.15, 2, 0.015), pianoBlackMat, side * 0.878, baseClearance + 1.11, 0.02);
    // Signature Thick V27 Body-Color C-Pillar Armor Panel
    addPart(bodyGroup, new RoundedBoxGeometry(0.085, 0.56, 0.36, 3, 0.025), glossBlackMat, side * 0.868, baseClearance + 1.11, -1.05);
    // Rear D-Pillars
    addPart(bodyGroup, new RoundedBoxGeometry(0.105, 0.56, 0.15, 3, 0.025), glossBlackMat, side * 0.855, baseClearance + 1.11, -2.02);
    // Roof Cantrails
    addPart(bodyGroup, new RoundedBoxGeometry(0.09, 0.09, 3.00, 3, 0.025), glossBlackMat, side * 0.855, baseClearance + 1.37, -0.57);
    // Chamfered Square Wing Mirrors with Glowing Amber Turn Indicators
    addPart(bodyGroup, new RoundedBoxGeometry(0.15, 0.045, 0.07, 2, 0.01), armorBlackMat, side * 0.96, baseClearance + 0.88, 0.72);
    addPart(bodyGroup, new RoundedBoxGeometry(0.19, 0.17, 0.12, 3, 0.03), glossBlackMat, side * 1.08, baseClearance + 0.93, 0.70);
    addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.024, 0.02), amberMarkerMat, side * 1.09, baseClearance + 0.93, 0.762);
  }

  // === 4. SIGNATURE iCAR V27 FRONT FASCIA + BLOOM HALO HEADLIGHTS ===
  addPart(bodyGroup, new RoundedBoxGeometry(1.86, 0.38, 0.12, 4, 0.035), pianoBlackMat, 0, baseClearance + 0.63, 2.26);
  for (let s = -1; s <= 1; s++) {
    addPart(bodyGroup, new RoundedBoxGeometry(1.12, 0.038, 0.13, 2, 0.01), armorBlackMat, 0, baseClearance + 0.63 + s * 0.085, 2.275);
  }
  const icarBadgeTex = createBadgeTexture('i C A R', '#ffffff', '#06080c');
  const icarBadgeMat = new THREE.MeshStandardMaterial({
    map: icarBadgeTex,
    emissiveMap: icarBadgeTex,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.15
  });
  addPart(bodyGroup, new THREE.PlaneGeometry(0.42, 0.105), icarBadgeMat, 0, baseClearance + 0.63, 2.34);

  const ringGeo = new THREE.TorusGeometry(0.118, 0.02, 14, 36);
  const coreLensGeo = new THREE.SphereGeometry(0.075, 20, 16);
  const hazardMeshes = [];
  for (const side of [-1, 1]) {
    const hx = side * 0.68;
    const hy = baseClearance + 0.63;
    addPart(bodyGroup, ringGeo, ledWhiteMat, hx, hy, 2.325);
    addPart(bodyGroup, coreLensGeo, ledWhiteMat, hx, hy, 2.295);
    addPart(bodyGroup, new THREE.BoxGeometry(0.25, 0.024, 0.03), ledWhiteMat, hx, hy, 2.335);
    const frontTurn = addPart(bodyGroup, new THREE.BoxGeometry(0.048, 0.23, 0.035), amberMarkerMat, side * 0.875, hy, 2.325);
    hazardMeshes.push(frontTurn);
  }

  // === 5. HEAVY-DUTY OFF-ROAD PACKAGE (Widebody Flares, Bullbar, Winch, Snorkel, Roof Rack) ===
  const wheelZFront = 1.46;
  const wheelZRear = -1.45;
  for (const side of [-1, 1]) {
    for (const wz of [wheelZFront, wheelZRear]) {
      // Sculpted Widebody Chamfered Off-Road Fender Arches
      addPart(bodyGroup, new RoundedBoxGeometry(0.20, 0.15, 0.98, 4, 0.045), glossBlackMat, side * 0.985, baseClearance + 0.53, wz);
      addPart(bodyGroup, new RoundedBoxGeometry(0.18, 0.36, 0.18, 3, 0.035), armorBlackMat, side * 0.98, baseClearance + 0.32, wz + 0.46, 0.24, 0, 0);
      addPart(bodyGroup, new RoundedBoxGeometry(0.18, 0.36, 0.18, 3, 0.035), armorBlackMat, side * 0.98, baseClearance + 0.32, wz - 0.46, -0.24, 0, 0);
      addPart(bodyGroup, new THREE.BoxGeometry(0.34, 0.48, 0.86), pianoBlackMat, side * 0.80, baseClearance + 0.28, wz);
    }
    // Rock-Slider Tubular Side Steps
    addPart(bodyGroup, new RoundedBoxGeometry(0.18, 0.055, 1.90, 3, 0.02), armorBlackMat, side * 1.01, baseClearance + 0.04, 0.0);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.032, 0.032, 1.88, 14), armorBlackMat, side * 1.09, baseClearance + 0.05, 0.0, Math.PI * 0.5, 0, 0);
  }

  // Steel Winch Bumper + A-Frame Tubular Bullbar + Ribbed Gunmetal Skid Plate
  addPart(bodyGroup, new RoundedBoxGeometry(2.00, 0.27, 0.30, 4, 0.05), armorBlackMat, 0, baseClearance + 0.28, 2.34);
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new RoundedBoxGeometry(0.38, 0.23, 0.25, 3, 0.04), armorBlackMat, side * 0.86, baseClearance + 0.30, 2.30, 0, -side * 0.22, 0);
    addPart(bodyGroup, new THREE.BoxGeometry(0.12, 0.09, 0.04), amberMarkerMat, side * 0.74, baseClearance + 0.29, 2.48);
    addPart(bodyGroup, new THREE.TorusGeometry(0.046, 0.016, 12, 20), redAccentMat, side * 0.46, baseClearance + 0.20, 2.50, 0, Math.PI * 0.5, 0);
  }
  addPart(bodyGroup, new RoundedBoxGeometry(0.44, 0.12, 0.09, 2, 0.02), gunmetalMat, 0, baseClearance + 0.30, 2.48);
  addPart(bodyGroup, new RoundedBoxGeometry(0.065, 0.075, 0.065, 2, 0.015), redAccentMat, 0.04, baseClearance + 0.30, 2.53);

  // Bullbar Hoop & Rally Spotlights
  addPart(bodyGroup, new THREE.CylinderGeometry(0.034, 0.034, 1.08, 16), armorBlackMat, 0, baseClearance + 0.69, 2.49, 0, 0, Math.PI * 0.5);
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.CylinderGeometry(0.034, 0.034, 0.38, 16), armorBlackMat, side * 0.53, baseClearance + 0.52, 2.46, -0.18, 0, -side * 0.12);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.088, 0.088, 0.075, 22), armorBlackMat, side * 0.24, baseClearance + 0.55, 2.48, Math.PI * 0.5, 0, 0);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.074, 0.074, 0.02, 22), roofPodLightMat, side * 0.24, baseClearance + 0.55, 2.52, Math.PI * 0.5, 0, 0);
  }
  addPart(bodyGroup, new RoundedBoxGeometry(1.26, 0.045, 0.54, 3, 0.015), gunmetalMat, 0, baseClearance + 0.11, 2.26, -0.42, 0, 0);

  const frontPlateMat = new THREE.MeshStandardMaterial({
    map: createHKPlateTexture('V27 HK', '#f8fafc', '#0f172a'),
    roughness: 0.25
  });
  addPart(bodyGroup, new THREE.PlaneGeometry(0.44, 0.105), frontPlateMat, 0, baseClearance + 0.43, 2.50);

  // Right A-Pillar Safari Snorkel
  addPart(bodyGroup, new RoundedBoxGeometry(0.085, 0.105, 0.58, 3, 0.025), armorBlackMat, -0.975, baseClearance + 0.80, 1.14);
  addPart(bodyGroup, new RoundedBoxGeometry(0.08, 0.66, 0.09, 3, 0.025), armorBlackMat, -0.935, baseClearance + 1.12, 0.87, -0.24, 0, 0);
  addPart(bodyGroup, new RoundedBoxGeometry(0.12, 0.105, 0.17, 3, 0.025), armorBlackMat, -0.915, baseClearance + 1.46, 0.78);

  // Modular Expedition Roof Rack + 6 High-Output Bloom LED Pods + Side Ladder
  const rackY = baseClearance + 1.515;
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new RoundedBoxGeometry(0.055, 0.055, 2.70, 3, 0.015), armorBlackMat, side * 0.82, rackY, -0.64);
    for (const fz of [0.55, -0.25, -1.05, -1.85]) {
      addPart(bodyGroup, new RoundedBoxGeometry(0.06, 0.08, 0.11, 2, 0.015), armorBlackMat, side * 0.82, rackY - 0.06, fz);
    }
  }
  for (let cz = -1.90; cz <= 0.65; cz += 0.36) {
    addPart(bodyGroup, new RoundedBoxGeometry(1.64, 0.032, 0.075, 2, 0.01), armorBlackMat, 0, rackY, cz);
  }
  addPart(bodyGroup, new RoundedBoxGeometry(1.66, 0.11, 0.08, 3, 0.02), armorBlackMat, 0, rackY + 0.05, 0.70, 0.25, 0, 0);
  for (let i = 0; i < 6; i++) {
    const px = -0.625 + i * 0.25;
    addPart(bodyGroup, new RoundedBoxGeometry(0.175, 0.125, 0.105, 3, 0.025), armorBlackMat, px, rackY + 0.085, 0.73);
    addPart(bodyGroup, new THREE.BoxGeometry(0.145, 0.09, 0.02), roofPodLightMat, px, rackY + 0.085, 0.788);
  }
  addPart(bodyGroup, new RoundedBoxGeometry(0.38, 0.055, 1.14, 3, 0.015), redAccentMat, 0.52, rackY + 0.05, -0.62);
  addPart(bodyGroup, new RoundedBoxGeometry(0.70, 0.17, 1.06, 4, 0.035), pianoBlackMat, -0.28, rackY + 0.095, -0.82);

  // Exterior Side Roof Ladder
  for (let step = 0; step < 5; step++) {
    addPart(bodyGroup, new RoundedBoxGeometry(0.04, 0.028, 0.26, 2, 0.008), armorBlackMat, 0.968, baseClearance + 0.78 + step * 0.16, -1.45);
  }
  addPart(bodyGroup, new THREE.CylinderGeometry(0.018, 0.018, 0.76, 10), armorBlackMat, 0.968, baseClearance + 1.12, -1.33);
  addPart(bodyGroup, new THREE.CylinderGeometry(0.018, 0.018, 0.76, 10), armorBlackMat, 0.968, baseClearance + 1.12, -1.57);

  // === 6. REAR TAILGATE, MATRIX LED TAILLIGHTS & EXTERNAL SPARE M/T WHEEL ===
  addPart(bodyGroup, new RoundedBoxGeometry(1.78, 0.64, 0.10, 4, 0.035), glossBlackMat, 0, baseClearance + 0.50, -2.32);
  addPart(bodyGroup, new RoundedBoxGeometry(1.98, 0.25, 0.26, 4, 0.045), armorBlackMat, 0, baseClearance + 0.24, -2.35);
  addPart(bodyGroup, new RoundedBoxGeometry(1.12, 0.045, 0.38, 3, 0.015), gunmetalMat, 0, baseClearance + 0.10, -2.30, 0.35, 0, 0);
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.TorusGeometry(0.044, 0.015, 10, 18), redAccentMat, side * 0.52, baseClearance + 0.19, -2.48, 0, Math.PI * 0.5, 0);
    addPart(bodyGroup, new RoundedBoxGeometry(0.14, 0.60, 0.10, 3, 0.025), pianoBlackMat, side * 0.875, baseClearance + 0.62, -2.31);
    for (let seg = 0; seg < 3; seg++) {
      addPart(
        bodyGroup,
        new RoundedBoxGeometry(0.10, 0.145, 0.035, 2, 0.01),
        brakeLightMat,
        side * 0.875,
        baseClearance + 0.44 + seg * 0.18,
        -2.365
      );
    }
    const rearTurn = addPart(bodyGroup, new THREE.BoxGeometry(0.09, 0.045, 0.035), amberMarkerMat, side * 0.875, baseClearance + 0.32, -2.365);
    hazardMeshes.push(rearTurn);
  }
  addPart(bodyGroup, new THREE.BoxGeometry(0.76, 0.032, 0.03), brakeLightMat, 0, baseClearance + 1.385, -2.125);

  const rearPlateMat = new THREE.MeshStandardMaterial({
    map: createHKPlateTexture('V27 HK', '#f59e0b', '#0f172a'),
    roughness: 0.25
  });
  addPart(bodyGroup, new THREE.PlaneGeometry(0.42, 0.105), rearPlateMat, 0.54, baseClearance + 0.25, -2.49, 0, Math.PI, 0);

  // === 7. 35" MUD-TERRAIN WHEELS + BEADLOCK RIMS + VENTILATED BRAKE DISCS ===
  function buildOffroadWheel(isSpare = false) {
    const wg = new THREE.Group();
    const radius = 0.435;
    const width = 0.34;

    const tireCyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width * 0.80, 36), tireMat);
    tireCyl.rotation.z = Math.PI * 0.5;
    tireCyl.castShadow = true;
    tireCyl.receiveShadow = true;
    wg.add(tireCyl);

    for (const s of [-1, 1]) {
      const sidewall = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.068, 0.072, 14, 36), tireMat);
      sidewall.rotation.y = Math.PI * 0.5;
      sidewall.position.x = s * (width * 0.32);
      wg.add(sidewall);
    }

    const rimRadius = 0.258;
    const rimCore = new THREE.Mesh(new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.86, 28), glossBlackMat);
    rimCore.rotation.z = Math.PI * 0.5;
    wg.add(rimCore);

    // Ventilated Steel Brake Rotor Disc inside Rim
    if (!isSpare) {
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.025, 24), chromeRotorMat);
      rotor.rotation.z = Math.PI * 0.5;
      wg.add(rotor);
    }

    for (const s of [-1, 1]) {
      const beadRing = new THREE.Mesh(new THREE.TorusGeometry(rimRadius - 0.012, 0.024, 12, 28), gunmetalMat);
      beadRing.rotation.y = Math.PI * 0.5;
      beadRing.position.x = s * (width * 0.44);
      wg.add(beadRing);

      // 12 Beadlock Perimeter Bolts
      for (let b = 0; b < 12; b++) {
        const ba = (b / 12) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), chromeRotorMat);
        bolt.position.set(s * (width * 0.46), Math.cos(ba) * (rimRadius - 0.012), Math.sin(ba) * (rimRadius - 0.012));
        wg.add(bolt);
      }

      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(new RoundedBoxGeometry(0.032, 0.22, 0.058, 2, 0.01), pianoBlackMat);
        spoke.position.set(s * (width * 0.42), Math.cos(ang) * 0.11, Math.sin(ang) * 0.11);
        spoke.rotation.x = -ang;
        wg.add(spoke);
      }
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, width * 0.93, 18), redAccentMat);
    hub.rotation.z = Math.PI * 0.5;
    wg.add(hub);

    if (isSpare) {
      const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.085, 32), glossBlackMat);
      cover.rotation.z = Math.PI * 0.5;
      cover.position.x = width * 0.46;
      wg.add(cover);

      const v27BadgeMat = new THREE.MeshStandardMaterial({
        map: createBadgeTexture('iCAR V27 4WD', '#ffffff', '#050608'),
        roughness: 0.15
      });
      const badgeDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), v27BadgeMat);
      badgeDisc.rotation.y = Math.PI * 0.5;
      badgeDisc.position.x = width * 0.508;
      wg.add(badgeDisc);
    }

    return wg;
  }

  const spareWheel = buildOffroadWheel(true);
  spareWheel.rotation.y = Math.PI * 0.5;
  spareWheel.position.set(-0.04, baseClearance + 0.66, -2.52);
  bodyGroup.add(spareWheel);

  const wheelConfigs = [
    { name: 'FL', x: 0.95, z: wheelZFront, side: 1, front: true },
    { name: 'FR', x: -0.95, z: wheelZFront, side: -1, front: true },
    { name: 'RL', x: 0.95, z: wheelZRear, side: 1, front: false },
    { name: 'RR', x: -0.95, z: wheelZRear, side: -1, front: false }
  ];

  const wheels = [];
  for (const cfg of wheelConfigs) {
    const coilSpring = addPart(
      bodyGroup,
      new THREE.CylinderGeometry(0.056, 0.056, 0.35, 14),
      redAccentMat,
      cfg.side * 0.66,
      baseClearance + 0.25,
      cfg.z
    );
    addPart(
      bodyGroup,
      new THREE.CylinderGeometry(0.03, 0.03, 0.19, 12),
      shockGoldMat,
      cfg.side * 0.69,
      baseClearance + 0.31,
      cfg.z + (cfg.front ? 0.09 : -0.09)
    );

    const steerHub = new THREE.Group();
    steerHub.position.set(cfg.x, 0.435, cfg.z);
    root.add(steerHub);

    const caliper = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.16, 0.095, 2, 0.02), redAccentMat);
    caliper.position.set(-cfg.side * 0.05, 0.08, cfg.front ? -0.12 : 0.12);
    steerHub.add(caliper);

    const spinGroup = buildOffroadWheel(false);
    if (cfg.side < 0) spinGroup.rotation.y = Math.PI;
    steerHub.add(spinGroup);

    wheels.push({ cfg, steerHub, spinGroup, coilSpring });
  }

  // === 8. REAL-TIME SPOTLIGHTS & PARKED INTERACTION RING ===
  const headLightLeft = new THREE.SpotLight(0xf0f7ff, 48, 75, Math.PI * 0.26, 0.48, 1.15);
  headLightLeft.position.set(0.68, baseClearance + 0.63, 2.38);
  headLightLeft.target.position.set(0.68, 0.05, 22);
  bodyGroup.add(headLightLeft);
  bodyGroup.add(headLightLeft.target);

  const headLightRight = new THREE.SpotLight(0xf0f7ff, 48, 75, Math.PI * 0.26, 0.48, 1.15);
  headLightRight.position.set(-0.68, baseClearance + 0.63, 2.38);
  headLightRight.target.position.set(-0.68, 0.05, 22);
  bodyGroup.add(headLightRight);
  bodyGroup.add(headLightRight.target);

  const roofSpot = new THREE.SpotLight(0xe0f2fe, 95, 120, Math.PI * 0.35, 0.52, 1.1);
  roofSpot.position.set(0, rackY + 0.1, 0.85);
  roofSpot.target.position.set(0, 0.0, 36);
  bodyGroup.add(roofSpot);
  bodyGroup.add(roofSpot.target);

  const tailGlow = new THREE.PointLight(0xff1525, 4.5, 9, 1.4);
  tailGlow.position.set(0, baseClearance + 0.55, -2.58);
  bodyGroup.add(tailGlow);

  // Glowing GTA Cyan Re-Entry Marker Ring on ground beside driver's door (shown when player exits car via Q!)
  const enterRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide
  });
  const enterRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.85, 32), enterRingMat);
  enterRing.rotation.x = -Math.PI * 0.5;
  enterRing.position.set(-1.75, 0.08, 0.35); // Right-side driver door in HK!
  enterRing.visible = false;
  root.add(enterRing);

  return {
    root,
    bodyGroup,
    wheels,
    brakeLightMat,
    roofPodLightMat,
    amberMarkerMat,
    roofSpot,
    headLightLeft,
    headLightRight,
    tailGlow,
    enterRing,
    setBraking(isBraking) {
      brakeLightMat.emissiveIntensity = isBraking ? 8.5 : 2.2;
      tailGlow.intensity = isBraking ? 14.0 : 4.0;
    },
    setRoofLights(enabled) {
      roofSpot.visible = enabled;
      roofPodLightMat.emissiveIntensity = enabled ? 6.5 : 0.3;
    },
    setParkedMode(isParked, pulseTime = 0) {
      enterRing.visible = isParked;
      if (isParked) {
        const blink = Math.sin(pulseTime * 7.0) > 0;
        amberMarkerMat.emissiveIntensity = blink ? 6.5 : 0.35;
        enterRing.scale.setScalar(0.95 + 0.08 * Math.sin(pulseTime * 4.5));
      } else {
        amberMarkerMat.emissiveIntensity = 3.8;
      }
    },
    updateEnvMap(newEnv) {
      for (const m of [glossBlackMat, pianoBlackMat, armorBlackMat, gunmetalMat, chromeRotorMat, glassMat]) {
        m.envMap = newEnv;
        m.needsUpdate = true;
      }
    }
  };
}
