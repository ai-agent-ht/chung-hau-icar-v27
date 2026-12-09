# iCAR V27 Off-Road Edition — Chung Hau St, Ho Man Tin Racing Game

3D Hong Kong street & off-road touge racing game starring a **Glossy Obsidian Black Off-Road Modified Chery iCAR V27 (455 HP REEV AWD)** on **Chung Hau Street (忠孝街), Ho Man Tin, Hong Kong**, complete with **Live Google Maps Street View Synchronization**, **GTA 6-style 4WD suspension physics**, and **Hong Kong Road Safety Merit & Time-Attack Ranking**.

## Live Deployment

- **Cloudflare Workers URL:** https://chung-hau-icar-v27.lg-frankieht.workers.dev

## Key Features

- **1:1 Styled Glossy Black Off-Road iCAR V27 (`icar_v27.js`)**: Mirror-gloss black clearcoat body, signature circular LED halo headlights, tubular A-frame bullbar, winch & red forged tow shackles, right A-pillar safari snorkel, modular expedition roof rack with 6 toggleable LED spotlights, lifted red/gold coilover suspension, 35" Mud-Terrain (`M/T`) tires, and rear external M/T spare wheel (`V27 HK` plates).
- **Real GPS & DEM Chung Hau Street World (`world_chunghau.js`, `chunghau_data.js`)**: Built from real OpenStreetMap road centerlines (`35 m` to `71 m` vertical climb) and 278 real Ho Man Tin building footprints (Oi Man Estate 愛民邨, Chun Man Court 俊民苑, MTR Ho Man Tin Station & ONMANTIN, PetroChina, Ho Man Tin Government Offices), plus the **No. 12 Hill Off-Road 4x4 Trail**.
- **Live Google Maps Street View Sync (`streetview_sync.js`)**: Zero-flicker double-buffered Street View (`PIP Live`, `50/50 Split-Screen`, and `Street View AR Backdrop`) plus optional 60 FPS Google Maps JS API key mode.
- **Google Photorealistic 3D Tiles (`photoreal_tiles.js`)**: Press `T` (or the `3D Tiles` button) to stream the real 3D Ho Man Tin from the Google Maps Platform **Map Tiles API** via [NASA-AMMOS/3DTilesRendererJS](https://github.com/NASA-AMMOS/3DTilesRendererJS). Modes: `OFF` → `HYBRID` (real city + game road) → `PHOTOREAL` (real city + gameplay objects only). Needs a key with *Map Tiles API* enabled (set in the `60fps Key` dialog). Tiles are visual only and auto height-calibrated to the physics road under the car.
- **Whole Chung Hau St. Time Ranking & HK Driving Discipline (`game.js`)**:
  - End-to-end ranked time trial (`S+` to `F`) across Chung Hau Street with persistent Hall of Fame leaderboard.
  - Penalties for hitting pedestrians (`-300 PTS / +10s`), hitting cyclists (`-250 PTS / +8s`), failing to stop before occupied HK zebra crossings (`-150 PTS / +5s`), rolling onto brick footpaths (`-80 PTS / +2.5s`), speed cameras (`-80 PTS / +2s`), and HK bus/taxi collisions.
  - Bonuses for courteous zebra crossing yields (`+50 PTS / -1.5s`), safe cyclist passes (`+30 PTS`), AWD touge drifts (`+40 PTS`), and No. 12 Hill 4x4 trail runs (`+120 PTS / -3s`).
- **Next-Gen GTA 6 Visuals & First-Person Street Brawler (`Q` + `P`)**:
  - Physical atmospheric `Sky` (Golden-Hour Kowloon Sunset, HK Neon Night, Clear Noon) + `UnrealBloomPass` HDR bloom, PBR wet-sheen reflective asphalt, chamfered `RoundedBoxGeometry` coachwork & 3D interior cockpit, overhanging Cantonese neon signs, and 4/6-wheeled HK taxis, minibuses, and KMB double-decker buses.
  - Press **`Q`** near red gangster turf rings to step out of your iCAR V27 into **First-Person On-Foot Mode** (`WASD` walk/sprint, mouse 360° look) and press **`P`** (or Left-Click) to throw 3-hit Jab/Cross/Uppercut punch combos at black-suit street gangsters for **`+250 PTS / +$500 Bounty (−3.0s Time Bonus)`**!

## Local Development & Cloudflare Deployment

```bash
# Run locally on http://localhost:8727
node server.js

# Deploy static assets to Cloudflare Workers with cf CLI
cf deploy .
```
