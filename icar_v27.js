// icar_v27.js — 1:1 Styled Chery iCAR V27 (Glossy Obsidian Black Off-Road Edition)
import * as THREE from 'three';

function createTireTreadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#151618';
  ctx.fillRect(0, 0, 512, 256);

  // Aggressive Mud-Terrain (M/T) lug blocks
  ctx.fillStyle = '#2a2c30';
  const rows = 16;
  const stepY = 256 / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * stepY;
    const offset = (i % 2) * 18;
    // Shoulder lugs
    ctx.fillRect(8, y + 2, 110, stepY - 5);
    ctx.fillRect(394, y + 2, 110, stepY - 5);
    // Center interlocking mud lugs
    ctx.save();
    ctx.translate(256, y + stepY * 0.5);
    ctx.rotate((i % 2 === 0 ? 1 : -1) * 0.16);
    ctx.fillRect(-115 + offset * 0.5, -stepY * 0.34, 102, stepY * 0.68);
    ctx.fillRect(12 - offset * 0.5, -stepY * 0.34, 102, stepY * 0.68);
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
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 38px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBadgeTexture(text, fg = '#e8eef5', bg = '#08090b') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = fg;
  ctx.font = '900 36px "Segoe UI", Arial, sans-serif';
  ctx.letterSpacing = '6px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createICarV27(envMap = null) {
  const root = new THREE.Group();
  root.name = 'iCAR_V27_Offroad';

  // Body group tilts with suspension pitch & roll
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // === MATERIALS ===
  // Deep Mirror-Gloss Obsidian Black Clearcoat (signature requested look)
  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x050608,
    metalness: 0.82,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    reflectivity: 1.0,
    envMapIntensity: 2.1,
    envMap
  });

  // Secondary Piano Gloss Black Trim
  const pianoBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x020203,
    metalness: 0.65,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.3,
    envMap
  });

  // Rugged Satin Black Powder-Coated Steel (Bullbar, Rock Sliders, Roof Rack, Fender Flares)
  const armorBlackMat = new THREE.MeshStandardMaterial({
    color: 0x141619,
    metalness: 0.45,
    roughness: 0.48,
    envMapIntensity: 1.1,
    envMap
  });

  // Dark Gunmetal Skid Plate & Mechanical Parts
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x343942,
    metalness: 0.78,
    roughness: 0.32,
    envMap
  });

  // Tinted Privacy Glass
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d12,
    metalness: 0.15,
    roughness: 0.04,
    transmission: 0.25,
    transparent: true,
    opacity: 0.92,
    clearcoat: 1.0,
    envMapIntensity: 2.4,
    envMap
  });

  // Recovery Red Accent (Tow Hooks, Coilover Springs, Calipers)
  const redAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd91e2a,
    metalness: 0.55,
    roughness: 0.28
  });

  // Gold Anodized Reservoir Shocks
  const shockGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd49b27,
    metalness: 0.85,
    roughness: 0.22
  });

  // Tire Rubber
  const treadTex = createTireTreadTexture();
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18191c,
    roughness: 0.82,
    metalness: 0.08,
    bumpMap: treadTex,
    bumpScale: 0.035
  });

  // Lighting Materials
  const ledWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xeef6ff,
    emissiveIntensity: 3.5,
    roughness: 0.1
  });

  const amberMarkerMat = new THREE.MeshStandardMaterial({
    color: 0xffaa00,
    emissive: 0xff8c00,
    emissiveIntensity: 2.6,
    roughness: 0.2
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x880008,
    emissive: 0xff111e,
    emissiveIntensity: 1.4,
    roughness: 0.15
  });

  const roofPodLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xd8f0ff,
    emissiveIntensity: 4.0,
    roughness: 0.1
  });

  // Helper to enable shadows
  const addPart = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // === DIMENSIONS (iCAR V27 Lifted 4x4 Spec) ===
  // Forward is +Z, Up is +Y, Left is +X
  // Overall length ~4.98m, width ~2.04m w/ flares, height ~2.05m w/ rack, wheelbase 2.91m
  const baseClearance = 0.44; // lifted off-road clearance

  // 1. CHASSIS FRAME & LOWER BODY TUB
  addPart(bodyGroup, new THREE.BoxGeometry(1.72, 0.22, 4.55), armorBlackMat, 0, baseClearance + 0.08, 0);

  // Main Lower Boxy Body (Doors + Quarter Panels + Front Wings) - Glossy Black!
  const lowerBodyGeo = new THREE.BoxGeometry(1.88, 0.64, 4.62);
  addPart(bodyGroup, lowerBodyGeo, glossBlackMat, 0, baseClearance + 0.46, -0.02);

  // Chiseled "Scoop-Cut" Upper Beltline Shoulder Molding (Left & Right)
  addPart(bodyGroup, new THREE.BoxGeometry(1.94, 0.11, 4.54), glossBlackMat, 0, baseClearance + 0.77, -0.02);

  // Door Sculpted Side Character Creases & Gloss Door Handles
  for (const side of [-1, 1]) {
    // Deep door protective lower trim w/ satin offroad cladding
    addPart(bodyGroup, new THREE.BoxGeometry(0.05, 0.20, 1.92), armorBlackMat, side * 0.955, baseClearance + 0.25, -0.02);
    // Upper chiseled blister line
    addPart(bodyGroup, new THREE.BoxGeometry(0.03, 0.06, 3.85), glossBlackMat, side * 0.962, baseClearance + 0.66, -0.04);
    // Front & rear flush-rugged grab door handles
    addPart(bodyGroup, new THREE.BoxGeometry(0.045, 0.045, 0.18), pianoBlackMat, side * 0.97, baseClearance + 0.63, 0.42);
    addPart(bodyGroup, new THREE.BoxGeometry(0.045, 0.045, 0.18), pianoBlackMat, side * 0.97, baseClearance + 0.63, -0.52);
    // Front fender off-road side vent & amber repeater
    addPart(bodyGroup, new THREE.BoxGeometry(0.04, 0.18, 0.14), armorBlackMat, side * 0.96, baseClearance + 0.64, 1.15);
    addPart(bodyGroup, new THREE.BoxGeometry(0.045, 0.03, 0.08), amberMarkerMat, side * 0.965, baseClearance + 0.64, 1.15);
  }

  // 2. CLAMSHELL OFF-ROAD HOOD (with signature V27 power bulge & twin trail tie-down handles)
  addPart(bodyGroup, new THREE.BoxGeometry(1.82, 0.10, 1.32), glossBlackMat, 0, baseClearance + 0.83, 1.56);
  // Center sculpted power dome
  addPart(bodyGroup, new THREE.BoxGeometry(1.16, 0.06, 1.15), glossBlackMat, 0, baseClearance + 0.89, 1.54);
  // Hood trail limb-riser / tie-down brackets (left & right front corners of hood)
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.08, 0.06, 0.22), armorBlackMat, side * 0.72, baseClearance + 0.90, 2.02);
  }

  // 3. BOXY GREENHOUSE CABIN (upright A-pillar, flat roof, signature V27 thick C/D pillars)
  // Cabin core glasshouse
  addPart(bodyGroup, new THREE.BoxGeometry(1.74, 0.56, 2.98), glassMat, 0, baseClearance + 1.11, -0.56);

  // Glossy Black Pillars & Roof Cap
  // Roof panel
  addPart(bodyGroup, new THREE.BoxGeometry(1.78, 0.09, 3.06), glossBlackMat, 0, baseClearance + 1.40, -0.58);
  // Signature V27 Split "Starship" Dual Panoramic Roof Glass Strips
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.46, 0.02, 2.15), glassMat, side * 0.42, baseClearance + 1.445, -0.52);
  }
  // Roof-mounted Smart Off-Road LiDAR Pod above windshield
  addPart(bodyGroup, new THREE.BoxGeometry(0.36, 0.065, 0.22), pianoBlackMat, 0, baseClearance + 1.46, 0.78);
  addPart(bodyGroup, new THREE.BoxGeometry(0.28, 0.03, 0.04), glassMat, 0, baseClearance + 1.465, 0.89);

  // Upright A-Pillars (slightly raked ~18 deg)
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.09, 0.60, 0.11), glossBlackMat, side * 0.85, baseClearance + 1.10, 0.88, -0.24, 0, 0);
    // B-Pillars
    addPart(bodyGroup, new THREE.BoxGeometry(0.06, 0.56, 0.14), pianoBlackMat, side * 0.875, baseClearance + 1.11, 0.02);
    // Signature V27 Wide Body-Color C-Pillar / Floating D-Pillar Panel
    addPart(bodyGroup, new THREE.BoxGeometry(0.08, 0.56, 0.34), glossBlackMat, side * 0.865, baseClearance + 1.11, -1.05);
    // Rear Corner D-Pillars
    addPart(bodyGroup, new THREE.BoxGeometry(0.10, 0.56, 0.14), glossBlackMat, side * 0.855, baseClearance + 1.11, -2.02);
    // Upper Roof Side Cantrails
    addPart(bodyGroup, new THREE.BoxGeometry(0.08, 0.08, 2.98), glossBlackMat, side * 0.855, baseClearance + 1.37, -0.57);
  }

  // Square Off-Road Side Wing Mirrors with Amber Turn Signal Strip
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.04, 0.06), armorBlackMat, side * 0.96, baseClearance + 0.88, 0.72);
    addPart(bodyGroup, new THREE.BoxGeometry(0.18, 0.17, 0.11), glossBlackMat, side * 1.07, baseClearance + 0.93, 0.70);
    addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.025, 0.02), amberMarkerMat, side * 1.08, baseClearance + 0.93, 0.76);
  }

  // 4. SIGNATURE iCAR V27 FRONT FASCIA (Flat Blackout Grille + Round LED Halo Headlights)
  // Front Grille Housing
  addPart(bodyGroup, new THREE.BoxGeometry(1.84, 0.36, 0.10), pianoBlackMat, 0, baseClearance + 0.63, 2.26);
  // Horizontal Matte Slats inside Grille
  for (let s = -1; s <= 1; s++) {
    addPart(bodyGroup, new THREE.BoxGeometry(1.12, 0.035, 0.12), armorBlackMat, 0, baseClearance + 0.63 + s * 0.08, 2.27);
  }
  // Glowing "iCAR" Center Grille Badge
  const icarBadgeTex = createBadgeTexture('i C A R', '#eef6ff', '#090b0e');
  const icarBadgeMat = new THREE.MeshStandardMaterial({
    map: icarBadgeTex,
    emissiveMap: icarBadgeTex,
    emissive: 0xddeeff,
    emissiveIntensity: 0.9,
    roughness: 0.2
  });
  addPart(bodyGroup, new THREE.PlaneGeometry(0.42, 0.105), icarBadgeMat, 0, baseClearance + 0.63, 2.335);

  // Iconic Round LED Halo Headlights + Outer Amber Position Bars
  const ringGeo = new THREE.TorusGeometry(0.115, 0.018, 12, 32);
  const coreLensGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.04, 24);
  for (const side of [-1, 1]) {
    const hx = side * 0.68;
    const hy = baseClearance + 0.63;
    addPart(bodyGroup, ringGeo, ledWhiteMat, hx, hy, 2.32);
    addPart(bodyGroup, coreLensGeo, ledWhiteMat, hx, hy, 2.30, Math.PI * 0.5, 0, 0);
    // Horizontal DRL bar bisecting the round halo (V27 signature)
    addPart(bodyGroup, new THREE.BoxGeometry(0.24, 0.022, 0.03), ledWhiteMat, hx, hy, 2.33);
    // Outer vertical amber off-road marker light
    addPart(bodyGroup, new THREE.BoxGeometry(0.045, 0.22, 0.03), amberMarkerMat, side * 0.87, hy, 2.32);
  }

  // 5. OFF-ROAD MODIFICATIONS PACKAGE!
  // A) Wide Riveted Off-Road Fender Flares (Front & Rear)
  const wheelZFront = 1.46;
  const wheelZRear = -1.45;
  for (const side of [-1, 1]) {
    for (const wz of [wheelZFront, wheelZRear]) {
      // Trapezoidal rugged widebody arch flare
      addPart(bodyGroup, new THREE.BoxGeometry(0.18, 0.14, 0.96), glossBlackMat, side * 0.98, baseClearance + 0.52, wz);
      addPart(bodyGroup, new THREE.BoxGeometry(0.17, 0.34, 0.16), armorBlackMat, side * 0.975, baseClearance + 0.32, wz + 0.46, 0.22, 0, 0);
      addPart(bodyGroup, new THREE.BoxGeometry(0.17, 0.34, 0.16), armorBlackMat, side * 0.975, baseClearance + 0.32, wz - 0.46, -0.22, 0, 0);
      // Dark wheel well liner cavity
      addPart(bodyGroup, new THREE.BoxGeometry(0.32, 0.46, 0.84), pianoBlackMat, side * 0.80, baseClearance + 0.28, wz);
    }
    // Heavy-Duty Tubular Steel Rock-Slider Side Steps
    addPart(bodyGroup, new THREE.BoxGeometry(0.18, 0.055, 1.88), armorBlackMat, side * 1.01, baseClearance + 0.04, 0.0);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.028, 0.028, 1.86, 12), armorBlackMat, side * 1.08, baseClearance + 0.05, 0.0, Math.PI * 0.5, 0, 0);
  }

  // B) Heavy-Duty Off-Road Steel Winch Bumper, Bullbar, Skid Plate & Tow Shackles
  addPart(bodyGroup, new THREE.BoxGeometry(1.98, 0.26, 0.28), armorBlackMat, 0, baseClearance + 0.28, 2.34);
  // Angled corner approach wings
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.36, 0.22, 0.24), armorBlackMat, side * 0.86, baseClearance + 0.30, 2.30, 0, -side * 0.22, 0);
    // Amber Bumper Fog Pods
    addPart(bodyGroup, new THREE.BoxGeometry(0.11, 0.09, 0.04), amberMarkerMat, side * 0.74, baseClearance + 0.29, 2.47);
    // Red Forged Recovery Tow Shackles
    addPart(bodyGroup, new THREE.TorusGeometry(0.045, 0.015, 10, 18), redAccentMat, side * 0.46, baseClearance + 0.20, 2.49, 0, Math.PI * 0.5, 0);
  }
  // Center Winch Fairlead & Synthetic Rope Hook
  addPart(bodyGroup, new THREE.BoxGeometry(0.42, 0.11, 0.08), gunmetalMat, 0, baseClearance + 0.30, 2.47);
  addPart(bodyGroup, new THREE.BoxGeometry(0.06, 0.07, 0.06), redAccentMat, 0.04, baseClearance + 0.30, 2.52);

  // Tubular Steel A-Frame Bullbar Hoop over Grille
  addPart(bodyGroup, new THREE.CylinderGeometry(0.032, 0.032, 1.06, 14), armorBlackMat, 0, baseClearance + 0.68, 2.48, 0, 0, Math.PI * 0.5);
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.CylinderGeometry(0.032, 0.032, 0.36, 14), armorBlackMat, side * 0.52, baseClearance + 0.52, 2.45, -0.18, 0, -side * 0.12);
    // Auxiliary Bullbar Round LED Rally Spotlights
    addPart(bodyGroup, new THREE.CylinderGeometry(0.085, 0.085, 0.07, 20), armorBlackMat, side * 0.24, baseClearance + 0.55, 2.47, Math.PI * 0.5, 0, 0);
    addPart(bodyGroup, new THREE.CylinderGeometry(0.072, 0.072, 0.02, 20), roofPodLightMat, side * 0.24, baseClearance + 0.55, 2.505, Math.PI * 0.5, 0, 0);
  }

  // Front Ribbed Metal Skid Plate (angled for 38° off-road approach angle)
  addPart(bodyGroup, new THREE.BoxGeometry(1.24, 0.04, 0.52), gunmetalMat, 0, baseClearance + 0.11, 2.26, -0.42, 0, 0);

  // Front HK White Registration Plate ("V27 HK")
  const frontPlateMat = new THREE.MeshStandardMaterial({
    map: createHKPlateTexture('V27 HK', '#f5f7fa', '#111111'),
    roughness: 0.3
  });
  addPart(bodyGroup, new THREE.PlaneGeometry(0.44, 0.105), frontPlateMat, 0, baseClearance + 0.42, 2.49);

  // C) Raised Right-Side A-Pillar Safari Snorkel (Classic HK/Offroad 4x4 Upgrade)
  // Right side in LHT HK is driver's side (-X if +X is left: wait, forward=+Z, up=+Y -> right-hand rule: +X cross +Y = +Z, so +X is LEFT, -X is RIGHT!)
  addPart(bodyGroup, new THREE.BoxGeometry(0.08, 0.10, 0.56), armorBlackMat, -0.97, baseClearance + 0.80, 1.14);
  addPart(bodyGroup, new THREE.BoxGeometry(0.075, 0.66, 0.085), armorBlackMat, -0.93, baseClearance + 1.12, 0.87, -0.24, 0, 0);
  // Forward-facing ram air snorkel intake head
  addPart(bodyGroup, new THREE.BoxGeometry(0.11, 0.10, 0.16), armorBlackMat, -0.91, baseClearance + 1.46, 0.78);

  // D) Modular Expedition Platform Roof Rack + 6 High-Power LED Off-Road Spotlights + Side Ladder
  const rackY = baseClearance + 1.51;
  // Side rails & crossbars
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.05, 0.05, 2.68), armorBlackMat, side * 0.82, rackY, -0.64);
    for (const fz of [0.55, -0.25, -1.05, -1.85]) {
      addPart(bodyGroup, new THREE.BoxGeometry(0.06, 0.08, 0.10), armorBlackMat, side * 0.82, rackY - 0.06, fz);
    }
  }
  for (let cz = -1.90; cz <= 0.65; cz += 0.36) {
    addPart(bodyGroup, new THREE.BoxGeometry(1.64, 0.03, 0.07), armorBlackMat, 0, rackY, cz);
  }
  // Aerodynamic front wind fairing & 6-Pod Off-Road LED Lightbar!
  addPart(bodyGroup, new THREE.BoxGeometry(1.66, 0.10, 0.08), armorBlackMat, 0, rackY + 0.05, 0.70, 0.25, 0, 0);
  const roofPods = [];
  for (let i = 0; i < 6; i++) {
    const px = -0.625 + i * 0.25;
    addPart(bodyGroup, new THREE.BoxGeometry(0.17, 0.12, 0.10), armorBlackMat, px, rackY + 0.08, 0.73);
    const lens = addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.09, 0.02), roofPodLightMat, px, rackY + 0.08, 0.785);
    roofPods.push(lens);
  }
  // Roof-mounted Matte Recovery Traction Boards & Expedition Cargo Case
  addPart(bodyGroup, new THREE.BoxGeometry(0.36, 0.05, 1.12), redAccentMat, 0.52, rackY + 0.045, -0.62);
  addPart(bodyGroup, new THREE.BoxGeometry(0.68, 0.16, 1.05), pianoBlackMat, -0.28, rackY + 0.09, -0.82);

  // Left-Side Exterior Roof Access Ladder (mounted over rear C/D quarter)
  for (let step = 0; step < 5; step++) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.04, 0.025, 0.26), armorBlackMat, 0.96, baseClearance + 0.78 + step * 0.16, -1.45);
  }
  addPart(bodyGroup, new THREE.BoxGeometry(0.035, 0.74, 0.03), armorBlackMat, 0.96, baseClearance + 1.12, -1.33);
  addPart(bodyGroup, new THREE.BoxGeometry(0.035, 0.74, 0.03), armorBlackMat, 0.96, baseClearance + 1.12, -1.57);

  // 6. REAR TAILGATE, VERTICAL LED TAILLIGHTS & FULL-SIZE EXTERNAL M/T SPARE WHEEL
  // Side-swinging flat boxy tailgate
  addPart(bodyGroup, new THREE.BoxGeometry(1.76, 0.62, 0.08), glossBlackMat, 0, baseClearance + 0.50, -2.32);
  // Rear Steel Off-Road Bumper + Tow Hitch + Red Shackles + Rear Diffuser Skid
  addPart(bodyGroup, new THREE.BoxGeometry(1.96, 0.24, 0.24), armorBlackMat, 0, baseClearance + 0.24, -2.35);
  addPart(bodyGroup, new THREE.BoxGeometry(1.10, 0.04, 0.36), gunmetalMat, 0, baseClearance + 0.10, -2.30, 0.35, 0, 0);
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.TorusGeometry(0.042, 0.014, 10, 18), redAccentMat, side * 0.52, baseClearance + 0.19, -2.47, 0, Math.PI * 0.5, 0);
  }

  // Signature Vertical Multi-Segment Matrix LED Taillights
  const brakeMeshes = [];
  for (const side of [-1, 1]) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.13, 0.58, 0.09), pianoBlackMat, side * 0.87, baseClearance + 0.62, -2.31);
    for (let seg = 0; seg < 3; seg++) {
      const bm = addPart(
        bodyGroup,
        new THREE.BoxGeometry(0.095, 0.14, 0.03),
        brakeLightMat,
        side * 0.87,
        baseClearance + 0.44 + seg * 0.18,
        -2.36
      );
      brakeMeshes.push(bm);
    }
  }
  // High-mount third brake light bar under roof spoiler
  const highBrake = addPart(bodyGroup, new THREE.BoxGeometry(0.72, 0.03, 0.03), brakeLightMat, 0, baseClearance + 1.38, -2.12);
  brakeMeshes.push(highBrake);

  // Rear HK Yellow Registration Plate ("V27 HK") on left lower tailgate
  const rearPlateMat = new THREE.MeshStandardMaterial({
    map: createHKPlateTexture('V27 HK', '#f5b800', '#111111'),
    roughness: 0.3
  });
  addPart(bodyGroup, new THREE.PlaneGeometry(0.42, 0.105), rearPlateMat, 0.54, baseClearance + 0.25, -2.48, 0, Math.PI, 0);

  // Helper to build a 35-inch Off-Road Mud-Terrain Wheel + Beadlock Gloss/Satin Rim
  function buildOffroadWheel(isSpare = false) {
    const wg = new THREE.Group();
    const radius = 0.43; // ~34.5" off-road M/T tire
    const width = 0.33;

    // Chunky M/T Tire Cylinder + Sidewall Torus Shoulders
    const tireCyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width * 0.82, 32), tireMat);
    tireCyl.rotation.z = Math.PI * 0.5;
    tireCyl.castShadow = true;
    tireCyl.receiveShadow = true;
    wg.add(tireCyl);

    for (const s of [-1, 1]) {
      const sidewall = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.065, 0.068, 12, 32), tireMat);
      sidewall.rotation.y = Math.PI * 0.5;
      sidewall.position.x = s * (width * 0.33);
      wg.add(sidewall);
    }

    // 18" Beadlock Off-Road Alloy Rim (Gloss Black Core + Gunmetal Beadlock Ring)
    const rimRadius = 0.255;
    const rimCore = new THREE.Mesh(new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.86, 24), glossBlackMat);
    rimCore.rotation.z = Math.PI * 0.5;
    wg.add(rimCore);

    for (const s of [-1, 1]) {
      const beadRing = new THREE.Mesh(new THREE.TorusGeometry(rimRadius - 0.015, 0.022, 10, 24), gunmetalMat);
      beadRing.rotation.y = Math.PI * 0.5;
      beadRing.position.x = s * (width * 0.44);
      wg.add(beadRing);

      // 6 rugged off-road spokes
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.21, 0.055), pianoBlackMat);
        spoke.position.set(s * (width * 0.42), Math.cos(ang) * 0.11, Math.sin(ang) * 0.11);
        spoke.rotation.x = -ang;
        wg.add(spoke);
      }
    }

    // Center Hub Cap
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, width * 0.92, 16), redAccentMat);
    hub.rotation.z = Math.PI * 0.5;
    wg.add(hub);

    if (isSpare) {
      // Glossy Black Spare Tire Center Cover Badge ("iCAR V27")
      const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.08, 28), glossBlackMat);
      cover.rotation.z = Math.PI * 0.5;
      cover.position.x = width * 0.46;
      wg.add(cover);

      const v27BadgeMat = new THREE.MeshStandardMaterial({
        map: createBadgeTexture('V27 4WD', '#ffffff', '#050608'),
        roughness: 0.15
      });
      const badgeDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.08), v27BadgeMat);
      badgeDisc.rotation.y = Math.PI * 0.5;
      badgeDisc.position.x = width * 0.505;
      wg.add(badgeDisc);
    }

    return wg;
  }

  // Mount Full-Size Spare M/T Wheel on Rear Tailgate!
  const spareWheel = buildOffroadWheel(true);
  spareWheel.rotation.y = Math.PI * 0.5; // face backward (-Z)
  spareWheel.position.set(-0.04, baseClearance + 0.66, -2.51);
  bodyGroup.add(spareWheel);

  // 7. 4 INDEPENDENT WHEELS + VISIBLE LONG-TRAVEL COILOVER SUSPENSION
  // Order: 0 = Front-Left (+X,+Z), 1 = Front-Right (-X,+Z), 2 = Rear-Left (+X,-Z), 3 = Rear-Right (-X,-Z)
  const wheelConfigs = [
    { name: 'FL', x: 0.94, z: wheelZFront, side: 1, front: true },
    { name: 'FR', x: -0.94, z: wheelZFront, side: -1, front: true },
    { name: 'RL', x: 0.94, z: wheelZRear, side: 1, front: false },
    { name: 'RR', x: -0.94, z: wheelZRear, side: -1, front: false }
  ];

  const wheels = [];
  for (const cfg of wheelConfigs) {
    // Suspension strut visible inside wheel arch (attached to bodyGroup)
    const coilSpring = addPart(
      bodyGroup,
      new THREE.CylinderGeometry(0.055, 0.055, 0.34, 12),
      redAccentMat,
      cfg.side * 0.66,
      baseClearance + 0.25,
      cfg.z
    );
    // Gold Piggyback Reservoir
    addPart(
      bodyGroup,
      new THREE.CylinderGeometry(0.028, 0.028, 0.18, 10),
      shockGoldMat,
      cfg.side * 0.68,
      baseClearance + 0.31,
      cfg.z + (cfg.front ? 0.09 : -0.09)
    );

    // Steering knuckle group (attached to root so wheel vertical travel is independent of body roll)
    const steerHub = new THREE.Group();
    steerHub.position.set(cfg.x, 0.43, cfg.z);
    root.add(steerHub);

    // Red Performance Brake Caliper (stays upright inside rim, doesn't spin with tire)
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.09), redAccentMat);
    caliper.position.set(-cfg.side * 0.06, 0.08, cfg.front ? -0.11 : 0.11);
    steerHub.add(caliper);

    const spinGroup = buildOffroadWheel(false);
    // Orient outer face outward
    if (cfg.side < 0) {
      spinGroup.rotation.y = Math.PI;
    }
    steerHub.add(spinGroup);

    wheels.push({
      cfg,
      steerHub,
      spinGroup,
      coilSpring
    });
  }

  // 8. REAL-TIME HEADLIGHT & ROOF OFF-ROAD SPOTLIGHT BEAMS
  const headLightLeft = new THREE.SpotLight(0xf2f8ff, 38, 65, Math.PI * 0.24, 0.45, 1.2);
  headLightLeft.position.set(0.68, baseClearance + 0.63, 2.35);
  headLightLeft.target.position.set(0.68, 0.1, 18);
  bodyGroup.add(headLightLeft);
  bodyGroup.add(headLightLeft.target);

  const headLightRight = new THREE.SpotLight(0xf2f8ff, 38, 65, Math.PI * 0.24, 0.45, 1.2);
  headLightRight.position.set(-0.68, baseClearance + 0.63, 2.35);
  headLightRight.target.position.set(-0.68, 0.1, 18);
  bodyGroup.add(headLightRight);
  bodyGroup.add(headLightRight.target);

  // Roof Trail Floodlight (Toggled via 'L')
  const roofSpot = new THREE.SpotLight(0xdff2ff, 85, 110, Math.PI * 0.34, 0.5, 1.1);
  roofSpot.position.set(0, rackY + 0.1, 0.85);
  roofSpot.target.position.set(0, 0.0, 32);
  roofSpot.visible = true;
  bodyGroup.add(roofSpot);
  bodyGroup.add(roofSpot.target);

  // Rear Red Tailglow PointLight
  const tailGlow = new THREE.PointLight(0xff1522, 3.5, 8, 1.5);
  tailGlow.position.set(0, baseClearance + 0.55, -2.55);
  bodyGroup.add(tailGlow);

  return {
    root,
    bodyGroup,
    wheels,
    brakeLightMat,
    roofPodLightMat,
    roofSpot,
    headLightLeft,
    headLightRight,
    tailGlow,
    setBraking(isBraking) {
      brakeLightMat.emissiveIntensity = isBraking ? 6.5 : 1.4;
      tailGlow.intensity = isBraking ? 11.0 : 3.0;
    },
    setRoofLights(enabled) {
      roofSpot.visible = enabled;
      roofPodLightMat.emissiveIntensity = enabled ? 5.5 : 0.25;
    },
    updateEnvMap(newEnv) {
      glossBlackMat.envMap = newEnv;
      pianoBlackMat.envMap = newEnv;
      armorBlackMat.envMap = newEnv;
      glassMat.envMap = newEnv;
      glossBlackMat.needsUpdate = true;
      pianoBlackMat.needsUpdate = true;
    }
  };
}
