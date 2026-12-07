// streetview_sync.js — Double-Buffered Zero-Flicker Google Maps Street View Live Sync
export class GoogleStreetViewSync {
  constructor(options) {
    this.container = options.container;
    this.frameA = options.frameA;
    this.frameB = options.frameB;
    this.jsPanoDiv = options.jsPanoDiv;
    this.statusBadge = options.statusBadge;
    this.coordsLabel = options.coordsLabel;
    this.externalLink = options.externalLink;

    this.activeSlot = 'A'; // 'A' or 'B'
    this.isLoadingNext = false;
    this.lastSyncedLat = 0;
    this.lastSyncedLon = 0;
    this.lastSyncedHeading = 0;
    this.lastSyncTime = 0;

    // Modes: 'pip' | 'split' | 'ar_backdrop' | 'hidden'
    this.viewMode = 'pip';
    this.autoSync = true;

    // Optional Official Google Maps JS API StreetViewPanorama
    this.apiKey = localStorage.getItem('chunghau_gmap_key') || '';
    this.jsPano = null;
    this.jsService = null;
    this.lastJsPanoCheck = 0;

    if (this.apiKey) {
      this.initGoogleMapsJsApi(this.apiKey);
    }
  }

  buildSvEmbedUrl(lat, lon, headingDeg) {
    const h = Math.round(((headingDeg % 360) + 360) % 360);
    return `https://maps.google.com/maps?layer=c&cbll=${lat.toFixed(6)},${lon.toFixed(6)}&cbp=12,${h},0,0,2&output=svembed`;
  }

  buildExternalGoogleMapsUrl(lat, lon, headingDeg) {
    const h = Math.round(((headingDeg % 360) + 360) % 360);
    return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}&heading=${h}&pitch=0&fov=90`;
  }

  syncNow(lat, lon, headingDeg, force = false) {
    const now = performance.now();
    this.updateLabels(lat, lon, headingDeg);

    // If official Google Maps JS API StreetViewPanorama is active, update smoothly at high rate!
    if (this.jsPano) {
      this.jsPano.setPov({ heading: headingDeg, pitch: 1 });
      const distM = Math.hypot((lat - this.lastSyncedLat) * 110735, (lon - this.lastSyncedLon) * 102820);
      if (force || (distM > 14 && now - this.lastJsPanoCheck > 450)) {
        this.lastJsPanoCheck = now;
        this.lastSyncedLat = lat;
        this.lastSyncedLon = lon;
        this.jsPano.setPosition({ lat, lng: lon });
      }
      return;
    }

    if (this.viewMode === 'hidden') return;
    if (!force && !this.autoSync) return;
    if (this.isLoadingNext && !force) return;

    const distMeters = Math.hypot(
      (lat - this.lastSyncedLat) * 110735,
      (lon - this.lastSyncedLon) * 102820
    );
    const angleDiff = Math.abs((((headingDeg - this.lastSyncedHeading) % 360) + 540) % 360 - 180);

    // Smart cadence: cross-fade new Google Street View pano every ~34m of driving or >60 deg turn when cruising slowly
    const elapsed = now - this.lastSyncTime;
    const shouldUpdate =
      force ||
      this.lastSyncTime === 0 ||
      (distMeters >= 34 && elapsed >= 2900) ||
      (angleDiff >= 62 && elapsed >= 3400);

    if (!shouldUpdate) return;

    this.isLoadingNext = true;
    this.lastSyncedLat = lat;
    this.lastSyncedLon = lon;
    this.lastSyncedHeading = headingDeg;
    this.lastSyncTime = now;

    const url = this.buildSvEmbedUrl(lat, lon, headingDeg);
    const nextFrame = this.activeSlot === 'A' ? this.frameB : this.frameA;
    const currFrame = this.activeSlot === 'A' ? this.frameA : this.frameB;

    if (this.statusBadge) {
      this.statusBadge.textContent = 'G-MAP LIVE SYNCING...';
    }

    const onLoaded = () => {
      nextFrame.removeEventListener('load', onLoaded);
      // Let Street View WebGL tiles paint inside iframe for 380ms before smooth cross-fade
      setTimeout(() => {
        nextFrame.style.opacity = '1';
        nextFrame.style.zIndex = '2';
        currFrame.style.opacity = '0';
        currFrame.style.zIndex = '1';
        this.activeSlot = this.activeSlot === 'A' ? 'B' : 'A';
        this.isLoadingNext = false;
        if (this.statusBadge) {
          this.statusBadge.textContent = 'GOOGLE STREET VIEW · LIVE';
        }
      }, 380);
    };

    nextFrame.addEventListener('load', onLoaded);
    nextFrame.src = url;

    // Safety fallback timeout in case onload is delayed
    setTimeout(() => {
      if (this.isLoadingNext) {
        this.isLoadingNext = false;
        if (this.statusBadge) {
          this.statusBadge.textContent = 'GOOGLE STREET VIEW · LIVE';
        }
      }
    }, 5000);
  }

  updateLabels(lat, lon, headingDeg) {
    const h = Math.round(((headingDeg % 360) + 360) % 360);
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const cardinal = dirs[Math.round(h / 45) % 8];
    if (this.coordsLabel) {
      this.coordsLabel.textContent = `${lat.toFixed(5)}°N, ${lon.toFixed(5)}°E · ${h}° ${cardinal}`;
    }
    if (this.externalLink) {
      this.externalLink.href = this.buildExternalGoogleMapsUrl(lat, lon, headingDeg);
    }
  }

  setViewMode(mode) {
    this.viewMode = mode;
    document.body.dataset.svMode = mode;
  }

  cycleViewMode() {
    const order = ['pip', 'split', 'ar_backdrop', 'hidden'];
    const next = order[(order.indexOf(this.viewMode) + 1) % order.length];
    this.setViewMode(next);
    return next;
  }

  initGoogleMapsJsApi(key) {
    if (!key || !key.trim()) {
      localStorage.removeItem('chunghau_gmap_key');
      this.apiKey = '';
      this.jsPano = null;
      if (this.jsPanoDiv) this.jsPanoDiv.style.display = 'none';
      return;
    }
    this.apiKey = key.trim();
    localStorage.setItem('chunghau_gmap_key', this.apiKey);

    const mountPano = () => {
      if (!window.google || !window.google.maps) return;
      this.jsPanoDiv.style.display = 'block';
      this.frameA.style.display = 'none';
      this.frameB.style.display = 'none';
      this.jsPano = new window.google.maps.StreetViewPanorama(this.jsPanoDiv, {
        position: { lat: this.lastSyncedLat || 22.31179, lng: this.lastSyncedLon || 114.18284 },
        pov: { heading: this.lastSyncedHeading || 195, pitch: 1 },
        zoom: 1,
        disableDefaultUI: true,
        linksControl: false,
        panControl: false,
        enableCloseButton: false,
        showRoadLabels: true,
        motionTracking: false
      });
      if (this.statusBadge) {
        this.statusBadge.textContent = 'G-MAPS JS API · 60FPS LIVE';
      }
    };

    if (window.google && window.google.maps) {
      mountPano();
      return;
    }

    const existing = document.getElementById('gmaps-js-sdk');
    if (existing) existing.remove();
    const script = document.createElement('script');
    script.id = 'gmaps-js-sdk';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(this.apiKey)}`;
    script.async = true;
    script.onload = mountPano;
    document.head.appendChild(script);
  }
}
