// world_chunghau.js — Next-Gen GTA-Style 3D Chung Hau Street (忠孝街), Ho Man Tin, Hong Kong
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ORIGIN_GPS, CIRCUIT_GPS, BUILDINGS_GPS } from './chunghau_data.js';

const M_PER_DEG_LAT = 110735.0;
const M_PER_DEG_LON = 102820.0;
const BASE_ELEVATION = 35.0;

export function gpsToWorld(lat, lon, ele = BASE_ELEVATION) {
  const x = -(lon - ORIGIN_GPS.lon) * M_PER_DEG_LON;
  const z = (lat - ORIGIN_GPS.lat) * M_PER_DEG_LAT;
  const y = (ele - BASE_ELEVATION) * 0.92;
  return new THREE.Vector3(x, y, z);
}

export function worldToGps(x, z) {
  const lon = ORIGIN_GPS.lon - x / M_PER_DEG_LON;
  const lat = ORIGIN_GPS.lat + z / M_PER_DEG_LAT;
  return { lat, lon };
}

export function headingToCompassDeg(headingRad) {
  return ((-headingRad * 180) / Math.PI % 360 + 360) % 360;
}

// === PBR WET-SHEEN HONG KONG ASPHALT + ROUGHNESS MAP ===
function createPBRAsphaltMaps() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const rc = document.createElement('canvas');
  rc.width = 512;
  rc.height = 1024;
  const rctx = rc.getContext('2d');

  // Deep realistic dark HK tarmac
  ctx.fillStyle = '#1c1f24';
  ctx.fillRect(0, 0, 512, 1024);

  // Base roughness (0.72 matte stone, 0.18 glossy damp wheel tracks!)
  rctx.fillStyle = '#b5b5b5';
  rctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 6500; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 1024;
    const v = 20 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Glossy Tire-Polished Sheen Tracks (catches sunset & neon reflections!)
  const drawSheenTrack = (xCenter, w) => {
    const g = rctx.createLinearGradient(xCenter - w * 0.5, 0, xCenter + w * 0.5, 0);
    g.addColorStop(0, 'rgba(180,180,180,0)');
    g.addColorStop(0.5, 'rgba(38,38,38,0.88)');
    g.addColorStop(1, 'rgba(180,180,180,0)');
    rctx.fillStyle = g;
    rctx.fillRect(xCenter - w * 0.5, 0, w, 1024);

    ctx.fillStyle = 'rgba(8, 10, 14, 0.34)';
    ctx.fillRect(xCenter - w * 0.4, 0, w * 0.8, 1024);
  };
  drawSheenTrack(135, 115);
  drawSheenTrack(377, 115);

  // Specular wet puddles for GTA 6 Vice/Kowloon street sheen
  for (let p = 0; p < 7; p++) {
    const px = 65 + Math.random() * 380;
    const py = 70 + p * 135;
    const rad = 28 + Math.random() * 34;
    const pg = rctx.createRadialGradient(px, py, 3, px, py, rad);
    pg.addColorStop(0, 'rgba(18,18,18,0.95)');
    pg.addColorStop(1, 'rgba(175,175,175,0)');
    rctx.fillStyle = pg;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();
  }

  // Crisp Thermoplastic HK Double Yellow Kerb Lines
  ctx.fillStyle = '#f5b800';
  ctx.fillRect(14, 0, 6, 1024);
  ctx.fillRect(25, 0, 6, 1024);
  ctx.fillRect(481, 0, 6, 1024);
  ctx.fillRect(492, 0, 6, 1024);

  // Center White Lane Divider + HK "SLOW 慢駛" Stencil
  ctx.fillStyle = '#f1f5f9';
  for (let y = 0; y < 1024; y += 128) {
    ctx.fillRect(252, y + 16, 8, 74);
  }
  ctx.save();
  ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
  ctx.font = '900 32px "Microsoft JhengHei", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.scale(1, 1.8);
  ctx.fillText('慢駛', 135, 240);
  ctx.fillText('SLOW', 135, 276);
  ctx.restore();

  const colorMap = new THREE.CanvasTexture(c);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.anisotropy = 16;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const roughMap = new THREE.CanvasTexture(rc);
  roughMap.wrapS = THREE.RepeatWrapping;
  roughMap.wrapT = THREE.RepeatWrapping;
  roughMap.anisotropy = 8;

  return { colorMap, roughMap };
}

function createKerbTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f1f5f9' : '#14161a';
    ctx.fillRect(0, i * 64, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// === HIGH-RES PBR HONG KONG TOWER FACADES (Reflective Glass + Lit Windows) ===
function createPBRHKFacade(style = 'oi_man') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const rc = document.createElement('canvas');
  rc.width = 512;
  rc.height = 1024;
  const rctx = rc.getContext('2d');

  const ec = document.createElement('canvas');
  ec.width = 512;
  ec.height = 1024;
  const ectx = ec.getContext('2d');

  const palettes = {
    oi_man: { wall: '#cfc5b4', accent: '#a84c32', spandrel: '#8b8274', glass: '#182430', warm1: '#ffe099', warm2: '#ffd166' },
    chun_man: { wall: '#c7baa5', accent: '#4d6575', spandrel: '#847b6c', glass: '#16222e', warm1: '#ffdf94', warm2: '#bae6fd' },
    glass_luxury: { wall: '#101b29', accent: '#9a7b4f', spandrel: '#1a2838', glass: '#0c1a2b', warm1: '#7dd3fc', warm2: '#fde68a' },
    govt: { wall: '#bcc4ce', accent: '#2b4963', spandrel: '#7c8694', glass: '#182635', warm1: '#e0f2fe', warm2: '#fef3c7' }
  };
  const pal = palettes[style] || palettes.oi_man;

  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, 512, 1024);

  rctx.fillStyle = style === 'glass_luxury' ? '#383838' : '#d8d8d8';
  rctx.fillRect(0, 0, 512, 1024);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 1024);

  // Architectural vertical fins & recessed bays
  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, 0, 22, 1024);
  ctx.fillRect(244, 0, 24, 1024);
  ctx.fillRect(490, 0, 22, 1024);

  // Ground-floor dark commercial/lobby podium strip
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 960, 512, 64);

  const rows = 24;
  const cols = 8;
  const cellW = 512 / cols;
  const cellH = 955 / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * cellH;
    ctx.fillStyle = pal.spandrel;
    ctx.fillRect(0, y, 512, 6);

    for (let col = 0; col < cols; col++) {
      const x = col * cellW;
      const litRoll = Math.random();
      const isLit = litRoll < 0.36;
      const litColor = litRoll < 0.24 ? pal.warm1 : pal.warm2;

      ctx.fillStyle = isLit ? litColor : pal.glass;
      ctx.fillRect(x + 10, y + 9, cellW - 20, cellH - 15);

      // Smooth reflective glass on roughness map!
      rctx.fillStyle = '#202020';
      rctx.fillRect(x + 10, y + 9, cellW - 20, cellH - 15);

      if (isLit) {
        ectx.fillStyle = litColor;
        ectx.fillRect(x + 11, y + 10, cellW - 22, cellH - 17);
      }

      // 3D-shaded Hong Kong window AC unit & laundry shade
      if (style !== 'glass_luxury' && (r * 3 + col) % 3 === 0) {
        ctx.fillStyle = '#6c727a';
        ctx.fillRect(x + 12, y + cellH - 12, 19, 9);
        ctx.fillStyle = '#383c42';
        ctx.fillRect(x + 14, y + cellH - 10, 15, 5);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(rc);
  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, roughnessMap, emissiveMap };
}

// === HONG KONG OVERHANGING NEON STREET SIGNS & BILINGUAL ROAD SIGNS ===
function createNeonSignMesh(zhText, subText, neonHex, bgHex = '#090d16') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = neonHex;
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 152);

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = neonHex;
  ctx.shadowBlur = 18;
  ctx.font = '900 58px "Microsoft JhengHei", "PingFang HK", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(zhText, 256, 92);

  ctx.fillStyle = neonHex;
  ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(subText, 256, 146);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const group = new THREE.Group();
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), bracketMat);
  bar.position.set(-0.8, 0.4, 0);
  group.add(bar);

  const signMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(neonHex),
    emissiveIntensity: 2.4,
    roughness: 0.2
  });
  const box = new THREE.Mesh(new RoundedBoxGeometry(3.4, 1.28, 0.16, 2, 0.03), signMat);
  box.position.set(1.1, 0, 0);
  group.add(box);
  return group;
}

function createHKStreetSignMesh(zhText, enText, isLandmark = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');

  if (isLandmark) {
    ctx.fillStyle = '#0a2540';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px "Microsoft JhengHei", "PingFang HK", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(zhText, 256, 68);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(enText, 256, 122);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 48px "Microsoft JhengHei", "PingFang HK", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(zhText, 256, 68);
    ctx.font = 'bold 28px "Arial", sans-serif';
    ctx.fillText(enText, 256, 122);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.28 });
  const signW = isLandmark ? 3.8 : 2.3;
  const signH = isLandmark ? 1.2 : 0.72;
  const postH = isLandmark ? 3.6 : 2.2;

  for (const sx of [-signW * 0.36, signW * 0.36]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, postH, 10), postMat);
    post.position.set(sx, postH * 0.5, 0);
    group.add(post);
  }

  const plateMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: isLandmark ? 0x1e3a5f : 0x222222,
    emissiveMap: tex,
    emissiveIntensity: isLandmark ? 0.65 : 0.15,
    roughness: 0.25
  });
  const plate = new THREE.Mesh(new RoundedBoxGeometry(signW, signH, 0.09, 2, 0.02), plateMat);
  plate.position.set(0, postH + signH * 0.3, 0);
  group.add(plate);
  return group;
}

export function buildChungHauWorld(scene, envMap = null) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const rawPts = CIRCUIT_GPS.map(p => gpsToWorld(p.lat, p.lon, p.ele));
  const filteredPts = [];
  for (let i = 0; i < rawPts.length; i++) {
    const pt = rawPts[i];
    if (filteredPts.length === 0 || pt.distanceTo(filteredPts[filteredPts.length - 1]) > 4.2) {
      filteredPts.push(pt);
    }
  }
  if (filteredPts[0].distanceTo(filteredPts[filteredPts.length - 1]) < 4.5) filteredPts.pop();

  const smoothedElev = filteredPts.map((p, i) => {
    const prev = filteredPts[(i - 1 + filteredPts.length) % filteredPts.length].y;
    const next = filteredPts[(i + 1) % filteredPts.length].y;
    return prev * 0.25 + p.y * 0.5 + next * 0.25;
  });
  filteredPts.forEach((p, i) => { p.y = smoothedElev[i]; });

  const mainCurve = new THREE.CatmullRomCurve3(filteredPts, true, 'centripetal', 0.35);
  const SAMPLES = 720;
  const roadSamples = [];
  const roadHalfWidth = 6.4;
  const kerbWidth = 0.45;
  const sidewalkWidth = 2.6;

  for (let i = 0; i < SAMPLES; i++) {
    const t = i / SAMPLES;
    const pos = mainCurve.getPointAt(t);
    const tan = mainCurve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    const gps = worldToGps(pos.x, pos.z);
    const streetName = t < 0.83 ? 'Chung Hau Street 忠孝街' : 'Fat Kwong Street 佛光街';
    roadSamples.push({ t, pos, tan, right, gps, streetName });
  }

  // Off-Road Ho Man Tin Rocky Hill Trail
  const offroadStart = roadSamples[Math.floor(SAMPLES * 0.37)].pos.clone();
  const offroadEnd = roadSamples[Math.floor(SAMPLES * 0.70)].pos.clone();
  const mid1 = offroadStart.clone().lerp(offroadEnd, 0.33).add(new THREE.Vector3(-28, 7.5, 18));
  const mid2 = offroadStart.clone().lerp(offroadEnd, 0.67).add(new THREE.Vector3(-18, 9.2, -12));
  const offroadCurve = new THREE.CatmullRomCurve3([offroadStart, mid1, mid2, offroadEnd], false, 'centripetal');
  const OFFROAD_SAMPLES = 160;
  const offroadSamples = [];
  for (let i = 0; i <= OFFROAD_SAMPLES; i++) {
    const u = i / OFFROAD_SAMPLES;
    const pos = offroadCurve.getPointAt(u);
    const env = Math.sin(u * Math.PI);
    pos.y += env * (Math.sin(u * 26) * 0.55 + Math.cos(u * 13) * 0.4);
    const tan = offroadCurve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    offroadSamples.push({ u, pos, tan, right });
  }

  // === PBR WET-SHEEN ASPHALT RIBBON, KERBS, SIDEWALKS & CAT'S-EYE ROAD STUDS ===
  const asphaltMaps = createPBRAsphaltMaps();
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltMaps.colorMap,
    roughnessMap: asphaltMaps.roughMap,
    bumpMap: asphaltMaps.roughMap,
    bumpScale: 0.012,
    roughness: 0.85,
    metalness: 0.14,
    envMapIntensity: 1.65,
    envMap
  });

  const kerbMat = new THREE.MeshStandardMaterial({ map: createKerbTexture(), roughness: 0.5 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x857870, roughness: 0.82 });
  const retainingWallMat = new THREE.MeshStandardMaterial({ color: 0x4b5257, roughness: 0.9 });

  function buildRibbonMesh(samples, closed, offsetLeft, offsetRight, yLeft, yRight, mat, vScale = 0.08) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const count = samples.length;
    const totalSegs = closed ? count : count - 1;
    let distAcc = 0;

    for (let i = 0; i <= totalSegs; i++) {
      const s = samples[i % count];
      if (i > 0) distAcc += s.pos.distanceTo(samples[(i - 1) % count].pos);
      const pL = s.pos.clone().addScaledVector(s.right, offsetLeft);
      pL.y += yLeft;
      const pR = s.pos.clone().addScaledVector(s.right, offsetRight);
      pR.y += yRight;

      positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      uvs.push(0, distAcc * vScale, 1, distAcc * vScale);

      if (i < totalSegs) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1);
        indices.push(base + 1, base + 2, base + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  worldGroup.add(buildRibbonMesh(roadSamples, true, -roadHalfWidth, roadHalfWidth, 0.02, 0.02, roadMat, 0.075));
  worldGroup.add(buildRibbonMesh(roadSamples, true, -(roadHalfWidth + kerbWidth), -roadHalfWidth, 0.16, 0.03, kerbMat, 0.35));
  worldGroup.add(buildRibbonMesh(roadSamples, true, roadHalfWidth, roadHalfWidth + kerbWidth, 0.03, 0.16, kerbMat, 0.35));
  worldGroup.add(buildRibbonMesh(roadSamples, true, -(roadHalfWidth + kerbWidth + sidewalkWidth), -(roadHalfWidth + kerbWidth), 0.17, 0.16, sidewalkMat, 0.2));
  worldGroup.add(buildRibbonMesh(roadSamples, true, roadHalfWidth + kerbWidth, roadHalfWidth + kerbWidth + sidewalkWidth, 0.16, 0.17, sidewalkMat, 0.2));
  worldGroup.add(buildRibbonMesh(roadSamples, true, -(roadHalfWidth + kerbWidth + sidewalkWidth + 4.8), -(roadHalfWidth + kerbWidth + sidewalkWidth), 4.2, 0.17, retainingWallMat, 0.1));
  worldGroup.add(buildRibbonMesh(roadSamples, true, roadHalfWidth + kerbWidth + sidewalkWidth, roadHalfWidth + kerbWidth + sidewalkWidth + 14.0, 0.17, -6.5, retainingWallMat, 0.1));

  // Glowing Reflective Cat's-Eye Centerline Road Studs (InstancedMesh for 0 draw-call overhead!)
  const studCount = Math.floor(SAMPLES / 3);
  const studInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.12, 0.035, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe599, emissiveIntensity: 3.2 }),
    studCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < studCount; i++) {
    const s = roadSamples[i * 3];
    dummy.position.copy(s.pos).add(new THREE.Vector3(0, 0.032, 0));
    dummy.lookAt(s.pos.clone().add(s.tan));
    dummy.updateMatrix();
    studInst.setMatrixAt(i, dummy.matrix);
  }
  worldGroup.add(studInst);

  // Off-Road Trail
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x57412d, roughness: 0.94 });
  const offroadHalfWidth = 4.6;
  worldGroup.add(buildRibbonMesh(offroadSamples, false, -offroadHalfWidth, offroadHalfWidth, 0.05, 0.05, dirtMat, 0.12));

  const rockGeo = new THREE.DodecahedronGeometry(0.85, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.88 });
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff4500, emissiveIntensity: 1.8 });
  for (let i = 4; i < offroadSamples.length - 4; i += 6) {
    const s = offroadSamples[i];
    for (const side of [-1, 1]) {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      const scale = 0.7 + (i % 5) * 0.32;
      rock.scale.set(scale * 1.3, scale * 0.85, scale);
      rock.position.copy(s.pos).addScaledVector(s.right, side * (offroadHalfWidth + 1.1));
      rock.position.y += 0.2;
      rock.rotation.set(i * 0.4, i * 0.9, 0);
      rock.castShadow = true;
      worldGroup.add(rock);

      if (i % 12 === 4) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), markerMat);
        post.position.copy(s.pos).addScaledVector(s.right, side * (offroadHalfWidth + 0.35));
        post.position.y += 0.55;
        worldGroup.add(post);
      }
    }
  }

  function findNearestRoadSample(x, z) {
    let bestD2 = Infinity;
    let best = roadSamples[0];
    for (let i = 0; i < SAMPLES; i += 6) {
      const s = roadSamples[i];
      const dx = x - s.pos.x, dz = z - s.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    const centerIdx = Math.round(best.t * SAMPLES);
    for (let k = -6; k <= 6; k++) {
      const idx = (centerIdx + k + SAMPLES) % SAMPLES;
      const s = roadSamples[idx];
      const dx = x - s.pos.x, dz = z - s.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    let bestOffD2 = Infinity;
    let bestOff = null;
    for (let i = 0; i < offroadSamples.length; i += 2) {
      const os = offroadSamples[i];
      const dx = x - os.pos.x, dz = z - os.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestOffD2) { bestOffD2 = d2; bestOff = os; }
    }
    return { road: best, roadDist: Math.sqrt(bestD2), offroad: bestOff, offroadDist: Math.sqrt(bestOffD2) };
  }

  // Rolling Kowloon Subtropical Hillside Terrain
  const terrainGeo = new THREE.PlaneGeometry(1800, 1800, 92, 92);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i), vz = tPos.getZ(i);
    const near = findNearestRoadSample(vx, vz);
    const distFromHillPeak = Math.hypot(vx - 35, vz - 110);
    const hillY = Math.max(-10, 43 - distFromHillPeak * 0.085);
    if (near.roadDist < 22) {
      tPos.setY(i, near.road.pos.y - 1.45);
    } else {
      const blend = THREE.MathUtils.clamp((near.roadDist - 22) / 45, 0, 1);
      tPos.setY(i, THREE.MathUtils.lerp(near.road.pos.y - 1.2, hillY, blend));
    }
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ color: 0x1e3522, roughness: 0.94 })
  );
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);
  const proceduralScenery = [terrainMesh];

  // === EXTRUDE ALL 278 REAL HONG KONG TOWERS WITH PBR REFLECTIVE GLASS & EMISSIVE WINDOWS ===
  const facadeStyles = ['oi_man', 'chun_man', 'glass_luxury', 'govt'];
  const facadeMaterials = facadeStyles.map((st) => {
    const maps = createPBRHKFacade(st);
    return new THREE.MeshStandardMaterial({
      map: maps.map,
      roughnessMap: maps.roughnessMap,
      emissiveMap: maps.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      metalness: st === 'glass_luxury' ? 0.72 : 0.18,
      envMapIntensity: st === 'glass_luxury' ? 1.8 : 0.9,
      envMap
    });
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x323840, roughness: 0.85 });
  const petroRedMat = new THREE.MeshStandardMaterial({ color: 0xd91e18, emissive: 0xb91c1c, emissiveIntensity: 0.8 });

  const buildingMinimapPolys = [];
  for (let bIdx = 0; bIdx < BUILDINGS_GPS.length; bIdx++) {
    const b = BUILDINGS_GPS[bIdx];
    const pts2d = b.footprint.map(([lat, lon]) => {
      const v = gpsToWorld(lat, lon, BASE_ELEVATION);
      return { x: v.x, z: v.z };
    });
    if (pts2d.length < 3) continue;

    let cx = 0, cz = 0;
    for (const p of pts2d) { cx += p.x; cz += p.z; }
    cx /= pts2d.length;
    cz /= pts2d.length;

    const near = findNearestRoadSample(cx, cz);
    if (near.roadDist < roadHalfWidth + 4.4 || near.offroadDist < offroadHalfWidth + 3.5) continue;

    const baseHeight = near.road.pos.y - 0.5;
    const heightM = Math.max(4.8, b.levels * 3.1);

    const shape = new THREE.Shape();
    shape.moveTo(pts2d[0].x, -pts2d[0].z);
    for (let k = 1; k < pts2d.length; k++) shape.lineTo(pts2d[k].x, -pts2d[k].z);
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: heightM, bevelEnabled: false });
    extrudeGeo.rotateX(-Math.PI * 0.5);

    let matIdx = bIdx % 2;
    const fullName = (b.nameEn + ' ' + b.nameZh).toLowerCase();
    if (fullName.includes('petrochina') || fullName.includes('中國石油')) matIdx = -1;
    else if (fullName.includes('carmel') || fullName.includes('onmantin') || b.levels >= 26) matIdx = 2;
    else if (fullName.includes('government') || fullName.includes('civil') || fullName.includes('plaza')) matIdx = 3;
    else if (fullName.includes('man ') && fullName.includes('閣')) matIdx = 1;
    else matIdx = 0;

    const wallMat = matIdx === -1 ? petroRedMat : facadeMaterials[matIdx];
    const bMesh = new THREE.Mesh(extrudeGeo, [roofMat, wallMat]);
    bMesh.position.y = baseHeight;
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    worldGroup.add(bMesh);
    proceduralScenery.push(bMesh);
    buildingMinimapPolys.push(pts2d);
  }

  // === OVERHANGING HONG KONG NEON / LED SIGNS, STREETLAMPS & MULTI-LAYER TROPICAL PALM/BANYAN TREES ===
  const neonSpecs = [
    { t: 0.04, zh: '朗賢峯茶餐廳', sub: 'HO MAN TIN DINER 24H', color: '#ff2a85', side: -1 },
    { t: 0.17, zh: '忠孝街車房', sub: 'CUSTOM 4X4 OFF-ROAD', color: '#00f0ff', side: 1 },
    { t: 0.23, zh: '中國石油加油站', sub: 'PETROCHINA · DIESEL / EV', color: '#fbbf24', side: -1 },
    { t: 0.34, zh: '俊民海鮮酒家', sub: 'SEAFOOD & DIM SUM', color: '#fb7185', side: -1 },
    { t: 0.46, zh: '愛民廣場大藥房', sub: 'OI MAN PLAZA DISPENSARY', color: '#34d399', side: 1 },
    { t: 0.54, zh: '紅磡通宵小巴', sub: 'EXPRESS MINIBUS TERMINUS', color: '#38bdf8', side: -1 },
    { t: 0.71, zh: '何文田士多', sub: 'KOWLOON HILLSIDE STORE', color: '#f97316', side: 1 }
  ];
  for (const ns of neonSpecs) {
    const s = roadSamples[Math.floor(ns.t * SAMPLES)];
    const neon = createNeonSignMesh(ns.zh, ns.sub, ns.color);
    neon.position.copy(s.pos).addScaledVector(s.right, ns.side * (roadHalfWidth + kerbWidth + 2.4));
    neon.position.y += 5.4;
    neon.lookAt(neon.position.clone().sub(s.tan));
    if (ns.side > 0) neon.scale.x = -1;
    worldGroup.add(neon);
  }

  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.26 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffaa33, emissiveIntensity: 5.0 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.9 });
  const foliageDark = new THREE.MeshStandardMaterial({ color: 0x1e4624, roughness: 0.82 });
  const foliageBright = new THREE.MeshStandardMaterial({ color: 0x2e6935, roughness: 0.78 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.75, roughness: 0.28 });

  const streetLights = [];
  for (let i = 0; i < SAMPLES; i += 14) {
    const s = roadSamples[i];
    const side = (i / 14) % 2 === 0 ? -1 : 1;
    const basePos = s.pos.clone().addScaledVector(s.right, side * (roadHalfWidth + kerbWidth + 0.45));

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 7.8, 10), lampPoleMat);
    pole.position.copy(basePos).add(new THREE.Vector3(0, 3.9, 0));
    worldGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 2.2), lampPoleMat);
    arm.position.copy(basePos).add(new THREE.Vector3(0, 7.7, 0)).addScaledVector(s.right, -side * 1.0);
    arm.lookAt(arm.position.clone().addScaledVector(s.right, -side));
    worldGroup.add(arm);

    const fixture = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.10, 0.65, 2, 0.02), lampBulbMat);
    fixture.position.copy(basePos).add(new THREE.Vector3(0, 7.64, 0)).addScaledVector(s.right, -side * 1.9);
    worldGroup.add(fixture);

    if (i % 42 === 0) {
      const pl = new THREE.PointLight(0xffb357, 28, 38, 1.35);
      pl.position.copy(fixture.position).add(new THREE.Vector3(0, -0.35, 0));
      worldGroup.add(pl);
      streetLights.push(pl);
    }

    // Lush Multi-Canopy Subtropical Hong Kong Banyan & Palm Trees
    if (i % 20 === 0) {
      const treePos = s.pos.clone().addScaledVector(s.right, -side * (roadHalfWidth + kerbWidth + sidewalkWidth + 1.3));
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 4.2, 8), trunkMat);
      trunk.position.copy(treePos).add(new THREE.Vector3(0, 2.1, 0));
      trunk.rotation.z = side * 0.06;
      worldGroup.add(trunk);

      for (let cIdx = 0; cIdx < 3; cIdx++) {
        const crown = new THREE.Mesh(
          new THREE.IcosahedronGeometry(2.2 - cIdx * 0.3, 1),
          cIdx % 2 === 0 ? foliageDark : foliageBright
        );
        crown.scale.set(1.35, 0.75, 1.35);
        crown.position.copy(treePos).add(new THREE.Vector3((cIdx - 1) * 1.05, 4.2 + (cIdx % 2) * 0.7, (cIdx - 1) * 0.7));
        crown.castShadow = true;
        worldGroup.add(crown);
      }
    }

    // Authentic HK Galvanized Pedestrian Railings (Top bar + bottom bar + posts)
    const railPos = s.pos.clone().addScaledVector(s.right, -side * (roadHalfWidth + kerbWidth + 0.18));
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 5.2), railMat);
    topBar.position.copy(railPos).add(new THREE.Vector3(0, 0.98, 0));
    topBar.lookAt(topBar.position.clone().add(s.tan));
    worldGroup.add(topBar);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 5.1), railMat);
    midBar.position.copy(railPos).add(new THREE.Vector3(0, 0.56, 0));
    midBar.lookAt(midBar.position.clone().add(s.tan));
    worldGroup.add(midBar);
  }

  const landmarks = [
    { t: 0.01, zh: '忠孝街 · 何文田站', en: 'CHUNG HAU ST · MTR HO MAN TIN', big: true, side: -1, name: 'MTR Ho Man Tin Station & ONMANTIN' },
    { t: 0.12, zh: '何文田政府合署', en: 'HO MAN TIN GOVT OFFICES', big: true, side: 1, name: 'Ho Man Tin Government Offices' },
    { t: 0.22, zh: '孝民街 · 中國石油', en: 'HAU MAN ST · PETROCHINA', big: false, side: -1, name: 'Hau Man St & PetroChina Station' },
    { t: 0.33, zh: '俊民苑 CHUN MAN COURT', en: '66 CHUNG HAU STREET', big: true, side: -1, name: 'Chun Man Court (66 Chung Hau St)' },
    { t: 0.37, zh: '越野山徑入口 4WD', en: 'HO MAN TIN OFF-ROAD TRAIL ->', big: true, side: -1, name: 'No.12 Hill Off-Road 4x4 Trailhead' },
    { t: 0.45, zh: '愛民邨 · 愛民廣場', en: 'OI MAN ESTATE & PLAZA', big: true, side: 1, name: 'Oi Man Estate & Oi Man Plaza' },
    { t: 0.58, zh: '忠孝街山頂彎位', en: 'CHUNG HAU ST NORTH CREST', big: false, side: 1, name: 'Chung Hau Street Hilltop Crest' },
    { t: 0.69, zh: '迦密村街', en: 'CARMEL VILLAGE STREET', big: false, side: -1, name: 'Carmel Village Street Junction' },
    { t: 0.85, zh: '佛光街大直路', en: 'FAT KWONG STREET SPRINT', big: true, side: -1, name: 'Fat Kwong Street Descent' }
  ];

  for (const lm of landmarks) {
    const s = roadSamples[Math.floor(lm.t * SAMPLES) % SAMPLES];
    const sign = createHKStreetSignMesh(lm.zh, lm.en, lm.big);
    sign.position.copy(s.pos).addScaledVector(s.right, lm.side * (roadHalfWidth + kerbWidth + 1.2));
    sign.lookAt(sign.position.clone().sub(s.tan));
    worldGroup.add(sign);
  }

  // MTR Covered Glass Pedestrian Footbridge
  const bridgeSample = roadSamples[Math.floor(0.06 * SAMPLES)];
  const footbridge = new THREE.Group();
  const bridgeMat = new THREE.MeshPhysicalMaterial({ color: 0x224c69, metalness: 0.4, roughness: 0.2, clearcoat: 0.8 });
  const deck = new THREE.Mesh(new RoundedBoxGeometry(22.5, 2.5, 4.0, 3, 0.15), bridgeMat);
  deck.position.set(0, 6.7, 0);
  deck.castShadow = true;
  footbridge.add(deck);
  for (const sx of [-9.5, 9.5]) {
    const pier = new THREE.Mesh(new RoundedBoxGeometry(1.5, 6.8, 2.3, 2, 0.1), retainingWallMat);
    pier.position.set(sx, 3.4, 0);
    footbridge.add(pier);
  }
  footbridge.position.copy(bridgeSample.pos);
  footbridge.lookAt(bridgeSample.pos.clone().add(bridgeSample.tan));
  worldGroup.add(footbridge);

  // === RACE CHECKPOINT ARCHES ===
  const checkpointConfigs = [
    { t: 0.0, label: 'START — MTR Ho Man Tin (忠孝街起點)' },
    { t: 0.14, label: 'CP 1 — Ho Man Tin Govt Offices Hairpin' },
    { t: 0.27, label: 'CP 2 — Hau Man St & PetroChina Climb' },
    { t: 0.44, label: 'CP 3 — Oi Man Estate & Plaza (愛民邨)' },
    { t: 0.60, label: 'CP 4 — Chung Hau North Hilltop Crest' },
    { t: 0.72, label: 'CP 5 — Carmel Village St School Zone' },
    { t: 0.825, label: 'FINISH — Whole Chung Hau St. End (忠孝街終點)', isChungHauFinish: true },
    { t: 0.91, label: 'CP 7 — Fat Kwong St Circuit Return' }
  ];

  const checkpoints = checkpointConfigs.map((cfg, idx) => {
    const s = roadSamples[Math.floor(cfg.t * SAMPLES) % SAMPLES];
    const gateGroup = new THREE.Group();
    const isFinish = Boolean(cfg.isChungHauFinish);
    const archColor = isFinish ? 0xf59e0b : (idx === 0 ? 0x10b981 : 0x38bdf8);
    const archMat = new THREE.MeshStandardMaterial({
      color: archColor,
      emissive: archColor,
      emissiveIntensity: 3.0,
      transparent: true,
      opacity: 0.78
    });

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 6.2, 14), archMat);
      pillar.position.set(side * (roadHalfWidth + 0.3), 3.1, 0);
      gateGroup.add(pillar);
    }
    const banner = new THREE.Mesh(new RoundedBoxGeometry((roadHalfWidth + 0.5) * 2, 0.78, 0.35, 2, 0.08), archMat);
    banner.position.set(0, 6.1, 0);
    gateGroup.add(banner);

    gateGroup.position.copy(s.pos);
    gateGroup.lookAt(s.pos.clone().add(s.tan));
    worldGroup.add(gateGroup);

    return { idx, t: cfg.t, label: cfg.label, isChungHauFinish: isFinish, pos: s.pos.clone(), gateGroup, archMat };
  });

  // === ARTICULATED HUMANOID RIG BUILDER (Pedestrians & Black-Suit Street Gangsters!) ===
  const skinTones = [0xf2c694, 0xe0ac69, 0xc68642, 0xd9a17c, 0x8d5524];

  function buildArticulatedHuman({ shirtColor, pantsColor, skinHex, isGangster = false }) {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.55 });
    const shirtMat = new THREE.MeshPhysicalMaterial({
      color: shirtColor,
      roughness: isGangster ? 0.26 : 0.6,
      clearcoat: isGangster ? 0.55 : 0.0 // sleek black leather jacket / black suit sheen!
    });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.65 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.4 });

    // Sculpted Head + Hair
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.60;
    g.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 14), skinMat);
    head.scale.set(0.95, 1.08, 0.98);
    headGroup.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.142, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.7 })
    );
    hair.position.y = 0.02;
    headGroup.add(hair);

    if (isGangster) {
      // Dark Wraparound Syndicate Sunglasses + Crimson Tie/Collar + Gold Chain + Floating GTA Health Bar!
      const shades = new THREE.Mesh(
        new RoundedBoxGeometry(0.22, 0.055, 0.08, 2, 0.015),
        new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.05, clearcoat: 1.0 })
      );
      shades.position.set(0, 0.01, 0.115);
      headGroup.add(shades);

      // Gold neck chain & crimson syndicate tie on black suit chest
      const chain = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.014, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 })
      );
      chain.position.set(0, 1.43, 0.06);
      chain.rotation.x = 1.15;
      g.add(chain);

      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.34, 0.02),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.4 })
      );
      tie.position.set(0, 1.22, 0.13);
      g.add(tie);
    }

    // Chamfered Torso & Pelvis
    const torso = new THREE.Mesh(new RoundedBoxGeometry(isGangster ? 0.44 : 0.38, 0.56, 0.24, 3, 0.06), shirtMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    g.add(torso);

    // Pivoted Left & Right Arms (pivoted at shoulder y=1.42 so boxing guard & punches look natural!)
    const buildArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * (isGangster ? 0.27 : 0.23), 1.41, 0);
      const upper = new THREE.Mesh(new RoundedBoxGeometry(0.115, 0.48, 0.115, 3, 0.04), shirtMat);
      upper.position.y = -0.20;
      upper.castShadow = true;
      pivot.add(upper);
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), skinMat);
      fist.position.y = -0.46;
      pivot.add(fist);
      g.add(pivot);
      return pivot;
    };
    const leftArm = buildArm(1);
    const rightArm = buildArm(-1);

    // Pivoted Left & Right Legs (pivoted at hip y=0.88)
    const buildLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.105, 0.88, 0);
      const legMesh = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.78, 0.15, 3, 0.045), pantsMat);
      legMesh.position.y = -0.39;
      legMesh.castShadow = true;
      pivot.add(legMesh);
      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.09, 0.24, 2, 0.03), shoeMat);
      shoe.position.set(0, -0.82, 0.04);
      pivot.add(shoe);
      g.add(pivot);
      return pivot;
    };
    const leftLeg = buildLeg(1);
    const rightLeg = buildLeg(-1);

    // Gangster GTA Target Overhead Triangle + Health Bar + KO Stars
    let hpFill = null;
    let targetCone = null;
    let koStarsGroup = null;
    if (isGangster) {
      targetCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.13, 0.24, 4),
        new THREE.MeshBasicMaterial({ color: 0xff2a3a })
      );
      targetCone.rotation.x = Math.PI;
      targetCone.position.y = 2.15;
      g.add(targetCone);

      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.07),
        new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide })
      );
      hpBg.position.y = 1.94;
      g.add(hpBg);

      hpFill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.52, 0.048),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
      );
      hpFill.position.set(0, 1.94, 0.005);
      g.add(hpFill);

      koStarsGroup = new THREE.Group();
      koStarsGroup.position.y = 1.85;
      koStarsGroup.visible = false;
      const starMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      for (let st = 0; st < 3; st++) {
        const ang = (st / 3) * Math.PI * 2;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), starMat);
        star.position.set(Math.cos(ang) * 0.24, 0, Math.sin(ang) * 0.24);
        koStarsGroup.add(star);
      }
      g.add(koStarsGroup);
    }

    return { group: g, headGroup, torso, leftLeg, rightLeg, leftArm, rightArm, hpFill, targetCone, koStarsGroup };
  }

  function buildCyclistMesh(jerseyColor = 0xa3e635, skinHex = 0xe0ac69) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.22 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyColor, emissive: jerseyColor, emissiveIntensity: 0.2, roughness: 0.4 });
    const helmetMat = new THREE.MeshPhysicalMaterial({ color: 0xfef08a, roughness: 0.15, clearcoat: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.55 });

    const rearWheel = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.032, 10, 24), tireMat);
    rearWheel.rotation.y = Math.PI * 0.5;
    rearWheel.position.set(0, 0.35, -0.54);
    g.add(rearWheel);

    const frontWheel = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.032, 10, 24), tireMat);
    frontWheel.rotation.y = Math.PI * 0.5;
    frontWheel.position.set(0, 0.35, 0.54);
    g.add(frontWheel);

    const topTube = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.95), frameMat);
    topTube.position.set(0, 0.76, 0);
    g.add(topTube);

    const downTube = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.05), frameMat);
    downTube.position.set(0, 0.55, 0.42);
    downTube.rotation.x = -0.22;
    g.add(downTube);

    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), frameMat);
    handlebar.position.set(0, 0.94, 0.45);
    g.add(handlebar);

    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.52, 0.22, 3, 0.05), jerseyMat);
    torso.position.set(0, 1.14, -0.06);
    torso.rotation.x = 0.52;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), skinMat);
    head.position.set(0, 1.44, 0.14);
    g.add(head);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), helmetMat);
    helmet.scale.set(1, 0.7, 1.22);
    helmet.position.set(0, 1.50, 0.14);
    g.add(helmet);

    const leftLeg = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.58, 0.12, 2, 0.03), frameMat);
    leftLeg.position.set(0.11, 0.66, -0.14);
    g.add(leftLeg);

    const rightLeg = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.58, 0.12, 2, 0.03), frameMat);
    rightLeg.position.set(-0.11, 0.66, -0.14);
    g.add(rightLeg);

    const tailLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.075, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff1122, emissiveIntensity: 5.5 })
    );
    tailLed.position.set(0, 0.80, -0.52);
    g.add(tailLed);

    return { group: g, frontWheel, rearWheel, leftLeg, rightLeg };
  }

  // === ZEBRA CROSSINGS, PEDESTRIANS, CYCLISTS, SPEED CAMERAS & BLACK-SUIT STREET GANGSTERS! ===
  const zebraCrossings = [];
  const pedestrians = [];
  const cyclists = [];
  const speedCameras = [];
  const gangsters = [];

  const zebraSpecs = [
    { t: 0.085, name: 'ONMANTIN / MTR Ho Man Tin Zebra Crossing' },
    { t: 0.245, name: 'Hau Man St Junction Zebra Crossing (孝民街斑馬線)' },
    { t: 0.455, name: 'Oi Man Plaza Zebra Crossing (愛民廣場斑馬線)' },
    { t: 0.705, name: 'Carmel Village St School Zebra Crossing (迦密村街斑馬線)' }
  ];

  const stripeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const beaconPoleMat = new THREE.MeshStandardMaterial({ map: createKerbTexture(), roughness: 0.4 });

  zebraSpecs.forEach((zs, zIdx) => {
    const s = roadSamples[Math.floor(zs.t * SAMPLES) % SAMPLES];
    const zGroup = new THREE.Group();

    const stripeCount = 9;
    const span = roadHalfWidth * 1.82;
    for (let i = 0; i < stripeCount; i++) {
      const lx = -span * 0.5 + (i / (stripeCount - 1)) * span;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 3.6), stripeWhiteMat);
      stripe.position.set(lx, 0.025, 0);
      stripe.receiveShadow = true;
      zGroup.add(stripe);
    }

    for (const dirZ of [-1, 1]) {
      for (let seg = 0; seg < 6; seg++) {
        const zig = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 2.1), stripeWhiteMat);
        zig.position.set(0, 0.024, dirZ * (3.4 + seg * 1.85));
        zig.rotation.y = (seg % 2 === 0 ? 1 : -1) * 0.24;
        zGroup.add(zig);
      }
    }

    const beaconGlobes = [];
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.85, 10), beaconPoleMat);
      pole.position.set(side * (roadHalfWidth + 0.35), 1.42, -1.9);
      zGroup.add(pole);

      const globeMat = new THREE.MeshStandardMaterial({
        color: 0xffb703,
        emissive: 0xff9e00,
        emissiveIntensity: 4.2,
        roughness: 0.15
      });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), globeMat);
      globe.position.set(side * (roadHalfWidth + 0.35), 2.95, -1.9);
      zGroup.add(globe);
      beaconGlobes.push(globeMat);
    }

    zGroup.position.copy(s.pos);
    zGroup.lookAt(s.pos.clone().add(s.tan));
    worldGroup.add(zGroup);

    const crossingPeds = [];
    const shirtPalette = [0x38bdf8, 0xf43f5e, 0xfbbf24, 0xa78bfa, 0x34d399, 0xfb923c];
    for (let p = 0; p < 2; p++) {
      const pedModel = buildArticulatedHuman({
        shirtColor: shirtPalette[(zIdx * 2 + p) % shirtPalette.length],
        pantsColor: 0x1e293b,
        skinHex: skinTones[(zIdx + p) % skinTones.length]
      });
      worldGroup.add(pedModel.group);
      const pedObj = {
        kind: 'zebra_ped',
        zebraIdx: zIdx,
        model: pedModel,
        baseSample: s,
        phase: zIdx * 1.9 + p * 3.1,
        speed: 1.38 + p * 0.22,
        lateralOffset: 0,
        pos: new THREE.Vector3(),
        hitCooldown: 0,
        knockOffset: 0
      };
      crossingPeds.push(pedObj);
      pedestrians.push(pedObj);
    }

    zebraCrossings.push({
      idx: zIdx,
      t: zs.t,
      name: zs.name,
      pos: s.pos.clone(),
      tan: s.tan.clone(),
      right: s.right.clone(),
      beaconGlobes,
      crossingPeds,
      pedestrianOnCrossing: false,
      playerStoppedBefore: false,
      yieldRewarded: false,
      violationCooldown: 0
    });
  });

  // Footpath Pedestrians
  const sidewalkShirts = [0x60a5fa, 0xf87171, 0xfacc15, 0x4ade80, 0xe879f9, 0xf1f5f9, 0xfb923c];
  for (let i = 0; i < 14; i++) {
    const pedModel = buildArticulatedHuman({
      shirtColor: sidewalkShirts[i % sidewalkShirts.length],
      pantsColor: 0x1e293b,
      skinHex: skinTones[i % skinTones.length]
    });
    worldGroup.add(pedModel.group);
    pedestrians.push({
      kind: 'footpath_ped',
      model: pedModel,
      t: (0.04 + i * 0.056) % 0.82,
      dir: i % 3 === 0 ? -1 : 1,
      side: i % 2 === 0 ? -1 : 1,
      walkSpeed: 1.25 + (i % 4) * 0.18,
      phase: i * 1.3,
      pos: new THREE.Vector3(),
      hitCooldown: 0,
      knockOffset: 0
    });
  }

  // Cyclists
  const jerseyColors = [0xa3e635, 0x22d3ee, 0xfbbf24, 0xfb7185, 0x4ade80, 0xf97316];
  for (let i = 0; i < 6; i++) {
    const cycModel = buildCyclistMesh(jerseyColors[i % jerseyColors.length], skinTones[i % skinTones.length]);
    worldGroup.add(cycModel.group);
    const goingForward = i < 4;
    cyclists.push({
      idx: i,
      model: cycModel,
      t: (0.06 + i * 0.13) % 0.80,
      dir: goingForward ? 1 : -1,
      laneOffset: goingForward ? -4.55 : 4.55,
      speed: 5.4 + (i % 3) * 0.85,
      phase: i * 1.7,
      pos: new THREE.Vector3(),
      hitCooldown: 0,
      passRewardCooldown: 0,
      dodgeOffset: 0
    });
  }

  // === 5 CREWS OF BLACK-SUIT STREET SYNDICATE GANGSTERS (Press Q to get out of car -> FPS Mode -> Press P to Punch!) ===
  const gangsterTurfs = [
    { t: 0.035, side: -1, count: 3, turfName: 'MTR Ho Man Tin Syndicate Turf' },
    { t: 0.195, side: -1, count: 3, turfName: 'PetroChina Corner Crew' },
    { t: 0.345, side: 1, count: 2, turfName: 'Chun Man Slope Troublemakers' },
    { t: 0.468, side: 1, count: 3, turfName: 'Oi Man Plaza Triad Turf' },
    { t: 0.675, side: -1, count: 3, turfName: 'Carmel Hilltop Syndicate' }
  ];

  const turfRings = [];
  gangsterTurfs.forEach((turf, tIdx) => {
    const s = roadSamples[Math.floor(turf.t * SAMPLES) % SAMPLES];
    const centerPos = s.pos.clone().addScaledVector(s.right, turf.side * (roadHalfWidth + kerbWidth + 1.05));
    centerPos.y = s.pos.y + 0.19;

    // Glowing Red GTA Gangster Brawl Turf Ring on pavement!
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.45, 32), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.copy(centerPos);
    worldGroup.add(ring);
    turfRings.push(ring);

    for (let k = 0; k < turf.count; k++) {
      // Black-suit / black-leather-jacket syndicate gangsters with varied arcade skin tones
      const gModel = buildArticulatedHuman({
        shirtColor: 0x090a0d,
        pantsColor: 0x050608,
        skinHex: skinTones[(tIdx * 3 + k) % skinTones.length],
        isGangster: true
      });
      worldGroup.add(gModel.group);

      const spawnPos = centerPos.clone()
        .addScaledVector(s.tan, (k - 1) * 1.65)
        .addScaledVector(s.right, (k % 2 === 0 ? -0.35 : 0.35));

      gangsters.push({
        id: gangsters.length,
        turfName: turf.turfName,
        model: gModel,
        homePos: spawnPos.clone(),
        pos: spawnPos.clone(),
        vel: new THREE.Vector3(),
        hp: 100,
        maxHp: 100,
        state: 'active', // 'active' | 'ko'
        staggerTimer: 0,
        attackCooldown: 0.8 + k * 0.4,
        koTimer: 0,
        koFallAngle: 0,
        phase: tIdx * 2.1 + k * 1.4
      });
    }
  });

  // Orange HK Speed Cameras
  const camSpecs = [
    { t: 0.42, limitKmh: 75, name: 'Oi Man Estate Speed Camera (愛民邨快相)' },
    { t: 0.67, limitKmh: 75, name: 'Carmel Descent Speed Camera (忠孝街落斜快相)' }
  ];
  const hkOrangeMat = new THREE.MeshPhysicalMaterial({ color: 0xf97316, roughness: 0.25, clearcoat: 0.7 });
  const camPostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.28 });

  for (const cs of camSpecs) {
    const s = roadSamples[Math.floor(cs.t * SAMPLES) % SAMPLES];
    const cg = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 2.6, 12), camPostMat);
    post.position.y = 1.3;
    cg.add(post);
    const housing = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.92, 0.58, 3, 0.05), hkOrangeMat);
    housing.position.y = 2.85;
    housing.castShadow = true;
    cg.add(housing);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 })
    );
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0, 2.95, 0.30);
    cg.add(lens);

    cg.position.copy(s.pos).addScaledVector(s.right, -(roadHalfWidth + kerbWidth + 0.65));
    cg.lookAt(s.pos.clone().sub(s.tan));
    worldGroup.add(cg);
    speedCameras.push({ ...cs, pos: s.pos.clone(), cooldown: 0 });
  }

  // === NEXT-GEN 4-WHEELED CHAMFERED HONG KONG AI TRAFFIC & RIVAL SUVS ===
  const trafficVehicles = [];
  const aiWheelMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.78 });
  const aiRimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
  const aiGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x0c131d, roughness: 0.05, metalness: 0.15, clearcoat: 1.0, envMap });
  const aiHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 4.5 });
  const aiTailMat = new THREE.MeshStandardMaterial({ color: 0x990000, emissive: 0xff1122, emissiveIntensity: 3.2 });

  function addVehicleWheels(group, halfTrack, wheelRadius, wheelWidth, zOffsets) {
    const wheels = [];
    for (const zPos of zOffsets) {
      for (const side of [-1, 1]) {
        const wg = new THREE.Group();
        wg.position.set(side * halfTrack, wheelRadius, zPos);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 20), aiWheelMat);
        tire.rotation.z = Math.PI * 0.5;
        tire.castShadow = true;
        wg.add(tire);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, wheelWidth * 1.03, 16), aiRimMat);
        rim.rotation.z = Math.PI * 0.5;
        wg.add(rim);
        group.add(wg);
        wheels.push(wg);
      }
    }
    return wheels;
  }

  function buildHKVehicle(type) {
    const g = new THREE.Group();
    let wheels = [];

    if (type === 'hk_taxi') {
      // Iconic Hong Kong Toyota Comfort Crown Red & Silver Urban Taxi!
      const redMat = new THREE.MeshPhysicalMaterial({ color: 0xd01028, metalness: 0.55, roughness: 0.12, clearcoat: 1.0, envMap });
      const silverMat = new THREE.MeshPhysicalMaterial({ color: 0xdbe2ea, metalness: 0.75, roughness: 0.16, clearcoat: 0.9, envMap });
      const bumperMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.45 });

      const body = new THREE.Mesh(new RoundedBoxGeometry(1.78, 0.58, 4.58, 4, 0.09), redMat);
      body.position.y = 0.56;
      body.castShadow = true;
      g.add(body);

      const cabinGlass = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.50, 2.30, 4, 0.08), aiGlassMat);
      cabinGlass.position.set(0, 1.06, -0.14);
      g.add(cabinGlass);

      const roofCap = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.08, 1.92, 3, 0.03), silverMat);
      roofCap.position.set(0, 1.31, -0.14);
      g.add(roofCap);

      for (const bz of [2.26, -2.26]) {
        const bmp = new THREE.Mesh(new RoundedBoxGeometry(1.80, 0.22, 0.18, 3, 0.04), bumperMat);
        bmp.position.set(0, 0.36, bz);
        g.add(bmp);
      }

      const taxiSign = new THREE.Mesh(
        new RoundedBoxGeometry(0.46, 0.16, 0.20, 2, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe066, emissiveIntensity: 3.8 })
      );
      taxiSign.position.set(0, 1.42, 0.12);
      g.add(taxiSign);

      for (const sx of [-0.62, 0.62]) {
        const hl = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.14, 0.05, 2, 0.015), aiHeadMat);
        hl.position.set(sx, 0.58, 2.29);
        g.add(hl);
        const tl = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.16, 0.05, 2, 0.015), aiTailMat);
        tl.position.set(sx, 0.60, -2.29);
        g.add(tl);
      }
      wheels = addVehicleWheels(g, 0.84, 0.33, 0.22, [1.38, -1.36]);
    } else if (type === 'hk_minibus') {
      // Iconic Toyota Coaster Cream & Green-Top 19-Seat HK Public Light Bus!
      const creamMat = new THREE.MeshPhysicalMaterial({ color: 0xf4e7b8, roughness: 0.2, clearcoat: 0.85, envMap });
      const greenMat = new THREE.MeshPhysicalMaterial({ color: 0x15803d, roughness: 0.18, clearcoat: 0.9, envMap });

      const lower = new THREE.Mesh(new RoundedBoxGeometry(2.06, 1.15, 6.25, 4, 0.10), creamMat);
      lower.position.y = 0.92;
      lower.castShadow = true;
      g.add(lower);

      const glassBand = new THREE.Mesh(new RoundedBoxGeometry(2.02, 0.62, 6.08, 3, 0.06), aiGlassMat);
      glassBand.position.y = 1.66;
      g.add(glassBand);

      const roof = new THREE.Mesh(new RoundedBoxGeometry(2.04, 0.32, 6.18, 4, 0.09), greenMat);
      roof.position.y = 2.08;
      g.add(roof);

      const destSign = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.22, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xffe599, emissive: 0xffaa00, emissiveIntensity: 2.8 })
      );
      destSign.position.set(0, 2.04, 3.10);
      g.add(destSign);

      for (const sx of [-0.75, 0.75]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.05), aiHeadMat);
        hl.position.set(sx, 0.68, 3.13);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.05), aiTailMat);
        tl.position.set(sx, 0.78, -3.13);
        g.add(tl);
      }
      wheels = addVehicleWheels(g, 0.96, 0.38, 0.25, [1.95, -1.85]);
    } else if (type === 'kmb_bus') {
      // Iconic KMB Enviro500 Champagne-Gold / Red Hong Kong 3-Axle Double-Decker Bus!
      const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xc9a35e, metalness: 0.6, roughness: 0.18, clearcoat: 0.95, envMap });
      const kmbRed = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.16, clearcoat: 0.9, envMap });

      const busBody = new THREE.Mesh(new RoundedBoxGeometry(2.52, 3.92, 11.6, 4, 0.12), goldMat);
      busBody.position.y = 2.34;
      busBody.castShadow = true;
      g.add(busBody);

      // Lower & Upper Deck Panoramic Tinted Windows
      const lowerWin = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.96, 10.8, 2, 0.04), aiGlassMat);
      lowerWin.position.set(0, 1.78, 0.1);
      g.add(lowerWin);

      const upperWin = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.96, 11.2, 2, 0.04), aiGlassMat);
      upperWin.position.set(0, 3.45, 0.05);
      g.add(upperWin);

      const roofCap = new THREE.Mesh(new RoundedBoxGeometry(2.54, 0.28, 11.58, 3, 0.08), kmbRed);
      roofCap.position.y = 4.26;
      g.add(roofCap);

      // Glowing Orange LED Route Board ("8 OI MAN")
      const ledBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.32, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xff8800, emissiveIntensity: 3.8 })
      );
      ledBoard.position.set(0, 2.66, 5.81);
      g.add(ledBoard);

      for (const sx of [-0.95, 0.95]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.05), aiHeadMat);
        hl.position.set(sx, 0.76, 5.81);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.05), aiTailMat);
        tl.position.set(sx, 1.05, -5.81);
        g.add(tl);
      }
      wheels = addVehicleWheels(g, 1.18, 0.48, 0.30, [3.55, -2.15, -3.55]);
    } else {
      // Rival Modified Widebody Street Off-Roader
      const rivalMat = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, metalness: 0.78, roughness: 0.10, clearcoat: 1.0, envMap });
      const body = new THREE.Mesh(new RoundedBoxGeometry(1.94, 0.70, 4.68, 4, 0.09), rivalMat);
      body.position.y = 0.70;
      body.castShadow = true;
      g.add(body);
      const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.54, 2.75, 4, 0.07), aiGlassMat);
      cabin.position.set(0, 1.26, -0.32);
      g.add(cabin);
      for (const sx of [-0.70, 0.70]) {
        const hl = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.02, 10, 20), aiHeadMat);
        hl.position.set(sx, 0.76, 2.35);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.05), aiTailMat);
        tl.position.set(sx * 1.15, 0.80, -2.35);
        g.add(tl);
      }
      wheels = addVehicleWheels(g, 0.92, 0.41, 0.30, [1.44, -1.42]);
    }
    return { group: g, wheels };
  }

  const aiSpecs = [
    { type: 'hk_taxi', t: 0.11, dir: 1, laneOffset: -2.9, speed: 11.5 },
    { type: 'hk_minibus', t: 0.32, dir: 1, laneOffset: -3.1, speed: 10.2 },
    { type: 'kmb_bus', t: 0.51, dir: 1, laneOffset: -3.2, speed: 8.6 },
    { type: 'hk_taxi', t: 0.68, dir: -1, laneOffset: 2.9, speed: 11.8 },
    { type: 'hk_minibus', t: 0.86, dir: -1, laneOffset: 3.1, speed: 11.0 },
    { type: 'rival', t: 0.015, dir: 1, laneOffset: 1.8, speed: 20.5, isRival: true, name: 'Rival Defender 110' },
    { type: 'rival', t: 0.025, dir: 1, laneOffset: -1.8, speed: 19.2, isRival: true, name: 'Rival Tank 300' }
  ];

  for (const spec of aiSpecs) {
    const built = buildHKVehicle(spec.type);
    worldGroup.add(built.group);
    trafficVehicles.push({ ...spec, mesh: built.group, wheels: built.wheels, spin: 0, pos: new THREE.Vector3() });
  }

  function updateTraffic(dt, raceActive) {
    const loopLengthApprox = 2380;
    for (const tv of trafficVehicles) {
      if (tv.isRival && !raceActive) {
        tv.mesh.visible = false;
        continue;
      }
      tv.mesh.visible = true;
      tv.t = (tv.t + (tv.dir * tv.speed * dt) / loopLengthApprox + 1.0) % 1.0;
      const pos = mainCurve.getPointAt(tv.t);
      const tan = mainCurve.getTangentAt(tv.t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();

      tv.pos.copy(pos).addScaledVector(right, tv.laneOffset);
      tv.mesh.position.copy(tv.pos);
      tv.mesh.lookAt(tv.pos.clone().addScaledVector(tan, tv.dir));

      tv.spin += tv.speed * dt * 2.6;
      for (const wg of tv.wheels) wg.rotation.x = tv.spin;
    }
  }

  // === UPDATE PEDESTRIANS, CYCLISTS, ZEBRA BEACONS & BLACK-SUIT STREET GANGSTERS ===
  function updateRoadHazards(dt, timeSec, playerFootPos = null, isPlayerOnFoot = false, onPlayerPunched = null) {
    const loopLen = 2380;

    // Pulse gangster turf rings
    turfRings.forEach((r, i) => {
      r.scale.setScalar(0.95 + 0.07 * Math.sin(timeSec * 3.8 + i));
    });

    // 1. Zebra Crossings
    for (const zc of zebraCrossings) {
      if (zc.violationCooldown > 0) zc.violationCooldown = Math.max(0, zc.violationCooldown - dt);
      const pulse = 1.4 + 3.6 * (0.5 + 0.5 * Math.sin(timeSec * 7.2 + zc.idx));
      zc.beaconGlobes.forEach(gm => { gm.emissiveIntensity = pulse; });

      let anyOnRoad = false;
      const maxSpan = roadHalfWidth + kerbWidth + 1.35;
      for (const ped of zc.crossingPeds) {
        if (ped.hitCooldown > 0) ped.hitCooldown = Math.max(0, ped.hitCooldown - dt);
        ped.knockOffset *= Math.exp(-3.5 * dt);

        const cycle = (timeSec * 0.20 + ped.phase) % 2.0;
        const norm = cycle < 1.0 ? cycle : 2.0 - cycle;
        const clamped = THREE.MathUtils.clamp((norm - 0.12) / 0.76, 0, 1);
        const prevLat = ped.lateralOffset;
        ped.lateralOffset = THREE.MathUtils.lerp(-maxSpan, maxSpan, clamped);
        const moving = Math.abs(ped.lateralOffset - prevLat) > 0.0005;

        if (Math.abs(ped.lateralOffset) <= roadHalfWidth + 0.45) anyOnRoad = true;

        const zShift = (ped === zc.crossingPeds[0] ? -0.75 : 0.75) + ped.knockOffset;
        ped.pos.copy(zc.pos).addScaledVector(zc.right, ped.lateralOffset).addScaledVector(zc.tan, zShift);
        ped.pos.y = zc.pos.y + (Math.abs(ped.lateralOffset) > roadHalfWidth ? 0.16 : 0.02);

        ped.model.group.position.copy(ped.pos);
        ped.model.group.lookAt(ped.pos.clone().addScaledVector(zc.right, cycle < 1.0 ? 1 : -1));

        const swing = moving ? Math.sin(timeSec * 7.5 + ped.phase) * 0.52 : 0;
        ped.model.leftLeg.rotation.x = swing;
        ped.model.rightLeg.rotation.x = -swing;
        ped.model.leftArm.rotation.x = -swing * 0.65;
        ped.model.rightArm.rotation.x = swing * 0.65;
      }
      zc.pedestrianOnCrossing = anyOnRoad;
    }

    // 2. Footpath Pedestrians
    for (const ped of pedestrians) {
      if (ped.kind !== 'footpath_ped') continue;
      if (ped.hitCooldown > 0) ped.hitCooldown = Math.max(0, ped.hitCooldown - dt);
      ped.knockOffset *= Math.exp(-3.5 * dt);

      ped.t = (ped.t + (ped.dir * ped.walkSpeed * dt) / loopLen + 1.0) % 1.0;
      const pos = mainCurve.getPointAt(ped.t);
      const tan = mainCurve.getTangentAt(ped.t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();

      ped.pos.copy(pos).addScaledVector(right, ped.side * (roadHalfWidth + kerbWidth + 1.15 + ped.knockOffset));
      ped.pos.y = pos.y + 0.17;
      ped.model.group.position.copy(ped.pos);
      ped.model.group.lookAt(ped.pos.clone().addScaledVector(tan, ped.dir));

      const swing = Math.sin(timeSec * 6.8 + ped.phase) * 0.45;
      ped.model.leftLeg.rotation.x = swing;
      ped.model.rightLeg.rotation.x = -swing;
      ped.model.leftArm.rotation.x = -swing * 0.6;
      ped.model.rightArm.rotation.x = swing * 0.6;
    }

    // 3. Cyclists
    for (const cyc of cyclists) {
      if (cyc.hitCooldown > 0) cyc.hitCooldown = Math.max(0, cyc.hitCooldown - dt);
      if (cyc.passRewardCooldown > 0) cyc.passRewardCooldown = Math.max(0, cyc.passRewardCooldown - dt);
      cyc.dodgeOffset *= Math.exp(-2.8 * dt);

      cyc.t = (cyc.t + (cyc.dir * cyc.speed * dt) / loopLen + 1.0) % 1.0;
      const pos = mainCurve.getPointAt(cyc.t);
      const tan = mainCurve.getTangentAt(cyc.t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();

      cyc.pos.copy(pos).addScaledVector(right, cyc.laneOffset + cyc.dodgeOffset);
      cyc.pos.y = pos.y + 0.02;
      cyc.model.group.position.copy(cyc.pos);
      cyc.model.group.lookAt(cyc.pos.clone().addScaledVector(tan, cyc.dir));

      const pedalAngle = timeSec * 10.5 + cyc.phase;
      cyc.model.frontWheel.rotation.z = pedalAngle;
      cyc.model.rearWheel.rotation.z = pedalAngle;
      cyc.model.leftLeg.rotation.x = Math.sin(pedalAngle) * 0.48;
      cyc.model.rightLeg.rotation.x = -Math.sin(pedalAngle) * 0.48;
    }

    // 4. BLACK-SUIT STREET GANGSTERS AI & COMBAT ANIMATION!
    for (const g of gangsters) {
      const m = g.model;

      // Floating GTA red marker bob
      if (m.targetCone) {
        m.targetCone.position.y = 2.15 + Math.sin(timeSec * 5.0 + g.phase) * 0.07;
        m.targetCone.rotation.y = timeSec * 3.0;
      }

      if (g.state === 'ko') {
        g.koTimer -= dt;
        g.koFallAngle = THREE.MathUtils.lerp(g.koFallAngle, -Math.PI * 0.48, Math.min(1, 9.5 * dt));
        g.pos.addScaledVector(g.vel, dt);
        g.vel.multiplyScalar(Math.exp(-5.0 * dt));
        const gnd = getGroundInfo(g.pos.x, g.pos.z).height;
        g.pos.y = gnd + 0.12;

        m.group.position.copy(g.pos);
        m.torso.rotation.x = g.koFallAngle;
        m.group.rotation.x = g.koFallAngle;
        if (m.koStarsGroup) {
          m.koStarsGroup.visible = true;
          m.koStarsGroup.rotation.y = timeSec * 5.5;
        }
        if (m.targetCone) m.targetCone.visible = false;
        if (m.hpFill) m.hpFill.visible = false;

        // Respawn gangster after 18s so street stays alive!
        if (g.koTimer <= 0) {
          g.state = 'active';
          g.hp = g.maxHp;
          g.koFallAngle = 0;
          g.pos.copy(g.homePos);
          m.group.rotation.x = 0;
          m.torso.rotation.x = 0;
          if (m.koStarsGroup) m.koStarsGroup.visible = false;
          if (m.targetCone) m.targetCone.visible = true;
          if (m.hpFill) {
            m.hpFill.visible = true;
            m.hpFill.scale.x = 1;
          }
        }
        continue;
      }

      // Active Gangster State
      g.pos.addScaledVector(g.vel, dt);
      g.vel.multiplyScalar(Math.exp(-7.0 * dt));

      if (g.staggerTimer > 0) {
        g.staggerTimer -= dt;
        m.torso.rotation.x = -0.38 * (g.staggerTimer / 0.32);
      } else {
        m.torso.rotation.x = 0;
      }

      if (isPlayerOnFoot && playerFootPos) {
        const dx = playerFootPos.x - g.pos.x;
        const dz = playerFootPos.z - g.pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 25.0) {
          // Face player & square up in GTA street boxing guard!
          m.group.position.copy(g.pos);
          m.group.lookAt(playerFootPos.x, g.pos.y, playerFootPos.z);

          // Advance toward player until melee reach (1.35m)
          if (dist > 1.38 && g.staggerTimer <= 0) {
            const stepSpeed = 2.45;
            g.pos.x += (dx / dist) * stepSpeed * dt;
            g.pos.z += (dz / dist) * stepSpeed * dt;
            const swing = Math.sin(timeSec * 9.5 + g.phase) * 0.48;
            m.leftLeg.rotation.x = swing;
            m.rightLeg.rotation.x = -swing;
          } else {
            m.leftLeg.rotation.x = 0.16;
            m.rightLeg.rotation.x = -0.16;
          }

          // Boxing guard & counter-punch swing when close!
          g.attackCooldown -= dt;
          if (dist <= 1.68 && g.attackCooldown <= 0 && g.staggerTimer <= 0) {
            g.attackCooldown = 1.25 + Math.random() * 0.55;
            if (onPlayerPunched) onPlayerPunched(g);
          }

          const punchAnim = g.attackCooldown > 1.0 ? Math.sin((g.attackCooldown - 1.0) * 12) * 0.85 : 0;
          m.leftArm.rotation.x = -1.15 + Math.sin(timeSec * 6 + g.phase) * 0.12;
          m.rightArm.rotation.x = -1.15 - punchAnim;
        } else {
          // Idle menacing street swagger on turf
          const gnd = getGroundInfo(g.pos.x, g.pos.z).height;
          g.pos.y = gnd;
          m.group.position.copy(g.pos);
          m.leftArm.rotation.x = -0.45 + Math.sin(timeSec * 3.2 + g.phase) * 0.25;
          m.rightArm.rotation.x = -0.35 - Math.sin(timeSec * 3.2 + g.phase) * 0.25;
          m.leftLeg.rotation.x = 0;
          m.rightLeg.rotation.x = 0;
        }
      } else {
        // Player is in vehicle: taunt toward the street!
        const gnd = getGroundInfo(g.pos.x, g.pos.z).height;
        g.pos.y = gnd;
        m.group.position.copy(g.pos);
        if (playerFootPos) {
          const dCar = Math.hypot(playerFootPos.x - g.pos.x, playerFootPos.z - g.pos.z);
          if (dCar < 36) m.group.lookAt(playerFootPos.x, g.pos.y, playerFootPos.z);
        }
        m.leftArm.rotation.x = -0.85 + Math.sin(timeSec * 5.0 + g.phase) * 0.35;
        m.rightArm.rotation.x = -0.45;
        m.leftLeg.rotation.x = 0;
        m.rightLeg.rotation.x = 0;
      }

      const gnd = getGroundInfo(g.pos.x, g.pos.z).height;
      g.pos.y = gnd;
      m.group.position.copy(g.pos);
    }

    // 5. Speed Camera Cooldowns
    for (const sc of speedCameras) {
      if (sc.cooldown > 0) sc.cooldown = Math.max(0, sc.cooldown - dt);
    }
  }

  // Apply Player First-Person Punch to Nearest Gangster in Front Cone!
  function tryPunchGangster(originPos, lookDir, isHeavyUppercut = false) {
    let bestGangster = null;
    let bestDist = 2.65; // generous punch reach in FPS mode

    for (const g of gangsters) {
      if (g.state !== 'active') continue;
      const dx = g.pos.x - originPos.x;
      const dz = g.pos.z - originPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > bestDist) continue;

      const dot = (dx * lookDir.x + dz * lookDir.z) / Math.max(0.001, dist);
      if (dot > 0.38) {
        bestDist = dist;
        bestGangster = g;
      }
    }

    if (!bestGangster) return { hit: false };

    const dmg = isHeavyUppercut ? 50 : 35;
    bestGangster.hp = Math.max(0, bestGangster.hp - dmg);
    bestGangster.staggerTimer = 0.32;
    bestGangster.attackCooldown = Math.max(bestGangster.attackCooldown, 0.75);

    const knockForce = isHeavyUppercut ? 6.8 : 3.6;
    bestGangster.vel.set(lookDir.x * knockForce, 0, lookDir.z * knockForce);

    if (bestGangster.model.hpFill) {
      const ratio = Math.max(0.01, bestGangster.hp / bestGangster.maxHp);
      bestGangster.model.hpFill.scale.x = ratio;
    }

    const knockedOut = bestGangster.hp <= 0;
    if (knockedOut) {
      bestGangster.state = 'ko';
      bestGangster.koTimer = 18.0;
      bestGangster.koFallAngle = -0.15;
    }

    return {
      hit: true,
      knockedOut,
      gangster: bestGangster,
      damage: dmg,
      impactPos: bestGangster.pos.clone().add(new THREE.Vector3(0, 1.38, 0))
    };
  }

  function findNearestActiveGangster(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const g of gangsters) {
      if (g.state !== 'active') continue;
      const d = Math.hypot(x - g.pos.x, z - g.pos.z);
      if (d < bestD) {
        bestD = d;
        best = g;
      }
    }
    return { gangster: best, dist: bestD };
  }

  function getGroundInfo(x, z) {
    const near = findNearestRoadSample(x, z);
    if (near.offroad && near.offroadDist < offroadHalfWidth + 1.8 && near.offroadDist < near.roadDist - 2.0) {
      return {
        height: near.offroad.pos.y + 0.05,
        surface: 'offroad',
        roadName: 'No.12 Hill Off-Road 4x4 Trail (十二號山越野山徑)',
        nearestSample: near.road,
        lateralDist: near.offroadDist
      };
    }

    const d = near.roadDist;
    const baseH = near.road.pos.y;
    if (d <= roadHalfWidth) {
      return { height: baseH + 0.02, surface: 'asphalt', roadName: near.road.streetName, nearestSample: near.road, lateralDist: d };
    } else if (d <= roadHalfWidth + kerbWidth + 0.22) {
      return { height: baseH + 0.15, surface: 'kerb', roadName: near.road.streetName, nearestSample: near.road, lateralDist: d };
    } else {
      return { height: baseH + 0.17, surface: 'footpath', roadName: near.road.streetName + ' (Footpath 行人路)', nearestSample: near.road, lateralDist: d };
    }
  }

  function resolveCollision(x, z, radius = 1.05) {
    const near = findNearestRoadSample(x, z);
    const onOffroadCorridor = near.offroad && near.offroadDist <= offroadHalfWidth + 1.6;
    if (onOffroadCorridor) return { hit: false, x, z };

    const maxAllowed = roadHalfWidth + kerbWidth + sidewalkWidth - radius * 0.45;
    if (near.roadDist > maxAllowed) {
      const dx = x - near.road.pos.x;
      const dz = z - near.road.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      return {
        hit: true,
        hitKind: 'guardrail',
        x: near.road.pos.x + (dx / len) * maxAllowed,
        z: near.road.pos.z + (dz / len) * maxAllowed,
        nx: -dx / len,
        nz: -dz / len
      };
    }

    for (const tv of trafficVehicles) {
      if (!tv.mesh.visible) continue;
      const dx = x - tv.pos.x;
      const dz = z - tv.pos.z;
      const minDist = tv.type === 'kmb_bus' ? 3.2 : 2.35;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 0.01) {
        const nx = dx / dist, nz = dz / dist;
        return { hit: true, hitKind: 'traffic', vehicleType: tv.type, x: tv.pos.x + nx * minDist, z: tv.pos.z + nz * minDist, nx, nz };
      }
    }

    return { hit: false, x, z };
  }

  function getNearestLandmarkName(t) {
    let best = landmarks[0];
    let bestDiff = 999;
    for (const lm of landmarks) {
      const diff = Math.min(Math.abs(t - lm.t), 1 - Math.abs(t - lm.t));
      if (diff < bestDiff) { bestDiff = diff; best = lm; }
    }
    return best.name;
  }

  return {
    worldGroup,
    mainCurve,
    roadSamples,
    offroadSamples,
    buildingMinimapPolys,
    checkpoints,
    trafficVehicles,
    zebraCrossings,
    pedestrians,
    cyclists,
    gangsters,
    speedCameras,
    streetLights,
    roadHalfWidth,
    getGroundInfo,
    resolveCollision,
    updateTraffic,
    updateRoadHazards,
    tryPunchGangster,
    findNearestActiveGangster,
    getNearestLandmarkName,
    updateEnvMap(newEnv) {
      roadMat.envMap = newEnv;
      roadMat.needsUpdate = true;
      facadeMaterials.forEach(fm => { fm.envMap = newEnv; fm.needsUpdate = true; });
    },
    setProceduralCityVisible(visible) {
      proceduralScenery.forEach(m => { m.visible = visible; });
    },
    resetRivals() {
      trafficVehicles.forEach((tv, idx) => {
        if (tv.isRival) tv.t = idx % 2 === 0 ? 0.012 : 0.020;
      });
      zebraCrossings.forEach((zc) => {
        zc.playerStoppedBefore = false;
        zc.yieldRewarded = false;
        zc.violationCooldown = 0;
      });
      gangsters.forEach((g) => {
        g.state = 'active';
        g.hp = g.maxHp;
        g.koFallAngle = 0;
        g.pos.copy(g.homePos);
        g.model.group.rotation.x = 0;
        g.model.torso.rotation.x = 0;
        if (g.model.koStarsGroup) g.model.koStarsGroup.visible = false;
        if (g.model.targetCone) g.model.targetCone.visible = true;
        if (g.model.hpFill) { g.model.hpFill.visible = true; g.model.hpFill.scale.x = 1; }
      });
    }
  };
}
