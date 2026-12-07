// world_chunghau.js — 1:1 GPS-Accurate 3D Chung Hau Street (忠孝街), Ho Man Tin, Hong Kong
import * as THREE from 'three';
import { ORIGIN_GPS, CHUNG_HAU_END_IDX, CIRCUIT_GPS, SIDE_STREETS_GPS, BUILDINGS_GPS } from './chunghau_data.js';

const M_PER_DEG_LAT = 110735.0;
const M_PER_DEG_LON = 102820.0; // cos(22.312 deg) * 111320
const BASE_ELEVATION = 35.0;

// Right-handed conversion: +Z = North, +Y = Up, +X = West (Left when facing North), -X = East (Right)
export function gpsToWorld(lat, lon, ele = BASE_ELEVATION) {
  const x = -(lon - ORIGIN_GPS.lon) * M_PER_DEG_LON;
  const z = (lat - ORIGIN_GPS.lat) * M_PER_DEG_LAT;
  const y = (ele - BASE_ELEVATION) * 0.92; // authentic 33m vertical climb
  return new THREE.Vector3(x, y, z);
}

export function worldToGps(x, z) {
  const lon = ORIGIN_GPS.lon - x / M_PER_DEG_LON;
  const lat = ORIGIN_GPS.lat + z / M_PER_DEG_LAT;
  return { lat, lon };
}

export function headingToCompassDeg(headingRad) {
  // heading=0 -> +Z (North = 0°); heading=-PI/2 -> -X (East = 90°)
  return ((-headingRad * 180) / Math.PI % 360 + 360) % 360;
}

function createHKAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  // Rich weathered HK asphalt base
  ctx.fillStyle = '#26292f';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle aggregate grain
  for (let i = 0; i < 4500; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 1024;
    const shade = 30 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Darker tire wear tracks in left & right HK lanes
  ctx.fillStyle = 'rgba(12, 14, 18, 0.25)';
  ctx.fillRect(95, 0, 115, 1024);
  ctx.fillRect(302, 0, 115, 1024);

  // Hong Kong Double Yellow Kerb No-Stopping Lines (Left & Right edges)
  ctx.fillStyle = '#e5b217';
  ctx.fillRect(14, 0, 6, 1024);
  ctx.fillRect(24, 0, 6, 1024);
  ctx.fillRect(482, 0, 6, 1024);
  ctx.fillRect(492, 0, 6, 1024);

  // Center HK White Lane Divider (Dashed + Warning Line)
  ctx.fillStyle = '#eef2f6';
  for (let y = 0; y < 1024; y += 128) {
    ctx.fillRect(252, y + 14, 8, 76);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKerbTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e6ebf0' : '#1b1d21';
    ctx.fillRect(0, i * 64, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHKBuildingFacadeTexture(style = 'public_housing') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  const palettes = {
    oi_man: { wall: '#d8cfc0', accent: '#b85d43', winOff: '#23303d', winLit: '#ffe39f' },
    chun_man: { wall: '#cfc3ae', accent: '#6d7f8a', winOff: '#1f2b36', winLit: '#ffd984' },
    glass_luxury: { wall: '#1c2a38', accent: '#8c6f46', winOff: '#152536', winLit: '#8ad4ff' },
    govt: { wall: '#c7cdd4', accent: '#3d5a73', winOff: '#22313f', winLit: '#e6f4ff' }
  };
  const pal = palettes[style] || palettes.oi_man;

  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, 256, 512);

  // Vertical HK architectural fin stripes
  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(122, 0, 12, 512);
  ctx.fillRect(242, 0, 14, 512);

  // Dense Hong Kong apartment windows + AC box units
  const rows = 16;
  const cols = 6;
  const cellW = 256 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    // Floor slab line
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, r * cellH, 256, 3);
    for (let col = 0; col < cols; col++) {
      const lit = Math.random() < 0.34;
      ctx.fillStyle = lit ? pal.winLit : pal.winOff;
      ctx.fillRect(col * cellW + 8, r * cellH + 7, cellW - 16, cellH - 13);
      // Small HK window-unit air conditioner box
      if (style !== 'glass_luxury' && (r + col) % 2 === 0) {
        ctx.fillStyle = '#8b9096';
        ctx.fillRect(col * cellW + 10, r * cellH + cellH - 8, 12, 6);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHKStreetSignMesh(zhText, enText, isLandmark = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');

  if (isLandmark) {
    ctx.fillStyle = '#0c2340';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px "Microsoft JhengHei", "PingFang HK", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(zhText, 256, 68);
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(enText, 256, 122);
  } else {
    // Classic Hong Kong White & Black-Border Street Nameplate
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#111827';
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
  const postMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.7, roughness: 0.35 });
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
    emissive: isLandmark ? 0x1d3557 : 0x222222,
    emissiveMap: tex,
    emissiveIntensity: isLandmark ? 0.55 : 0.15,
    roughness: 0.3
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.08), plateMat);
  plate.position.set(0, postH + signH * 0.3, 0);
  group.add(plate);

  return group;
}

export function buildChungHauWorld(scene) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // 1. Convert 106 real GPS circuit vertices into smoothed 3D Catmull-Rom closed curve
  const rawPts = CIRCUIT_GPS.map(p => gpsToWorld(p.lat, p.lon, p.ele));
  // Smooth sharp OSM micro-steps by removing near-duplicate points (< 3.5m apart)
  const filteredPts = [];
  for (let i = 0; i < rawPts.length; i++) {
    const pt = rawPts[i];
    if (filteredPts.length === 0 || pt.distanceTo(filteredPts[filteredPts.length - 1]) > 4.2) {
      filteredPts.push(pt);
    }
  }
  if (filteredPts[0].distanceTo(filteredPts[filteredPts.length - 1]) < 4.5) {
    filteredPts.pop();
  }

  // Smooth elevation profile slightly with 3-tap moving average so hillclimb crests are buttery smooth
  const smoothedElev = filteredPts.map((p, i) => {
    const prev = filteredPts[(i - 1 + filteredPts.length) % filteredPts.length].y;
    const next = filteredPts[(i + 1) % filteredPts.length].y;
    return prev * 0.25 + p.y * 0.5 + next * 0.25;
  });
  filteredPts.forEach((p, i) => { p.y = smoothedElev[i]; });

  const mainCurve = new THREE.CatmullRomCurve3(filteredPts, true, 'centripetal', 0.35);
  const SAMPLES = 720;
  const roadSamples = [];
  const roadHalfWidth = 6.4; // 12.8m wide drivable HK street
  const kerbWidth = 0.45;
  const sidewalkWidth = 2.4;

  for (let i = 0; i < SAMPLES; i++) {
    const t = i / SAMPLES;
    const pos = mainCurve.getPointAt(t);
    const tan = mainCurve.getTangentAt(t).normalize();
    // Horizontal right vector (cross tangent with Up)
    const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    const gps = worldToGps(pos.x, pos.z);
    // Determine street name along loop (~first 82% is Chung Hau Street, final 18% is Fat Kwong Street)
    const streetName = t < 0.83 ? 'Chung Hau Street 忠孝街' : 'Fat Kwong Street 佛光街';
    roadSamples.push({ t, pos, tan, right, gps, streetName });
  }

  // 2. Also build the Off-Road Ho Man Tin Rocky Hill Trail Shortcut (cuts across No. 12 Hill ridge!)
  // Connects around Oi Man climb (t ~ 0.36) over a +42m rocky off-road crest to Carmel descent (t ~ 0.72)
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
    // Add fun rocky trail undulations in the middle of the trail
    const env = Math.sin(u * Math.PI);
    pos.y += env * (Math.sin(u * 26) * 0.55 + Math.cos(u * 13) * 0.4);
    const tan = offroadCurve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    offroadSamples.push({ u, pos, tan, right });
  }

  // 3. BUILD 3D ROAD RIBBON MESH, HK KERBS, SIDEWALKS & RETAINING WALLS
  const asphaltTex = createHKAsphaltTexture();
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.72,
    metalness: 0.08
  });

  const kerbMat = new THREE.MeshStandardMaterial({
    map: createKerbTexture(),
    roughness: 0.6
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x8f857d, // classic HK pinkish-grey brick pavement
    roughness: 0.88
  });

  const retainingWallMat = new THREE.MeshStandardMaterial({
    color: 0x5d6466, // HK GEO shotcrete slope retaining wall
    roughness: 0.92
  });

  function buildRibbonMesh(samples, closed, offsetLeft, offsetRight, yLeft, yRight, mat, vScale = 0.08) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const count = samples.length;
    const totalSegs = closed ? count : count - 1;
    let distAcc = 0;

    for (let i = 0; i <= totalSegs; i++) {
      const s = samples[i % count];
      if (i > 0) {
        distAcc += s.pos.distanceTo(samples[(i - 1) % count].pos);
      }
      // Note: s.right points Right; Left is -s.right
      const pL = s.pos.clone().addScaledVector(s.right, offsetLeft);
      pL.y += yLeft;
      const pR = s.pos.clone().addScaledVector(s.right, offsetRight);
      pR.y += yRight;

      positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      uvs.push(0, distAcc * vScale, 1, distAcc * vScale);

      if (i < totalSegs) {
        const base = i * 2;
        // Upward normal: pL -> pR -> nextL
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

  // Main Chung Hau St + Fat Kwong St Asphalt Ribbon
  worldGroup.add(buildRibbonMesh(roadSamples, true, -roadHalfWidth, roadHalfWidth, 0.02, 0.02, roadMat, 0.075));
  // Left & Right Black-and-White HK Kerbs
  worldGroup.add(buildRibbonMesh(roadSamples, true, -(roadHalfWidth + kerbWidth), -roadHalfWidth, 0.16, 0.03, kerbMat, 0.35));
  worldGroup.add(buildRibbonMesh(roadSamples, true, roadHalfWidth, roadHalfWidth + kerbWidth, 0.03, 0.16, kerbMat, 0.35));
  // Left & Right Brick Sidewalks
  worldGroup.add(buildRibbonMesh(roadSamples, true, -(roadHalfWidth + kerbWidth + sidewalkWidth), -(roadHalfWidth + kerbWidth), 0.17, 0.16, sidewalkMat, 0.2));
  worldGroup.add(buildRibbonMesh(roadSamples, true, roadHalfWidth + kerbWidth, roadHalfWidth + kerbWidth + sidewalkWidth, 0.16, 0.17, sidewalkMat, 0.2));
  // Inner Ho Man Tin Hill Shotcrete Slope Skirt & Outer Embankment
  worldGroup.add(buildRibbonMesh(roadSamples, true, -(roadHalfWidth + kerbWidth + sidewalkWidth + 4.5), -(roadHalfWidth + kerbWidth + sidewalkWidth), 3.6, 0.17, retainingWallMat, 0.1));
  worldGroup.add(buildRibbonMesh(roadSamples, true, roadHalfWidth + kerbWidth + sidewalkWidth, roadHalfWidth + kerbWidth + sidewalkWidth + 14.0, 0.17, -6.5, retainingWallMat, 0.1));

  // Off-Road Ho Man Tin Rocky Dirt Trail Ribbon!
  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0x5c4734,
    roughness: 0.96,
    metalness: 0.03
  });
  const offroadHalfWidth = 4.6;
  worldGroup.add(buildRibbonMesh(offroadSamples, false, -offroadHalfWidth, offroadHalfWidth, 0.05, 0.05, dirtMat, 0.12));

  // Add realistic boulders & off-road trail marker posts along the Ho Man Tin Off-Road Shortcut
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x67635d, roughness: 0.9 });
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff4500, emissiveIntensity: 0.5 });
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

  // 4. ROLLING HO MAN TIN / NO. 12 HILL LUSH GREEN TOPOGRAPHY TERRAIN MESH
  const terrainGeo = new THREE.PlaneGeometry(1600, 1600, 88, 88);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position;

  // Spatial helper to find nearest road sample quickly
  function findNearestRoadSample(x, z) {
    let bestD2 = Infinity;
    let best = roadSamples[0];
    // Coarse stride 6 then local refine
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
    // Check offroad trail too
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

  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vz = tPos.getZ(i);
    const near = findNearestRoadSample(vx, vz);
    // Natural Ho Man Tin hill mound peaking inside the loop
    const distFromHillPeak = Math.hypot(vx - 35, vz - 110);
    const hillY = Math.max(-8, 41 - distFromHillPeak * 0.085);
    if (near.roadDist < 22) {
      // Keep terrain slightly below road ribbon so terrain never pokes through asphalt!
      tPos.setY(i, near.road.pos.y - 1.4);
    } else {
      const blend = THREE.MathUtils.clamp((near.roadDist - 22) / 45, 0, 1);
      tPos.setY(i, THREE.MathUtils.lerp(near.road.pos.y - 1.2, hillY, blend));
    }
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x263d28, // Lush Kowloon subtropical banyan hillside green
    roughness: 0.94
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // 5. EXTRUDE ALL 278 REAL HONG KONG BUILDINGS (Oi Man Estate, Chun Man Court, ONMANTIN, PetroChina, etc.)
  const facadeMaterials = [
    new THREE.MeshStandardMaterial({ map: createHKBuildingFacadeTexture('oi_man'), roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ map: createHKBuildingFacadeTexture('chun_man'), roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ map: createHKBuildingFacadeTexture('glass_luxury'), roughness: 0.25, metalness: 0.6 }),
    new THREE.MeshStandardMaterial({ map: createHKBuildingFacadeTexture('govt'), roughness: 0.6 })
  ];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x454b52, roughness: 0.85 });
  const petroRedMat = new THREE.MeshStandardMaterial({ color: 0xd91e18, emissive: 0x991100, emissiveIntensity: 0.45 });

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

    // Skip if building overlaps drivable road centerline (safety margin)
    const near = findNearestRoadSample(cx, cz);
    if (near.roadDist < roadHalfWidth + 4.2 || near.offroadDist < offroadHalfWidth + 3.5) continue;

    const baseHeight = near.road.pos.y - 0.5;
    const heightM = Math.max(4.5, b.levels * 3.05);

    // Shape in XY, then rotateX(-PI/2) so shape (x, -z) maps to world (x, y, z)
    const shape = new THREE.Shape();
    shape.moveTo(pts2d[0].x, -pts2d[0].z);
    for (let k = 1; k < pts2d.length; k++) {
      shape.lineTo(pts2d[k].x, -pts2d[k].z);
    }
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: heightM,
      bevelEnabled: false
    });
    extrudeGeo.rotateX(-Math.PI * 0.5);

    // Pick authentic architectural material by HK estate name
    let matIdx = bIdx % 2;
    const fullName = (b.nameEn + ' ' + b.nameZh).toLowerCase();
    if (fullName.includes('petrochina') || fullName.includes('中國石油')) {
      matIdx = -1;
    } else if (fullName.includes('carmel') || fullName.includes('onmantin') || b.levels >= 26) {
      matIdx = 2;
    } else if (fullName.includes('government') || fullName.includes('civil') || fullName.includes('plaza')) {
      matIdx = 3;
    } else if (fullName.includes('man ') && fullName.includes('閣')) {
      matIdx = 1; // Chun Man Court
    } else {
      matIdx = 0; // Oi Man Estate
    }

    const wallMat = matIdx === -1 ? petroRedMat : facadeMaterials[matIdx];
    const bMesh = new THREE.Mesh(extrudeGeo, [roofMat, wallMat]);
    bMesh.position.y = baseHeight;
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    worldGroup.add(bMesh);

    buildingMinimapPolys.push(pts2d);
  }

  // 6. AUTHENTIC HONG KONG STREETLAMPS, BANYAN TREES, PEDESTRIAN RAILINGS & BILINGUAL SIGNS
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x8e969e, metalness: 0.75, roughness: 0.3 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffb84d, emissiveIntensity: 3.0 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3a2c, roughness: 0.9 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d5a32, roughness: 0.85 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.35 });

  const streetLights = [];
  for (let i = 0; i < SAMPLES; i += 14) {
    const s = roadSamples[i];
    const side = (i / 14) % 2 === 0 ? -1 : 1;
    const basePos = s.pos.clone().addScaledVector(s.right, side * (roadHalfWidth + kerbWidth + 0.45));

    // Tall galvanized HK highway lamppost
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 7.6, 8), lampPoleMat);
    pole.position.copy(basePos).add(new THREE.Vector3(0, 3.8, 0));
    worldGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.1), lampPoleMat);
    arm.position.copy(basePos).add(new THREE.Vector3(0, 7.5, 0)).addScaledVector(s.right, -side * 0.95);
    arm.lookAt(arm.position.clone().addScaledVector(s.right, -side));
    worldGroup.add(arm);

    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.62), lampBulbMat);
    fixture.position.copy(basePos).add(new THREE.Vector3(0, 7.45, 0)).addScaledVector(s.right, -side * 1.85);
    worldGroup.add(fixture);

    // Add real dynamic point light every 3rd lamp for glossy black clearcoat reflections!
    if (i % 42 === 0) {
      const pl = new THREE.PointLight(0xffbe66, 22, 34, 1.4);
      pl.position.copy(fixture.position).add(new THREE.Vector3(0, -0.3, 0));
      worldGroup.add(pl);
      streetLights.push(pl);
    }

    // Lush Hong Kong Banyan roadside trees on hillside
    if (i % 28 === 0) {
      const treePos = s.pos.clone().addScaledVector(s.right, -side * (roadHalfWidth + kerbWidth + sidewalkWidth + 1.2));
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 3.4, 7), trunkMat);
      trunk.position.copy(treePos).add(new THREE.Vector3(0, 1.7, 0));
      worldGroup.add(trunk);

      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), foliageMat);
      crown.scale.set(1.25, 0.85, 1.25);
      crown.position.copy(treePos).add(new THREE.Vector3(0, 4.1, 0));
      crown.castShadow = true;
      worldGroup.add(crown);
    }

    // Galvanized HK pedestrian guardrail segments along kerbs
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 5.2), railMat);
    rail.position.copy(s.pos).addScaledVector(s.right, -side * (roadHalfWidth + kerbWidth + 0.18));
    rail.position.y += 0.62;
    rail.lookAt(rail.position.clone().add(s.tan));
    worldGroup.add(rail);
  }

  // Place Iconic Chung Hau Street & Ho Man Tin Bilingual Landmark & Street Signs!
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

  // Overhead MTR Ho Man Tin Covered Pedestrian Footbridge across Chung Hau Street (near start!)
  const bridgeSample = roadSamples[Math.floor(0.06 * SAMPLES)];
  const footbridge = new THREE.Group();
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x3b6e8c, metalness: 0.45, roughness: 0.3 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(22.0, 2.4, 3.8), bridgeMat);
  deck.position.set(0, 6.6, 0);
  deck.castShadow = true;
  footbridge.add(deck);
  for (const sx of [-9.5, 9.5]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.8, 2.2), retainingWallMat);
    pier.position.set(sx, 3.4, 0);
    footbridge.add(pier);
  }
  footbridge.position.copy(bridgeSample.pos);
  footbridge.lookAt(bridgeSample.pos.clone().add(bridgeSample.tan));
  worldGroup.add(footbridge);

  // 7. RACE CHECKPOINT ARCHES ALONG CHUNG HAU STREET (Full Street Sprint + Return Loop)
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
    const isStart = idx === 0;
    const isFinish = Boolean(cfg.isChungHauFinish);
    const archColor = isFinish ? 0xf59e0b : (isStart ? 0x10b981 : 0x38bdf8);
    const archMat = new THREE.MeshStandardMaterial({
      color: archColor,
      emissive: archColor,
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.78
    });

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 6.2, 12), archMat);
      pillar.position.set(side * (roadHalfWidth + 0.3), 3.1, 0);
      gateGroup.add(pillar);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry((roadHalfWidth + 0.5) * 2, 0.85, 0.38), archMat);
    banner.position.set(0, 6.1, 0);
    gateGroup.add(banner);

    gateGroup.position.copy(s.pos);
    gateGroup.lookAt(s.pos.clone().add(s.tan));
    worldGroup.add(gateGroup);

    return {
      idx,
      t: cfg.t,
      label: cfg.label,
      isChungHauFinish: isFinish,
      pos: s.pos.clone(),
      gateGroup,
      archMat
    };
  });

  // 7B. AUTHENTIC HONG KONG ZEBRA CROSSINGS (斑馬線 + 黃波燈 Belisha Beacons), PEDESTRIANS, CYCLISTS & SPEED CAMERAS
  function buildPedestrianMesh(shirtColor = 0x38bdf8, pantsColor = 0x1e293b) {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.7 });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
    head.position.y = 1.62;
    g.add(head);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.54, 0.22), shirtMat);
    torso.position.y = 1.20;
    torso.castShadow = true;
    g.add(torso);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.72, 0.14), pantsMat);
    leftLeg.position.set(0.09, 0.54, 0);
    g.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.72, 0.14), pantsMat);
    rightLeg.position.set(-0.09, 0.54, 0);
    g.add(rightLeg);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.50, 0.10), shirtMat);
    leftArm.position.set(0.24, 1.18, 0);
    g.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.50, 0.10), shirtMat);
    rightArm.position.set(-0.24, 1.18, 0);
    g.add(rightArm);

    return { group: g, leftLeg, rightLeg, leftArm, rightArm };
  }

  function buildCyclistMesh(jerseyColor = 0xa3e635) {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyColor, emissive: jerseyColor, emissiveIntensity: 0.18, roughness: 0.4 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });

    // Front & rear 700c bicycle wheels
    const rearWheel = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.032, 8, 20), tireMat);
    rearWheel.rotation.y = Math.PI * 0.5;
    rearWheel.position.set(0, 0.35, -0.54);
    g.add(rearWheel);

    const frontWheel = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.032, 8, 20), tireMat);
    frontWheel.rotation.y = Math.PI * 0.5;
    frontWheel.position.set(0, 0.35, 0.54);
    g.add(frontWheel);

    // Diamond bike frame & handlebars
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

    // Leaning Rider + Helmet + Rear Flashing Red Bike Tail LED
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.22), jerseyMat);
    torso.position.set(0, 1.14, -0.06);
    torso.rotation.x = 0.52;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), skinMat);
    head.position.set(0, 1.44, 0.14);
    g.add(head);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), helmetMat);
    helmet.scale.set(1, 0.7, 1.2);
    helmet.position.set(0, 1.50, 0.14);
    g.add(helmet);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.12), frameMat);
    leftLeg.position.set(0.11, 0.66, -0.14);
    g.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.12), frameMat);
    rightLeg.position.set(-0.11, 0.66, -0.14);
    g.add(rightLeg);

    const tailLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.07, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff1122, emissiveIntensity: 3.5 })
    );
    tailLed.position.set(0, 0.80, -0.52);
    g.add(tailLed);

    return { group: g, frontWheel, rearWheel, leftLeg, rightLeg };
  }

  const zebraCrossings = [];
  const pedestrians = [];
  const cyclists = [];
  const speedCameras = [];

  const zebraSpecs = [
    { t: 0.085, name: 'ONMANTIN / MTR Ho Man Tin Zebra Crossing' },
    { t: 0.245, name: 'Hau Man St Junction Zebra Crossing (孝民街斑馬線)' },
    { t: 0.455, name: 'Oi Man Plaza Zebra Crossing (愛民廣場斑馬線)' },
    { t: 0.705, name: 'Carmel Village St School Zebra Crossing (迦密村街斑馬線)' }
  ];

  const stripeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const beaconPoleMat = new THREE.MeshStandardMaterial({ map: createKerbTexture(), roughness: 0.4 });

  zebraSpecs.forEach((zs, zIdx) => {
    const s = roadSamples[Math.floor(zs.t * SAMPLES) % SAMPLES];
    const zGroup = new THREE.Group();

    // 9 bold HK white zebra stripes across the carriageway
    const stripeCount = 9;
    const span = roadHalfWidth * 1.82;
    for (let i = 0; i < stripeCount; i++) {
      const lx = -span * 0.5 + (i / (stripeCount - 1)) * span;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 3.6), stripeWhiteMat);
      stripe.position.set(lx, 0.025, 0);
      stripe.receiveShadow = true;
      zGroup.add(stripe);
    }

    // White Zig-Zag Approach Control Lines before & after Zebra Crossing
    for (const dirZ of [-1, 1]) {
      for (let seg = 0; seg < 6; seg++) {
        const zig = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 2.1), stripeWhiteMat);
        zig.position.set(0, 0.024, dirZ * (3.4 + seg * 1.85));
        zig.rotation.y = (seg % 2 === 0 ? 1 : -1) * 0.24;
        zGroup.add(zig);
      }
    }

    // Left & Right Flashing Amber Belisha Beacons (黃波燈)
    const beaconGlobes = [];
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.85, 10), beaconPoleMat);
      pole.position.set(side * (roadHalfWidth + 0.35), 1.42, -1.9);
      zGroup.add(pole);

      const globeMat = new THREE.MeshStandardMaterial({
        color: 0xffb703,
        emissive: 0xff9e00,
        emissiveIntensity: 3.2,
        roughness: 0.2
      });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), globeMat);
      globe.position.set(side * (roadHalfWidth + 0.35), 2.95, -1.9);
      zGroup.add(globe);
      beaconGlobes.push(globeMat);
    }

    zGroup.position.copy(s.pos);
    zGroup.lookAt(s.pos.clone().add(s.tan));
    worldGroup.add(zGroup);

    // Spawn 2 Crossing Pedestrians per Zebra Crossing
    const crossingPeds = [];
    const shirtPalette = [0x38bdf8, 0xf43f5e, 0xfbbf24, 0xa78bfa, 0x34d399, 0xfb923c];
    for (let p = 0; p < 2; p++) {
      const pedModel = buildPedestrianMesh(shirtPalette[(zIdx * 2 + p) % shirtPalette.length], 0x1e293b);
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

  // Spawn 14 Strolling Footpath Pedestrians along Chung Hau Street brick sidewalks
  const sidewalkShirts = [0x60a5fa, 0xf87171, 0xfacc15, 0x4ade80, 0xe879f9, 0xffffff, 0xfb923c];
  for (let i = 0; i < 14; i++) {
    const tStart = (0.04 + i * 0.056) % 0.82;
    const side = i % 2 === 0 ? -1 : 1;
    const pedModel = buildPedestrianMesh(sidewalkShirts[i % sidewalkShirts.length], 0x0f172a);
    worldGroup.add(pedModel.group);
    pedestrians.push({
      kind: 'footpath_ped',
      model: pedModel,
      t: tStart,
      dir: i % 3 === 0 ? -1 : 1,
      side,
      walkSpeed: 1.25 + (i % 4) * 0.18,
      phase: i * 1.3,
      pos: new THREE.Vector3(),
      hitCooldown: 0,
      knockOffset: 0
    });
  }

  // Spawn 6 Animated 3D Cyclists pedaling up & down Chung Hau Street
  const jerseyColors = [0xa3e635, 0x22d3ee, 0xfbbf24, 0xfb7185, 0x4ade80, 0xf97316];
  for (let i = 0; i < 6; i++) {
    const cycModel = buildCyclistMesh(jerseyColors[i % jerseyColors.length]);
    worldGroup.add(cycModel.group);
    const goingForward = i < 4; // 4 in player's left-hand climbing lane, 2 oncoming
    cyclists.push({
      idx: i,
      model: cycModel,
      t: (0.06 + i * 0.13) % 0.80,
      dir: goingForward ? 1 : -1,
      laneOffset: goingForward ? -4.55 : 4.55,
      speed: 5.4 + (i % 3) * 0.85, // ~20-25 km/h uphill road cyclist
      phase: i * 1.7,
      pos: new THREE.Vector3(),
      hitCooldown: 0,
      passRewardCooldown: 0,
      dodgeOffset: 0
    });
  }

  // Spawn 2 Iconic Orange Hong Kong Roadside Speed Cameras (快相相機 — 75 KM/H Enforcement!)
  const camSpecs = [
    { t: 0.42, limitKmh: 75, name: 'Oi Man Estate Speed Camera (愛民邨快相)' },
    { t: 0.67, limitKmh: 75, name: 'Carmel Descent Speed Camera (忠孝街落斜快相)' }
  ];
  const hkOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
  const camPostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });

  for (const cs of camSpecs) {
    const s = roadSamples[Math.floor(cs.t * SAMPLES) % SAMPLES];
    const cg = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 2.6, 10), camPostMat);
    post.position.y = 1.3;
    cg.add(post);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.58), hkOrangeMat);
    housing.position.y = 2.85;
    housing.castShadow = true;
    cg.add(housing);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.1 })
    );
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0, 2.95, 0.30);
    cg.add(lens);

    cg.position.copy(s.pos).addScaledVector(s.right, -(roadHalfWidth + kerbWidth + 0.65));
    cg.lookAt(s.pos.clone().sub(s.tan));
    worldGroup.add(cg);

    speedCameras.push({
      ...cs,
      pos: s.pos.clone(),
      cooldown: 0
    });
  }

  function updateRoadHazards(dt, timeSec) {
    const loopLen = 2380;

    // 1. Flash Belisha Beacons & Animate Zebra Crossing Pedestrians
    for (const zc of zebraCrossings) {
      if (zc.violationCooldown > 0) zc.violationCooldown = Math.max(0, zc.violationCooldown - dt);
      const pulse = 1.2 + 2.8 * (0.5 + 0.5 * Math.sin(timeSec * 7.2 + zc.idx));
      zc.beaconGlobes.forEach(gm => { gm.emissiveIntensity = pulse; });

      let anyOnRoad = false;
      const maxSpan = roadHalfWidth + kerbWidth + 1.35;
      for (const ped of zc.crossingPeds) {
        if (ped.hitCooldown > 0) ped.hitCooldown = Math.max(0, ped.hitCooldown - dt);
        ped.knockOffset *= Math.exp(-3.5 * dt);

        // Triangle wave with sidewalk dwell pause so crossing feels natural & readable
        const cycle = (timeSec * 0.20 + ped.phase) % 2.0; // 0..2
        let norm = cycle < 1.0 ? cycle : 2.0 - cycle; // 0..1..0
        // Clamp extremes slightly to create sidewalk waiting pauses
        const clamped = THREE.MathUtils.clamp((norm - 0.12) / 0.76, 0, 1);
        const prevLat = ped.lateralOffset;
        ped.lateralOffset = THREE.MathUtils.lerp(-maxSpan, maxSpan, clamped);
        const moving = Math.abs(ped.lateralOffset - prevLat) > 0.0005;

        if (Math.abs(ped.lateralOffset) <= roadHalfWidth + 0.45) {
          anyOnRoad = true;
        }

        const zShift = (ped === zc.crossingPeds[0] ? -0.75 : 0.75) + ped.knockOffset;
        ped.pos.copy(zc.pos)
          .addScaledVector(zc.right, ped.lateralOffset)
          .addScaledVector(zc.tan, zShift);
        ped.pos.y = zc.pos.y + (Math.abs(ped.lateralOffset) > roadHalfWidth ? 0.16 : 0.02);

        ped.model.group.position.copy(ped.pos);
        const dirSign = (cycle < 1.0) ? 1 : -1;
        ped.model.group.lookAt(ped.pos.clone().addScaledVector(zc.right, dirSign));

        const swing = moving ? Math.sin(timeSec * 7.5 + ped.phase) * 0.52 : 0;
        ped.model.leftLeg.rotation.x = swing;
        ped.model.rightLeg.rotation.x = -swing;
        ped.model.leftArm.rotation.x = -swing * 0.7;
        ped.model.rightArm.rotation.x = swing * 0.7;
      }
      zc.pedestrianOnCrossing = anyOnRoad;
    }

    // 2. Animate Footpath Pedestrians
    for (const ped of pedestrians) {
      if (ped.kind !== 'footpath_ped') continue;
      if (ped.hitCooldown > 0) ped.hitCooldown = Math.max(0, ped.hitCooldown - dt);
      ped.knockOffset *= Math.exp(-3.5 * dt);

      ped.t = (ped.t + (ped.dir * ped.walkSpeed * dt) / loopLen + 1.0) % 1.0;
      const pos = mainCurve.getPointAt(ped.t);
      const tan = mainCurve.getTangentAt(ped.t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();

      const sideDist = ped.side * (roadHalfWidth + kerbWidth + 1.15 + ped.knockOffset);
      ped.pos.copy(pos).addScaledVector(right, sideDist);
      ped.pos.y = pos.y + 0.17;
      ped.model.group.position.copy(ped.pos);
      ped.model.group.lookAt(ped.pos.clone().addScaledVector(tan, ped.dir));

      const swing = Math.sin(timeSec * 6.8 + ped.phase) * 0.45;
      ped.model.leftLeg.rotation.x = swing;
      ped.model.rightLeg.rotation.x = -swing;
      ped.model.leftArm.rotation.x = -swing * 0.65;
      ped.model.rightArm.rotation.x = swing * 0.65;
    }

    // 3. Animate 3D Road Cyclists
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

    // 4. Speed Camera Cooldowns
    for (const sc of speedCameras) {
      if (sc.cooldown > 0) sc.cooldown = Math.max(0, sc.cooldown - dt);
    }
  }

  // 8. AUTHENTIC HONG KONG AI TRAFFIC (Red HK Taxis, Green Minibuses, KMB Double-Decker Bus) & RIVAL RACERS
  const trafficVehicles = [];
  function buildHKVehicle(type) {
    const g = new THREE.Group();
    if (type === 'hk_taxi') {
      // Iconic Red Body + Silver Roof Hong Kong Urban Taxi!
      const redMat = new THREE.MeshPhysicalMaterial({ color: 0xc8102e, roughness: 0.18, clearcoat: 0.9 });
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xd9e0e6, metalness: 0.6, roughness: 0.25 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 4.45), redMat);
      body.position.y = 0.58;
      body.castShadow = true;
      g.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 2.25), silverMat);
      cabin.position.set(0, 1.12, -0.15);
      g.add(cabin);
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.15, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe082, emissiveIntensity: 2.2 })
      );
      taxiSign.position.set(0, 1.45, 0.15);
      g.add(taxiSign);
    } else if (type === 'hk_minibus') {
      // Classic Cream Body + Green Roof HK 19-Seat Minibus (Route 8 Ho Man Tin!)
      const creamMat = new THREE.MeshStandardMaterial({ color: 0xf3e5ab, roughness: 0.35 });
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.45, 6.2), creamMat);
      body.position.y = 1.05;
      body.castShadow = true;
      g.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.38, 6.15), greenMat);
      roof.position.y = 1.96;
      g.add(roof);
    } else if (type === 'kmb_bus') {
      // Iconic KMB Champagne-Gold / Red Hong Kong Double-Decker Bus!
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xc5a059, metalness: 0.45, roughness: 0.3 });
      const kmbRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3 });
      const bus = new THREE.Mesh(new THREE.BoxGeometry(2.52, 3.85, 11.4), goldMat);
      bus.position.y = 2.3;
      bus.castShadow = true;
      g.add(bus);
      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.35, 11.42), kmbRed);
      roofCap.position.y = 4.15;
      g.add(roofCap);
    } else {
      // Rival Modified Sport SUV Racer
      const rivalMat = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, metalness: 0.7, roughness: 0.12, clearcoat: 1.0 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 4.65), rivalMat);
      body.position.y = 0.68;
      body.castShadow = true;
      g.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 2.75), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      top.position.set(0, 1.28, -0.35);
      g.add(top);
    }
    return g;
  }

  const aiSpecs = [
    { type: 'hk_taxi', t: 0.11, dir: 1, laneOffset: -2.9, speed: 11.5 }, // HK Left-hand traffic! Left lane = -right
    { type: 'hk_minibus', t: 0.32, dir: 1, laneOffset: -3.1, speed: 10.2 },
    { type: 'kmb_bus', t: 0.51, dir: 1, laneOffset: -3.2, speed: 8.6 },
    { type: 'hk_taxi', t: 0.68, dir: -1, laneOffset: 2.9, speed: 11.8 }, // Oncoming lane (+right)!
    { type: 'hk_minibus', t: 0.86, dir: -1, laneOffset: 3.1, speed: 11.0 },
    { type: 'rival', t: 0.015, dir: 1, laneOffset: 1.8, speed: 20.5, isRival: true, name: 'Rival Defender 110' },
    { type: 'rival', t: 0.025, dir: 1, laneOffset: -1.8, speed: 19.2, isRival: true, name: 'Rival Tank 300' }
  ];

  for (const spec of aiSpecs) {
    const mesh = buildHKVehicle(spec.type);
    worldGroup.add(mesh);
    trafficVehicles.push({ ...spec, mesh, pos: new THREE.Vector3() });
  }

  function updateTraffic(dt, raceActive) {
    const loopLengthApprox = 2380; // ~2.38 km loop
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
      const lookTarget = tv.pos.clone().addScaledVector(tan, tv.dir);
      tv.mesh.lookAt(lookTarget);
    }
  }

  // 9. GROUND HEIGHT, SURFACE & COLLISION QUERIES FOR PHYSICS ENGINE
  function getGroundInfo(x, z) {
    const near = findNearestRoadSample(x, z);
    // Check if on designated Off-Road Ho Man Tin Rocky Trail first when closer to it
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
      return {
        height: baseH + 0.02,
        surface: 'asphalt',
        roadName: near.road.streetName,
        nearestSample: near.road,
        lateralDist: d
      };
    } else if (d <= roadHalfWidth + kerbWidth + 0.22) {
      return {
        height: baseH + 0.15,
        surface: 'kerb',
        roadName: near.road.streetName,
        nearestSample: near.road,
        lateralDist: d
      };
    } else {
      return {
        height: baseH + 0.17,
        surface: 'footpath',
        roadName: near.road.streetName + ' (Footpath 行人路)',
        nearestSample: near.road,
        lateralDist: d
      };
    }
  }

  function resolveCollision(x, z, radius = 1.05) {
    const near = findNearestRoadSample(x, z);
    // Allow driving seamlessly onto the Off-Road Ho Man Tin Trail!
    const onOffroadCorridor = near.offroad && near.offroadDist <= offroadHalfWidth + 1.6;
    if (onOffroadCorridor) {
      return { hit: false, x, z };
    }

    // Road + Kerb + Sidewalk guardrail boundary
    const maxAllowed = roadHalfWidth + kerbWidth + sidewalkWidth - radius * 0.45;
    if (near.roadDist > maxAllowed) {
      const dx = x - near.road.pos.x;
      const dz = z - near.road.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      // Normal pointing inward back toward road center
      const nx = -dx / len;
      const nz = -dz / len;
      return {
        hit: true,
        hitKind: 'guardrail',
        x: near.road.pos.x + (dx / len) * maxAllowed,
        z: near.road.pos.z + (dz / len) * maxAllowed,
        nx,
        nz
      };
    }

    // Check soft bumper collision against HK buses / taxis
    for (const tv of trafficVehicles) {
      if (!tv.mesh.visible) continue;
      const dx = x - tv.pos.x;
      const dz = z - tv.pos.z;
      const minDist = tv.type === 'kmb_bus' ? 3.2 : 2.35;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 0.01) {
        const nx = dx / dist;
        const nz = dz / dist;
        return {
          hit: true,
          hitKind: 'traffic',
          vehicleType: tv.type,
          x: tv.pos.x + nx * minDist,
          z: tv.pos.z + nz * minDist,
          nx,
          nz
        };
      }
    }

    return { hit: false, x, z };
  }

  function getNearestLandmarkName(t) {
    let best = landmarks[0];
    let bestDiff = 999;
    for (const lm of landmarks) {
      const diff = Math.min(Math.abs(t - lm.t), 1 - Math.abs(t - lm.t));
      if (diff < bestDiff) {
        bestDiff = diff;
        best = lm;
      }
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
    speedCameras,
    streetLights,
    roadHalfWidth,
    getGroundInfo,
    resolveCollision,
    updateTraffic,
    updateRoadHazards,
    getNearestLandmarkName,
    resetRivals() {
      trafficVehicles.forEach((tv, idx) => {
        if (tv.isRival) {
          tv.t = idx % 2 === 0 ? 0.012 : 0.020;
        }
      });
      zebraCrossings.forEach((zc) => {
        zc.playerStoppedBefore = false;
        zc.yieldRewarded = false;
        zc.violationCooldown = 0;
      });
    }
  };
}
