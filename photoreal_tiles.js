// photoreal_tiles.js — Google Photorealistic 3D Tiles for Ho Man Tin, rendered with
// NASA-AMMOS/3DTilesRendererJS (https://github.com/NASA-AMMOS/3DTilesRendererJS).
//
// Data source: Google Maps Platform Map Tiles API (Photorealistic 3D Tiles, OGC 3D Tiles format)
// https://developers.google.com/maps/documentation/tile/3d-tiles?utm_campaign=gmp_git_agentskills_v1
//
// The tiles are VISUAL ONLY. Vehicle physics keep using the OSM/DEM road model in world_chunghau.js,
// so the tileset is continuously height-calibrated under the car to keep the wheels on the real asphalt.
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { TilesRenderer } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin } from '3d-tiles-renderer/core/plugins';
import {
  GLTFExtensionsPlugin,
  ReorientationPlugin,
  TileCompressionPlugin,
  TilesFadePlugin
} from '3d-tiles-renderer/three/plugins';

const ROOT_URL = 'https://tile.googleapis.com/v1/3dtiles/root.json';
const DRACO_DECODER_PATH = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/';

// Hong Kong geoid separation (WGS84 ellipsoid vs mean sea level) is roughly -2 to -3 m.
// Only used as the initial guess — the live raycast calibration below takes over once tiles stream in.
const HK_GEOID_SEPARATION_M = -2.6;

export class PhotorealTiles {
  /**
   * @param {object} opts
   * @param {THREE.Scene} opts.scene
   * @param {THREE.PerspectiveCamera} opts.camera
   * @param {THREE.WebGLRenderer} opts.renderer
   * @param {string} opts.apiKey           Google Maps Platform key with "Map Tiles API" enabled
   * @param {{lat:number, lon:number}} opts.originGps  Game world origin (x=0, z=0)
   * @param {number} opts.baseElevation    Sea-level elevation (m) that maps to world y = 0
   * @param {HTMLElement} [opts.attributionEl]
   * @param {(msg:string)=>void} [opts.onError]
   */
  constructor(opts) {
    this.scene = opts.scene;
    this.camera = opts.camera;
    this.renderer = opts.renderer;
    this.attributionEl = opts.attributionEl || null;
    this.onError = opts.onError || (() => {});

    this.night = false;
    this.heightOffset = 0;          // live calibrated vertical shift (m)
    this.targetHeightOffset = 0;
    this.calibrated = false;
    this.lastCalibration = 0;
    this.lastAttributionUpdate = 0;
    this.errorReported = false;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 220;
    this._tmpOrigin = new THREE.Vector3();
    this._down = new THREE.Vector3(0, -1, 0);

    // Outer group lets us apply the calibration offset without fighting ReorientationPlugin,
    // which owns the transform of tiles.group itself.
    this.root = new THREE.Group();
    this.root.name = 'google-photoreal-3d-tiles';
    this.scene.add(this.root);

    const tiles = new TilesRenderer(ROOT_URL);
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: opts.apiKey, autoRefreshToken: true }));
    tiles.registerPlugin(new TileCompressionPlugin());
    tiles.registerPlugin(new TilesFadePlugin());
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_DECODER_PATH);
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    // Places (originGps, baseElevation) at the world origin with X = west, Z = north, Y = up,
    // which matches gpsToWorld() in world_chunghau.js exactly.
    tiles.registerPlugin(new ReorientationPlugin({
      lat: opts.originGps.lat * THREE.MathUtils.DEG2RAD,
      lon: opts.originGps.lon * THREE.MathUtils.DEG2RAD,
      height: opts.baseElevation + HK_GEOID_SEPARATION_M,
      recenter: true
    }));

    // Usage attribution header for Google Maps Platform requests.
    tiles.fetchOptions = tiles.fetchOptions || {};
    tiles.fetchOptions.headers = { ...(tiles.fetchOptions.headers || {}), 'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1' };

    tiles.addEventListener('load-model', ({ scene }) => this._prepareTileScene(scene));
    tiles.addEventListener('load-error', (e) => this._handleLoadError(e));

    tiles.setCamera(this.camera);
    tiles.setResolutionFromRenderer(this.camera, this.renderer);

    this.tiles = tiles;
    this.root.add(tiles.group);
  }

  _prepareTileScene(tileScene) {
    tileScene.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        // Photogrammetry textures already contain real-world lighting: skip ACES so colours stay true.
        m.toneMapped = false;
        if (m.color) {
          m.userData.baseColor = m.color.clone();
          if (this.night) m.color.copy(m.userData.baseColor).multiplyScalar(0.22);
        }
      }
    });
  }

  _handleLoadError(e) {
    if (this.errorReported) return;
    this.errorReported = true;
    const msg = String(e?.error?.message || e?.error || '');
    console.warn('[PhotorealTiles] load error', e);
    if (/40[13]/.test(msg)) {
      this.onError('Google 3D Tiles rejected the key — enable "Map Tiles API" for it in Google Cloud Console.');
    } else {
      this.onError('Google 3D Tiles failed to load (check key, billing & network). See console.');
    }
  }

  setVisible(v) {
    this.root.visible = v;
  }

  setNight(isNight) {
    this.night = isNight;
    this.tiles.group.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m.color || !m.userData.baseColor) continue;
        m.color.copy(m.userData.baseColor).multiplyScalar(isNight ? 0.22 : 1);
      }
    });
  }

  /**
   * Keeps the real-world road surface glued to the game's physics road under the car.
   * Rays are cast straight down at a few points along the road centreline near the car.
   * @param {Array<{x:number,z:number,groundY:number}>} probes
   * @param {number} groundClearance  How far below the physics road the tile surface should sit
   */
  _calibrate(probes, groundClearance) {
    const diffs = [];
    for (const p of probes) {
      this._tmpOrigin.set(p.x, p.groundY + 90, p.z);
      this.raycaster.set(this._tmpOrigin, this._down);
      const hits = this.raycaster.intersectObject(this.tiles.group, true);
      if (!hits.length) continue;
      // Ignore canopy / footbridge hits: use the lowest of the first few hits near the expected ground.
      let best = null;
      for (const h of hits.slice(0, 6)) {
        if (Math.abs(h.point.y - p.groundY) > 30) continue;
        if (!best || h.point.y < best.point.y) best = h;
      }
      if (best) diffs.push((p.groundY - groundClearance) - best.point.y);
    }
    if (diffs.length < 2) return;
    diffs.sort((a, b) => a - b);
    const median = diffs[Math.floor(diffs.length / 2)];
    this.targetHeightOffset = this.heightOffset + median;
    if (!this.calibrated) {
      this.heightOffset = this.targetHeightOffset;
      this.calibrated = true;
    }
  }

  /**
   * Call once per frame before renderer.render().
   * @param {number} dt
   * @param {Array<{x:number,z:number,groundY:number}>} probes  road points around the car
   * @param {number} groundClearance
   */
  update(dt, probes, groundClearance = 0.12) {
    if (!this.root.visible) return;
    const now = performance.now();

    if (probes && probes.length && now - this.lastCalibration > 450) {
      this.lastCalibration = now;
      this._calibrate(probes, groundClearance);
    }
    // Smoothly ease towards the calibrated height so the city never visibly "pops".
    this.heightOffset += (this.targetHeightOffset - this.heightOffset) * Math.min(1, dt * 2.5);
    this.root.position.y = this.heightOffset;
    this.root.updateMatrixWorld(true);

    this.tiles.setResolutionFromRenderer(this.camera, this.renderer);
    this.camera.updateMatrixWorld();
    this.tiles.update();

    if (this.attributionEl && now - this.lastAttributionUpdate > 1000) {
      this.lastAttributionUpdate = now;
      this._renderAttributions();
    }
  }

  _renderAttributions() {
    const el = this.attributionEl;
    const items = this.tiles.getAttributions ? this.tiles.getAttributions() : [];
    const text = items.filter((a) => a.type === 'string').map((a) => a.value).join('; ');
    const img = items.find((a) => a.type === 'image');
    const logo = img
      ? `<img src="${img.value}" alt="Google" style="height:14px;vertical-align:middle;margin-right:6px;">`
      : '<strong class="g-logo">Google</strong>';
    el.innerHTML = `${logo}<span>${escapeHtml(text || 'Map data ©Google')}</span>`;
  }

  dispose() {
    this.tiles.dispose();
    this.scene.remove(this.root);
    if (this.attributionEl) this.attributionEl.innerHTML = '';
  }
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
