// ══════════════════════════════════════════════════════════════
// FloodSense AI v7.0 — Ultimate Disaster Intelligence Platform
// ══════════════════════════════════════════════════════════════

// ──────── MAP INIT ────────
const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([20.5937, 78.9629], 5);
const geocoder = L.Control.geocoder({ defaultMarkGeocode: false, placeholder: "Search area..." })
    .on('markgeocode', function(e) {
        map.fitBounds(L.polygon([e.geocode.bbox.getSouthEast(), e.geocode.bbox.getNorthEast(), e.geocode.bbox.getNorthWest(), e.geocode.bbox.getSouthWest()]).getBounds());
        updateLocation(e.geocode.center);
    }).addTo(map);

const darkLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19 });
const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { 
    maxZoom: 19, attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community' 
});

darkLayer.addTo(map);

const satelliteToggle = document.getElementById('toggle-satellite');
satelliteToggle.onchange = () => {
    if (satelliteToggle.checked) {
        map.removeLayer(darkLayer);
        satelliteLayer.addTo(map);
    } else {
        map.removeLayer(satelliteLayer);
        darkLayer.addTo(map);
    }
};

const userIcon = L.divIcon({ className: 'custom-div-icon', html: "<div style='background:#00e5ff;width:14px;height:14px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 12px #00e5ff'></div>", iconSize: [14, 14], iconAnchor: [7, 7] });
const safeIcon = L.divIcon({ className: 'custom-div-icon', html: "<div style='background:#4caf50;width:10px;height:10px;border-radius:50%;border:2px solid #fff;'></div>", iconSize: [10, 10], iconAnchor: [5, 5] });

let marker = null, radiusCircle = null, shelterMarkers = [], lastAnalysisData = null;
let floodLayer = L.layerGroup().addTo(map);
let riskLayers = L.layerGroup().addTo(map);
let featureLayers = L.layerGroup().addTo(map); // For feature-specific map overlays
let rainLayer = L.layerGroup().addTo(map); // For autonomous rain flow visualization

// Radar
const mapContainer = document.getElementById('map');
const radar = document.createElement('div');
radar.className = 'radar-sweep';
mapContainer.appendChild(radar);

// ──────── NAVIGATION SYSTEM ────────

const CATEGORY_TABS = {
    command: [
        { id: 'map-tab', label: 'Map', icon: 'map' },
        { id: 'hydro-tab', label: 'Hydro-Outlook', icon: 'calendar-days' },
        { id: 'twin-tab', label: 'Digital Twin', icon: 'waves' },
        { id: 'prediction-tab', label: 'Prediction AI', icon: 'trending-up' },
        { id: 'hyperlocal-tab', label: 'Hyperlocal', icon: 'grid-3x3' },
        { id: 'drone-tab', label: 'Drones', icon: 'plane' },
        { id: 'disaster-tab', label: 'Multi-Threat', icon: 'layers' },
        { id: 'satellite-intel-tab', label: 'Satellite AI', icon: 'satellite' },
        { id: 'compare-tab', label: 'Compare', icon: 'split' },
    ],
    rescue: [
        { id: 'rescue-tab', label: 'Detection', icon: 'scan-eye' },
        { id: 'decision-tab', label: 'AI Decisions', icon: 'zap' },
        { id: 'autosos-tab', label: 'Auto SOS', icon: 'rfid' },
        { id: 'drone-supply-tab', label: 'AG-Supply', icon: 'box' },
        { id: 'voice-tab', label: 'Voice AI', icon: 'volume-2' },
        { id: 'mesh-tab', label: 'Mesh Net', icon: 'rss' },
        { id: 'rescue-optimize-tab', label: 'Units', icon: 'users' },
    ],
    admin: [
        { id: 'admin-profile-tab', label: 'Profile', icon: 'user' },
        { id: 'admin-dashboard-tab', label: 'Dashboard', icon: 'activity' },
        { id: 'user-alerts-tab', label: 'Alerts', icon: 'megaphone' },
    ],
    intel: [
        { id: 'health-tab', label: 'Health', icon: 'heart-pulse' },
        { id: 'traffic-tab', label: 'Traffic', icon: 'navigation' },
        { id: 'behavior-tab', label: 'Behavior AI', icon: 'users-2' },
        { id: 'powerrisk-tab', label: 'Power Risk', icon: 'zap' },
        { id: 'infra-tab', label: 'Infra', icon: 'building-2' },
        { id: 'environ-tab', label: 'Environ', icon: 'leaf' },
    ],
    govern: [
        { id: 'blockchain-tab', label: 'Blockchain', icon: 'link-2' },
        { id: 'insurance-tab', label: 'Insurance', icon: 'file-check' },
        { id: 'policy-tab', label: 'Policy AI', icon: 'scroll' },
    ],
    community: [
        { id: 'broadcast-tab', label: 'Live Media', icon: 'radio' },
        { id: 'game-tab', label: 'Quiz', icon: 'gamepad-2' },
        { id: 'wearable-tab', label: 'Wearables', icon: 'watch' },
        { id: 'about-tab', label: 'About', icon: 'info' },
    ],
};

let currentCategory = 'command';
let currentTab = 'map-tab';

const catBtns = document.querySelectorAll('.cat-btn');
const subNav = document.getElementById('sub-nav');
const allTabs = document.querySelectorAll('.tab-content');

function switchCategory(cat) {
    currentCategory = cat;
    catBtns.forEach(b => { b.classList.toggle('active', b.dataset.category === cat); });
    renderSubNav(cat);
    const firstTab = CATEGORY_TABS[cat][0].id;
    switchTab(firstTab);
}

function renderSubNav(cat) {
    const tabs = CATEGORY_TABS[cat];
    subNav.innerHTML = tabs.map(t =>
        `<button class="sub-tab${t.id === currentTab ? ' active' : ''}" data-tab="${t.id}"><i data-lucide="${t.icon}"></i>${t.label}</button>`
    ).join('');
    lucide.createIcons({ nodes: subNav.querySelectorAll('[data-lucide]') });
    subNav.querySelectorAll('.sub-tab').forEach(btn => {
        btn.onclick = () => switchTab(btn.dataset.tab);
    });
}

function switchTab(tabId) {
    currentTab = tabId;
    allTabs.forEach(t => t.classList.remove('active'));
    const target = document.getElementById(tabId);
    if (target) target.classList.add('active');
    subNav.querySelectorAll('.sub-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    featureLayers.clearLayers();
    lucide.createIcons();

    if (tabId === 'broadcast-tab') renderBroadcasts();
}

catBtns.forEach(btn => { btn.onclick = () => switchCategory(btn.dataset.category); });

// Init
renderSubNav('command');

// ──────── UI ELEMENTS ────────
const safeGet = (id) => document.getElementById(id);
const radiusSlider = safeGet('radius-slider');
const radiusVal = safeGet('radius-val');
const findSafeBtn = safeGet('find-safe-btn');
const resultsArea = safeGet('data-explorer');
const placeholder = document.querySelector('.placeholder-text');
const floodToggle = safeGet('toggle-flood');
const downloadBtn = safeGet('download-report');
const micBtn = safeGet('mic-btn');
const locateBtn = safeGet('locate-btn');
const liveGpsBtn = safeGet('live-gps-btn');
const areaLabel = safeGet('area-label');
const forecastTimeline = safeGet('forecast-timeline');
const countHospitals = safeGet('count-hospitals');
const countShelters = safeGet('count-shelters');
const countSchools = safeGet('count-schools');

// ──────── LOCATION HANDLING ────────

let watchId = null;
let isLiveTracking = false;

locateBtn.onclick = () => {
    placeholder.innerText = "LOCATING GUARDIAN SIGNAL...";
    map.locate({ setView: true, maxZoom: 13 });
};

liveGpsBtn.onclick = () => {
    isLiveTracking = !isLiveTracking;
    liveGpsBtn.classList.toggle('active', isLiveTracking);
    
    if (isLiveTracking) {
        placeholder.innerText = "LIVE TRACKING ACTIVE";
        watchId = navigator.geolocation.watchPosition(
            (pos) => {
                const latlng = L.latLng(pos.coords.latitude, pos.coords.longitude);
                updateLocation(latlng);
                map.setView(latlng, map.getZoom());
                liveGpsBtn.innerHTML = '<i data-lucide="navigation" class="pulse-icon"></i>';
                lucide.createIcons();
            },
            (err) => {
                console.error("GPS Error:", err);
                isLiveTracking = false;
                liveGpsBtn.classList.remove('active');
                alert("Live tracking failed. Check GPS permissions.");
            },
            { enableHighAccuracy: true }
        );
    } else {
        if (watchId) navigator.geolocation.clearWatch(watchId);
        placeholder.innerText = "LIVE TRACKING DISABLED";
        liveGpsBtn.innerHTML = '<i data-lucide="navigation"></i>';
        lucide.createIcons();
    }
};

map.on('locationfound', (e) => { updateLocation(e.latlng); });
map.on('locationerror', () => { alert("Location access denied."); });
map.on('click', (e) => { updateLocation(e.latlng); });

// AUTO-DETECT LOCATION ON PAGE LOAD
setTimeout(() => {
    if (placeholder) placeholder.innerText = "AUTO-LOCATING SIGNAL...";
    map.locate({ setView: true, maxZoom: 13 });
}, 500);

function updateLocation(latlng) {
    if (marker) map.removeLayer(marker);
    if (radiusCircle) map.removeLayer(radiusCircle);
    marker = L.marker(latlng, { icon: userIcon }).addTo(map);
    radiusCircle = L.circle(latlng, {
        radius: radiusSlider.value * 1000, color: '#00e5ff', fillColor: '#00e5ff', fillOpacity: 0.08, weight: 1
    }).addTo(map);
    if (placeholder) placeholder.innerText = `READY FOR TELEMETRY SCAN`;
    fetchFloodZones(latlng.lat, latlng.lng);
    renderRainFlow(latlng.lat, latlng.lng);
}

async function fetchFloodZones(lat, lon) {
    floodLayer.clearLayers();
    if (!floodToggle.checked) return;
    try {
        const res = await fetch(`/live-flood-zones?lat=${lat}&lon=${lon}`);
        const data = await res.json();
        L.geoJSON(data, { style: { color: '#ff3d71', weight: 2, fillOpacity: 0.25 } }).addTo(floodLayer);
    } catch (e) { console.error("Overlay Error:", e); }
}

floodToggle.onchange = () => { if (marker) { fetchFloodZones(marker.getLatLng().lat, marker.getLatLng().lng); renderRainFlow(marker.getLatLng().lat, marker.getLatLng().lng); } };

// ──────── AUTONOMOUS SCAN & RAIN FLOW ────────
function renderRainFlow(centerLat, centerLon) {
    rainLayer.clearLayers();
    if (!floodToggle.checked) return;
    
    // Simulate multiple rain flow clusters around the selected area
    for (let i = 0; i < 5; i++) {
        const latOffset = (Math.random() - 0.5) * 0.1;
        const lonOffset = (Math.random() - 0.5) * 0.1;
        const radius = Math.random() * 2000 + 1000; // Between 1km and 3km
        const intensity = Math.random();
        
        const className = intensity > 0.7 ? 'rain-pulse-heavy' : intensity > 0.4 ? 'rain-pulse-moderate' : 'rain-pulse-light';
        const color = intensity > 0.7 ? '#8b5cf6' : intensity > 0.4 ? '#3b82f6' : '#0ea5e9';
        
        L.circle([centerLat + latOffset, centerLon + lonOffset], {
            radius: radius,
            color: color,
            fillColor: color,
            fillOpacity: 0.2,
            weight: 1,
            className: className
        }).addTo(rainLayer);
    }
}

// ──────── AUTONOMOUS GLOBAL THREAT SCAN ────────
let hasTriggeredGlobalAlarm = false;

async function scanGlobalThreats() {
    if (hasTriggeredGlobalAlarm) return;
    try {
        const res = await fetch('/api/auto-grid-analysis');
        const data = await res.json();
        
        const criticalGrid = data.grids.find(g => g.risk_level === "High Flood Risk");
        if (criticalGrid) {
            hasTriggeredGlobalAlarm = true;
            
            // Trigger UI Alarm
            const alarmOverlay = document.getElementById('global-alarm-overlay');
            if (alarmOverlay) {
                alarmOverlay.classList.add('active');
                document.getElementById('alarm-reason').innerText = criticalGrid.reason.toUpperCase();
                document.getElementById('alarm-lat').innerText = `LAT: ${criticalGrid.lat.toFixed(6)}`;
                document.getElementById('alarm-lon').innerText = `LON: ${criticalGrid.lon.toFixed(6)}`;
                
                if ('speechSynthesis' in window) {
                    const utterance = new SpeechSynthesisUtterance("Critical Override. Flood pattern detected. Redirecting surveillance.");
                    speechSynthesis.speak(utterance);
                }
            }
            
            // Auto-pan map and deploy telemetry ring
            const targetLatLng = L.latLng(criticalGrid.lat, criticalGrid.lon);
            map.flyTo(targetLatLng, 14, { animate: true, duration: 2.0 });
            setTimeout(() => { updateLocation(targetLatLng); }, 2000);
        }
    } catch (e) {
        console.error("Global Threat Scan Failed:", e);
    }
}

if (document.getElementById('dismiss-alarm')) {
    document.getElementById('dismiss-alarm').onclick = () => {
        document.getElementById('global-alarm-overlay').classList.remove('active');
        // Wait 2 minutes before allowing another global alarm to avoid endless strobing
        setTimeout(() => { hasTriggeredGlobalAlarm = false; }, 120000);
    };
}

function startAutonomousScan() {
    setInterval(() => {
        // Poll for global emerging threats anywhere on the map
        scanGlobalThreats();

        // Continue tracking and updating the current telemetry ring
        if (marker) {
            const { lat, lng } = marker.getLatLng();
            fetchFloodZones(lat, lng);
            renderRainFlow(lat, lng);
            if (placeholder && !placeholder.innerText.includes('TELEMETRY') && !placeholder.innerText.includes('VOICE')) {
                const oldText = placeholder.innerText;
                placeholder.innerText = 'AUTO-UPDATE: REFRESHING RADARS...';
                setTimeout(() => { if (placeholder) placeholder.innerText = oldText; }, 1500);
            }
        }
    }, 15000); // Auto-scan every 15 seconds
}

// Start immediately
startAutonomousScan();

radiusSlider.oninput = function() {
    radiusVal.innerText = `${this.value} km`;
    if (radiusCircle) radiusCircle.setRadius(this.value * 1000);
};

// ──────── VOICE SEARCH ────────
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';
    micBtn.onclick = () => { recognition.start(); micBtn.classList.add('mic-active'); };
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        micBtn.classList.remove('mic-active');
        placeholder.innerText = `VOICE: ${transcript.toUpperCase()}`;
        geocoder.options.geocoder.geocode(transcript, (results) => {
            if (results && results.length > 0) {
                map.setView(results[0].center, 13);
                updateLocation(results[0].center);
                setTimeout(() => findSafeBtn.click(), 800);
            } else { placeholder.innerText = "LOCATION NOT FOUND"; }
        });
    };
    recognition.onerror = () => micBtn.classList.remove('mic-active');
    recognition.onend = () => micBtn.classList.remove('mic-active');
}

// ──────── SOS PROTOCOL ────────
const sosOverlay = safeGet('sos-overlay');
const cancelSosBtn = safeGet('cancel-sos');
const sosBtn = safeGet('sos-trigger');

if (sosBtn && sosOverlay) {
    sosBtn.onclick = async () => {
        if (!marker) { alert("Select a location first on the map."); return; }
        const pos = marker.getLatLng();
        const latEl = safeGet('sos-lat');
        const lonEl = safeGet('sos-lon');
        const beaconEl = safeGet('beacon-id');

        if (latEl) latEl.innerText = `LAT: ${pos.lat.toFixed(6)}`;
        if (lonEl) lonEl.innerText = `LON: ${pos.lng.toFixed(6)}`;
        if (beaconEl) beaconEl.innerText = "SYNCHRONIZING BEACON...";
        
        sosOverlay.classList.add('active');
        
        try {
            const res = await fetch('/sos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lat: pos.lat, lon: pos.lng }) });
            const result = await res.json();
            if (result.beacon_id && beaconEl) beaconEl.innerText = result.beacon_id;
        } catch (e) { 
            // Fallback for offline mode or server errors
            const mockId = 'FS-' + Math.random().toString(36).substr(2, 9).toUpperCase();
            if (beaconEl) beaconEl.innerText = mockId;
        }
    };
}

if (cancelSosBtn && sosOverlay) {
    cancelSosBtn.onclick = () => { sosOverlay.classList.remove('active'); };
}

// ──────── GUARDIAN SCAN (Original) ────────
findSafeBtn.onclick = async function() {
    if (!marker) { alert("Select a location first."); return; }
    const { lat, lng } = marker.getLatLng();
    const radius = radiusCircle.getRadius() / 1000;
    placeholder.innerText = "ORACLE_LINK: PROJECTING HAZARD...";
    radar.style.display = 'block';
    shelterMarkers.forEach(m => map.removeLayer(m));
    shelterMarkers = [];
    try {
        const res = await fetch(`/analyze-flood?lat=${lat}&lon=${lng}&radius=${radius}`);
        const data = await res.json();
        lastAnalysisData = data;
        radar.style.display = 'none';
        areaLabel.innerText = data.location.name;
        updateRiskTheme(data.risk_profile.status);
        renderZenithLayers(data.location.lat, data.location.lon, radius);
        countHospitals.innerText = data.inventory.hospitals;
        countShelters.innerText = data.inventory.shelters;
        countSchools.innerText = data.inventory.schools;
        renderForecast(data.forecast);
        resultsArea.innerHTML = `
            <div class="telemetry-panel">
                <div class="telemetry-row"><span class="telemetry-label">AREA:</span><span>${data.location.name}</span></div>
                <div class="telemetry-row"><span class="telemetry-label">TEMP:</span><span>${data.climate.temperature_c}°C</span></div>
                <div class="telemetry-row"><span class="telemetry-label">SPEED:</span><span>${data.climate.velocity_kms} km/s</span></div>
                <div class="telemetry-row"><span class="telemetry-label">RISK:</span><span>${data.climate.risk_score}%</span></div>
            </div>
            <div id="shelter-list" style="margin-top:0.75rem"></div>`;
        const list = document.getElementById('shelter-list');
        data.safe_zones.forEach(zone => {
            const m = L.marker([zone.lat, zone.lon], { icon: safeIcon }).bindPopup(`<b>${zone.name}</b><br>${zone.type}`).addTo(map);
            shelterMarkers.push(m);
            const card = document.createElement('div');
            card.className = 'shelter-card';
            card.innerHTML = `<span class="score-badge">${zone.score}%</span><h3>${zone.name}</h3><p>${zone.distance_km} km | ${zone.type}</p>`;
            list.appendChild(card);
        });
        lucide.createIcons();
    } catch (err) {
        radar.style.display = 'none';
        resultsArea.innerHTML = '<p style="color:var(--danger)">TELEMETRY LINK FAILED</p>';
    }
};

function renderZenithLayers(lat, lon, radius) {
    riskLayers.clearLayers();
    L.circle([lat, lon], { radius: radius * 300, color: '#ff3d71', fillColor: '#ff3d71', fillOpacity: 0.35 }).addTo(riskLayers);
    L.circle([lat, lon], { radius: radius * 600, color: '#ffcc00', fillColor: '#ffcc00', fillOpacity: 0.15 }).addTo(riskLayers);
    L.circle([lat, lon], { radius: radius * 1000, color: '#00ff88', fillColor: '#00ff88', fillOpacity: 0.08 }).addTo(riskLayers);
}

function updateRiskTheme(status) {
    const badge = document.getElementById('global-status');
    if (status === 'CRITICAL') { badge.innerHTML = '<span class="status-dot" style="background:var(--critical);box-shadow:0 0 8px var(--critical)"></span> CRITICAL ALERT'; badge.style.color = 'var(--critical)'; badge.style.background = 'rgba(255,61,113,0.1)'; badge.style.borderColor = 'rgba(255,61,113,0.2)'; }
    else if (status === 'WARNING') { badge.innerHTML = '<span class="status-dot" style="background:var(--warning);box-shadow:0 0 8px var(--warning)"></span> WARNING ACTIVE'; badge.style.color = 'var(--warning)'; badge.style.background = 'rgba(255,204,0,0.1)'; badge.style.borderColor = 'rgba(255,204,0,0.2)'; }
    else { badge.innerHTML = '<span class="status-dot"></span> SYSTEM SECURE'; badge.style.color = 'var(--safe)'; badge.style.background = 'rgba(0,255,136,0.06)'; badge.style.borderColor = 'rgba(0,255,136,0.15)'; }
}

function renderForecast(forecast) {
    forecastTimeline.innerHTML = '';
    forecast.forEach(item => {
        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `<span class="forecast-day">DAY +${item.day}</span><span class="forecast-risk">${item.risk}%</span><span class="forecast-trend" style="color:${item.trend === 'Rising' ? 'var(--critical)' : 'var(--safe)'}">${item.trend}</span>`;
        forecastTimeline.appendChild(card);
    });
}

downloadBtn.onclick = () => {
    if (!lastAnalysisData) return alert("Run analysis first");
    const blob = new Blob([JSON.stringify(lastAnalysisData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `floodguard_v6_report_${Date.now()}.json`;
    a.click();
};

// ══════════════════════════════════════════════════════════════
// FEATURE 1: AI DIGITAL TWIN
// ══════════════════════════════════════════════════════════════

const damSlider = document.getElementById('dam-slider');
const rainSlider = document.getElementById('rain-slider');
const damVal = document.getElementById('dam-val');
const rainVal = document.getElementById('rain-val');
const twinResults = document.getElementById('twin-results');

damSlider.oninput = function() { damVal.innerText = this.value + '%'; };
rainSlider.oninput = function() { rainVal.innerText = this.value + 'mm'; };

document.getElementById('simulate-twin').onclick = async () => {
    const river = document.getElementById('twin-river').value;
    twinResults.innerHTML = '<div class="placeholder-text">SIMULATING RIVER DYNAMICS...</div>';
    try {
        const res = await fetch(`/api/digital-twin?river=${river}&dam_release=${damSlider.value}&rainfall=${rainSlider.value}`);
        const d = await res.json();
        const probColor = d.simulation.flood_probability_pct > 65 ? 'var(--critical)' : d.simulation.flood_probability_pct > 35 ? 'var(--warning)' : 'var(--safe)';
        let html = `
            <div style="text-align:center;margin-bottom:0.75rem">
                <div style="font-size:0.65rem;color:var(--text-muted);text-transform:uppercase">Flood Probability</div>
                <div style="font-size:2rem;font-weight:800;color:${probColor};font-family:var(--font-mono)">${d.simulation.flood_probability_pct}%</div>
                <div style="font-size:0.7rem;color:var(--text-muted)">${d.river.name} • Flow: ${d.simulation.current_flow_cumecs} cumecs</div>
            </div>
            <div class="risk-meter"><div class="risk-fill" style="width:${d.simulation.flood_probability_pct}%;background:${probColor}"></div></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.35rem;margin:0.75rem 0">
                <div class="env-chip"><div class="val" style="color:var(--primary)">${d.simulation.current_water_level_m}m</div><small>Water Level</small></div>
                <div class="env-chip"><div class="val" style="color:var(--oracle)">${d.impact.affected_area_sqkm}</div><small>Area km²</small></div>
            </div>`;
        if (d.impact.evacuation_recommended) {
            html += `<div class="alert-box danger" style="margin-bottom:0.5rem"><i data-lucide="alert-triangle"></i><span>Evacuation Recommended! ~${d.impact.estimated_affected_population.toLocaleString()} people at risk</span></div>`;
        }
        html += `<div class="env-section"><h4>Timeline Projection</h4>`;
        d.timeline.forEach(t => {
            const tc = t.status === 'DANGER' ? 'var(--critical)' : t.status === 'WARNING' ? 'var(--warning)' : 'var(--safe)';
            html += `<div class="crop-bar"><span class="crop-name">+${t.hour}h</span><div class="crop-bar-track"><div class="crop-bar-fill" style="width:${(t.water_level_m / 10) * 100}%;background:${tc}"></div></div><span class="crop-val" style="color:${tc}">${t.water_level_m}m</span></div>`;
        });
        html += `</div>`;
        html += `<div class="env-section"><h4>Dam Status</h4>`;
        d.dam_status.forEach(dam => {
            html += `<div class="feature-card" style="margin-bottom:0.3rem"><div class="card-title" style="font-size:0.75rem">${dam.name}</div><div class="card-body">Gate: ${dam.gate_open_pct}% | Reservoir: ${dam.reservoir_level_pct}%</div></div>`;
        });
        html += `</div>`;
        twinResults.innerHTML = html;
        lucide.createIcons();
    } catch (e) { twinResults.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SIMULATION FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 2: HYPERLOCAL FORECAST
// ══════════════════════════════════════════════════════════════

document.getElementById('run-hyperlocal').onclick = async () => {
    if (!marker) { alert("Select a location first."); return; }
    const { lat, lng } = marker.getLatLng();
    const grid = document.getElementById('hyperlocal-grid');
    grid.innerHTML = '<div class="placeholder-text">SCANNING STREET-LEVEL DATA...</div>';

    try {
        const res = await fetch(`/api/hyperlocal?lat=${lat}&lon=${lng}&grid_size=5`);
        const d = await res.json();

        // Update weather
        const mw = d.micro_weather;
        const chips = document.querySelectorAll('#micro-weather .weather-chip span');
        if (chips.length >= 4) {
            chips[0].innerText = mw.humidity_pct + '%';
            chips[1].innerText = mw.wind_speed_kmh + ' km/h';
            chips[2].innerText = mw.rainfall_intensity;
            chips[3].innerText = mw.pressure_hpa + ' hPa';
        }

        document.getElementById('hl-cells').innerText = d.total_cells;
        document.getElementById('hl-danger').innerText = d.high_risk_cells;
        document.getElementById('hl-avg').innerText = d.avg_risk + '%';

        // Map overlay
        featureLayers.clearLayers();
        d.grid.forEach(cell => {
            const color = cell.risk_score > 70 ? '#ff3d71' : cell.risk_score > 40 ? '#ffcc00' : '#00ff88';
            L.rectangle([[cell.lat - 0.001, cell.lon - 0.001], [cell.lat + 0.001, cell.lon + 0.001]], {
                color: color, weight: 1, fillColor: color, fillOpacity: 0.3
            }).bindPopup(`<b>Risk: ${cell.risk_score}%</b><br>Drainage: ${cell.drainage_status}<br>Elevation: ${cell.elevation_m}m`).addTo(featureLayers);
        });

        let html = '';
        const highRisk = d.grid.filter(c => c.risk_score > 70).sort((a, b) => b.risk_score - a.risk_score);
        highRisk.forEach(cell => {
            html += `<div class="feature-card"><div class="card-header"><span class="card-title" style="color:var(--critical)">Risk ${cell.risk_score}%</span><span class="priority-badge priority-critical">${cell.drainage_status}</span></div><div class="card-body">Elev: ${cell.elevation_m}m | Rain: ${cell.rainfall_mm}mm | Waterlog: ${cell.waterlog_depth_cm}cm</div></div>`;
        });
        if (html === '') html = '<div class="placeholder-text" style="color:var(--safe)">No high-risk cells detected ✓</div>';
        grid.innerHTML = html;
    } catch (e) { grid.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SCAN FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 3: DRONE SWARM
// ══════════════════════════════════════════════════════════════

document.getElementById('refresh-drones').onclick = async () => {
    const list = document.getElementById('drone-list');
    list.innerHTML = '<div class="placeholder-text">SYNCING GARUDA SWARM...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/drone-status?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('dr-active').innerText = d.active + '/' + d.total_drones;
        document.getElementById('dr-victims').innerText = d.total_victims_detected;
        document.getElementById('dr-spread').innerText = d.total_water_spread_sqkm;

        featureLayers.clearLayers();
        let html = '';
        d.drones.forEach(drone => {
            const isActive = drone.status === 'Active';
            const batColor = drone.battery_pct > 50 ? 'var(--safe)' : drone.battery_pct > 20 ? 'var(--warning)' : 'var(--critical)';

            if (isActive) {
                L.circleMarker([drone.lat, drone.lon], { radius: 6, color: '#a855f7', fillColor: '#a855f7', fillOpacity: 0.8 })
                    .bindPopup(`<b>${drone.id}</b><br>Alt: ${drone.altitude_m}m<br>Victims: ${drone.victims_detected}`).addTo(featureLayers);
            }

            html += `<div class="drone-card">
                <div class="drone-avatar ${isActive ? 'active' : 'inactive'}">${drone.camera === 'Thermal' ? '🔥' : '📷'}</div>
                <div class="drone-info">
                    <div class="name">${drone.id} <span class="status-indicator ${isActive ? 'status-online' : drone.status === 'Charging' ? 'status-weak' : 'status-offline'}"></span></div>
                    <div class="meta"><span>${drone.altitude_m}m</span><span>${drone.speed_kmh} km/h</span><span>${drone.victims_detected} victims</span></div>
                </div>
                <div class="battery-bar"><div class="battery-fill" style="width:${drone.battery_pct}%;background:${batColor}"></div></div>
            </div>`;
        });
        list.innerHTML = html;
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SWARM OFFLINE</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 4: HUMAN DETECTION & RESCUE
// ══════════════════════════════════════════════════════════════

document.getElementById('scan-humans').onclick = async () => {
    const list = document.getElementById('detection-list');
    list.innerHTML = '<div class="placeholder-text">SCANNING FOR VICTIMS...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/human-detection?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('hd-total').innerText = d.total_detections;
        document.getElementById('hd-critical').innerText = d.critical;
        document.getElementById('hd-ndrf').innerText = d.ndrf_dispatched;

        featureLayers.clearLayers();
        let html = '';
        d.detections.forEach(det => {
            const pClass = det.urgency === 'Critical' ? 'priority-critical' : det.urgency === 'High' ? 'priority-high' : det.urgency === 'Medium' ? 'priority-medium' : 'priority-low';
            const mColor = det.urgency === 'Critical' ? '#ff3d71' : det.urgency === 'High' ? '#f59e0b' : '#00e5ff';
            const gMapsUrl = `https://www.google.com/maps?q=${det.lat},${det.lon}`;

            const m = L.circleMarker([det.lat, det.lon], { radius: 6, color: mColor, fillColor: mColor, fillOpacity: 0.9 })
                .bindPopup(`
                    <div class="popup-cyber">
                        <b>${det.type}</b><br>
                        Urgency: ${det.urgency}<br>
                        Depth: ${det.water_depth_m}m<br>
                        <a href="${gMapsUrl}" target="_blank" class="gmaps-link"><i data-lucide="external-link"></i> Open in Google Maps</a>
                    </div>
                `).addTo(featureLayers);

            const card = document.createElement('div');
            card.className = `feature-card clickable-card ${det.urgency === 'Critical' ? 'glow-critical' : ''}`;
            card.innerHTML = `
                <div class="card-header">
                    <span class="card-title">${det.type}</span>
                    <span class="priority-badge ${pClass}">${det.urgency}</span>
                </div>
                <div class="card-body">
                    ${det.id} • Conf: ${det.confidence_pct}% • Water: ${det.water_depth_m}m • ${det.time_detected}
                    ${det.needs_airlift ? ' • 🚁 Airlift' : ''}${det.needs_boat ? ' • 🚤 Boat' : ''}
                    <div style="margin-top:0.5rem">
                        <a href="${gMapsUrl}" target="_blank" class="gmaps-btn" onclick="event.stopPropagation()"><i data-lucide="map"></i> G-Maps</a>
                    </div>
                </div>`;
            
            card.onclick = () => {
                map.setView([det.lat, det.lon], 15);
                m.openPopup();
                document.querySelectorAll('.clickable-card').forEach(c => c.style.borderColor = 'var(--glass-border)');
                card.style.borderColor = mColor;
            };

            list.appendChild(card);
        });
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SCAN FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 5: VOICE ASSISTANT
// ══════════════════════════════════════════════════════════════

document.querySelectorAll('.voice-action-btn').forEach(btn => {
    btn.onclick = async () => {
        const lang = document.getElementById('voice-lang').value;
        const alertType = btn.dataset.alert;
        const output = document.getElementById('voice-output');
        output.innerHTML = '<div class="placeholder-text">GENERATING ALERT...</div>';

        try {
            const res = await fetch(`/api/voice-alert?lang=${lang}&alert_type=${alertType}`);
            const d = await res.json();

            output.innerHTML = `<div class="voice-message">
                <div class="lang-tag">${d.language} (${d.lang_code.toUpperCase()})</div>
                <div class="msg-text">${d.message}</div>
                <div class="channels">${d.delivery_channels.map(c => `<span class="channel-chip">${c}</span>`).join('')}</div>
            </div>`;

            // Try TTS
            if ('speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance(d.message);
                utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'ta' ? 'ta-IN' : lang === 'bn' ? 'bn-IN' : lang === 'te' ? 'te-IN' : lang === 'mr' ? 'mr-IN' : 'en-US';
                speechSynthesis.speak(utterance);
            }
        } catch (e) { output.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">VOICE SYSTEM ERROR</div>'; }
    };
});

// ══════════════════════════════════════════════════════════════
// FEATURE 6: MESH NETWORK
// ══════════════════════════════════════════════════════════════

const refreshMesh = safeGet('refresh-mesh');
if (refreshMesh) refreshMesh.onclick = async () => {
    const list = document.getElementById('mesh-list');
    list.innerHTML = '<div class="placeholder-text">SCANNING MESH TOPOLOGY...</div>';

    try {
        const res = await fetch('/api/mesh-network');
        const d = await res.json();

        document.getElementById('mesh-nodes').innerText = d.total_nodes;
        document.getElementById('mesh-online').innerText = d.online_nodes;
        document.getElementById('mesh-msgs').innerText = d.total_messages;

        let html = `<div class="alert-box info" style="margin-bottom:0.5rem"><i data-lucide="radio"></i><span>Coverage: ${d.coverage_radius_km} km | Broadcasts: ${d.emergency_broadcasts}</span></div>`;
        d.nodes.forEach(node => {
            const sClass = node.status === 'Online' ? 'status-online' : node.status === 'Weak' ? 'status-weak' : 'status-offline';
            html += `<div class="mesh-node"><span class="status-indicator ${sClass}"></span><span class="node-id">${node.id}</span><span class="node-type">${node.type}</span><span class="node-stats">${node.messages_relayed} msgs • ${node.signal_dbm} dBm</span></div>`;
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">MESH SCAN FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 7: BLOCKCHAIN RELIEF
// ══════════════════════════════════════════════════════════════

const loadBlockchain = safeGet('load-blockchain');
if (loadBlockchain) loadBlockchain.onclick = async () => {
    const list = document.getElementById('blockchain-list');
    list.innerHTML = '<div class="placeholder-text">LOADING CHAIN...</div>';

    try {
        const res = await fetch('/api/blockchain-relief');
        const d = await res.json();

        document.getElementById('bc-txns').innerText = d.total_transactions;
        document.getElementById('bc-funds').innerText = (d.total_funds_inr / 100000).toFixed(1);
        document.getElementById('bc-trust').innerText = d.transparency_score + '%';

        let html = `<div class="alert-box info" style="margin-bottom:0.5rem"><i data-lucide="check-circle"></i><span>Verified: ${d.verified_pct}% transparent delivery</span></div>`;
        d.transactions.forEach(tx => {
            const sClass = tx.status === 'Delivered' ? 'delivered' : tx.status === 'In Transit' ? 'transit' : tx.status === 'Verified' ? 'verified' : 'pending';
            html += `<div class="tx-card">
                <div class="tx-header"><span class="tx-hash">${tx.tx_hash}</span><span class="tx-status ${sClass}">${tx.status}</span></div>
                <div class="tx-body"><span>${tx.category}</span><span class="tx-amount">${tx.unit === 'INR' ? '₹' + tx.amount.toLocaleString() : tx.amount + ' ' + tx.unit}</span></div>
                <div style="font-size:0.6rem;color:var(--text-muted);margin-top:0.2rem">${tx.source} → ${tx.destination}</div>
            </div>`;
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">CHAIN ERROR</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 8: HEALTH RISK
// ══════════════════════════════════════════════════════════════

const predictHealth = safeGet('predict-health');
if (predictHealth) predictHealth.onclick = async () => {
    const list = document.getElementById('health-list');
    list.innerHTML = '<div class="placeholder-text">ANALYZING HEALTH DATA...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/health-risk?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('hr-level').innerText = d.alert_level;
        document.getElementById('hr-cases').innerText = d.total_predicted_cases;
        document.getElementById('hr-water').innerText = d.water_contamination_index + '%';

        let html = `<div class="env-grid" style="margin-bottom:0.5rem">
            <div class="env-chip"><div class="val" style="color:var(--critical)">${d.water_contamination_index}%</div><small>Contamination</small></div>
            <div class="env-chip"><div class="val" style="color:var(--warning)">${d.sanitation_score}%</div><small>Sanitation</small></div>
        </div>`;
        d.diseases.forEach(dis => {
            const color = dis.risk_pct > 60 ? 'var(--critical)' : dis.risk_pct > 35 ? 'var(--warning)' : 'var(--safe)';
            html += `<div class="disease-card">
                <div class="disease-header"><span class="disease-name">${dis.name}</span><span style="font-weight:800;color:${color};font-family:var(--font-mono)">${dis.risk_pct}%</span></div>
                <div class="risk-meter"><div class="risk-fill" style="width:${dis.risk_pct}%;background:${color}"></div></div>
                <div class="disease-meta"><span>~${dis.cases_predicted} cases</span><span>Peak: Day ${dis.peak_day}</span></div>
                <div style="font-size:0.63rem;color:var(--safe);margin-top:0.2rem">💡 ${dis.prevention}</div>
            </div>`;
        });
        list.innerHTML = html;
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">ANALYSIS FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 9: TRAFFIC & ROUTE AI
// ══════════════════════════════════════════════════════════════

const findRoutes = safeGet('find-routes');
if (findRoutes) findRoutes.onclick = async () => {
    const list = document.getElementById('traffic-list');
    list.innerHTML = '<div class="placeholder-text">MAPPING ROUTES...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/traffic-routes?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('tr-blocked').innerText = d.total_blocked;
        document.getElementById('tr-routes').innerText = d.evacuation_routes.length;

        featureLayers.clearLayers();

        // Show blocked roads on map
        d.blocked_roads.forEach(road => {
            L.circleMarker([road.lat, road.lon], { radius: 7, color: '#ff3d71', fillColor: '#ff3d71', fillOpacity: 0.8 })
                .bindPopup(`<b>${road.road_name}</b><br>${road.reason} - ${road.depth_cm}cm`).addTo(featureLayers);
        });

        // Show evacuation routes
        d.evacuation_routes.forEach(route => {
            const coords = route.waypoints.map(w => [w.lat, w.lon]);
            if (coords.length > 1) {
                L.polyline(coords, { color: route.route_id === d.recommended_route ? '#00e5ff' : '#00ff88', weight: 3, dashArray: '8,8' }).addTo(featureLayers);
            }
        });

        let html = '<div class="env-section"><h4>Safe Evacuation Routes</h4>';
        d.evacuation_routes.forEach(route => {
            const isRec = route.route_id === d.recommended_route;
            html += `<div class="route-card${isRec ? ' recommended' : ''}">
                <h4>${route.name} ${isRec ? '⭐ RECOMMENDED' : ''}</h4>
                <div class="route-meta"><span>📏 <strong>${route.distance_km} km</strong></span><span>⏱ <strong>${route.eta_min} min</strong></span><span>🛡 <strong>${route.safety_score}%</strong></span><span>🚗 ${route.congestion}</span></div>
            </div>`;
        });
        html += '</div><div class="env-section"><h4>Blocked Roads</h4>';
        d.blocked_roads.forEach(road => {
            html += `<div class="blocked-road"><span class="road-name">${road.road_name}</span><span class="road-reason">${road.reason} (${road.depth_cm}cm) • ${road.status}</span></div>`;
        });
        html += '</div>';
        list.innerHTML = html;
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">ROUTING FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 10: INFRASTRUCTURE SUGGESTIONS
// ══════════════════════════════════════════════════════════════

const getInfra = safeGet('get-infra');
if (getInfra) getInfra.onclick = async () => {
    const list = document.getElementById('infra-list');
    list.innerHTML = '<div class="placeholder-text">ANALYZING INFRASTRUCTURE...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/infrastructure?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('inf-vuln').innerText = d.flood_vulnerability_index + '%';
        document.getElementById('inf-cost').innerText = '₹' + d.total_cost_cr;
        document.getElementById('inf-impact').innerText = d.avg_impact + '%';

        let html = '';
        d.suggestions.forEach(s => {
            const pClass = s.priority === 'Critical' ? 'critical-priority' : s.priority === 'High' ? 'high-priority' : s.priority === 'Medium' ? 'medium-priority' : 'low-priority';
            const pBadge = s.priority === 'Critical' ? 'priority-critical' : s.priority === 'High' ? 'priority-high' : s.priority === 'Medium' ? 'priority-medium' : 'priority-low';
            html += `<div class="infra-card ${pClass}">
                <h4>${s.type} <span class="priority-badge ${pBadge}">${s.priority}</span></h4>
                <p>${s.description}</p>
                <div class="infra-meta"><span>💰 <strong>₹${s.cost_cr} Cr</strong></span><span>📈 Impact: <strong>${s.impact_score}%</strong></span><span>📅 ${s.timeline_months} months</span></div>
            </div>`;
        });
        list.innerHTML = html;
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">ANALYSIS FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 11: ENVIRONMENTAL MONITORING
// ══════════════════════════════════════════════════════════════

const scanEnviron = safeGet('scan-environ');
if (scanEnviron) scanEnviron.onclick = async () => {
    const results = document.getElementById('environ-results');
    results.innerHTML = '<div class="placeholder-text">SCANNING ENVIRONMENT...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/environment?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        const erosionColor = d.soil_erosion.index > 60 ? 'var(--critical)' : d.soil_erosion.index > 35 ? 'var(--warning)' : 'var(--safe)';
        let html = `
        <div class="env-section"><h4>Soil & Erosion</h4>
            <div class="env-grid">
                <div class="env-chip"><div class="val" style="color:${erosionColor}">${d.soil_erosion.index}%</div><small>Erosion Index</small></div>
                <div class="env-chip"><div class="val" style="color:var(--warning)">${d.soil_erosion.topsoil_loss_cm}cm</div><small>Topsoil Loss</small></div>
            </div>
        </div>
        <div class="env-section"><h4>Crop Damage (₹${d.total_crop_loss_cr} Cr total loss)</h4>`;
        d.crop_damage.forEach(c => {
            const cc = c.damage_pct > 60 ? 'var(--critical)' : c.damage_pct > 30 ? 'var(--warning)' : 'var(--safe)';
            html += `<div class="crop-bar"><span class="crop-name">${c.crop}</span><div class="crop-bar-track"><div class="crop-bar-fill" style="width:${c.damage_pct}%;background:${cc}"></div></div><span class="crop-val">${c.damage_pct}%</span></div>`;
        });
        html += `</div>
        <div class="env-section"><h4>Water Quality</h4>
            <div class="env-grid">
                <div class="env-chip"><div class="val" style="color:var(--primary)">${d.water_quality.ph}</div><small>pH Level</small></div>
                <div class="env-chip"><div class="val" style="color:var(--warning)">${d.water_quality.turbidity_ntu}</div><small>Turbidity NTU</small></div>
                <div class="env-chip"><div class="val" style="color:var(--safe)">${d.water_quality.dissolved_oxygen_mgl}</div><small>DO mg/L</small></div>
                <div class="env-chip"><div class="val" style="color:${d.water_quality.status === 'Poor' ? 'var(--critical)' : 'var(--warning)'}">${d.water_quality.status}</div><small>Status</small></div>
            </div>
        </div>
        <div class="env-section"><h4>Biodiversity</h4>
            <div class="env-grid">
                <div class="env-chip"><div class="val" style="color:var(--critical)">${d.biodiversity_impact.species_at_risk}</div><small>Species at Risk</small></div>
                <div class="env-chip"><div class="val" style="color:var(--warning)">${d.biodiversity_impact.habitat_loss_sqkm} km²</div><small>Habitat Loss</small></div>
            </div>
            <div style="font-size:0.68rem;color:var(--text-muted);margin-top:0.3rem">🌿 Recovery: ~${d.biodiversity_impact.recovery_months} months | Forest Damage: ${d.forest_damage_pct}%</div>
        </div>`;
        results.innerHTML = html;
    } catch (e) { results.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SCAN FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 12: INSURANCE CLAIMS
// ══════════════════════════════════════════════════════════════

const fileClaim = safeGet('file-claim');
if (fileClaim) fileClaim.onclick = async () => {
    const result = document.getElementById('claim-result');
    const type = document.getElementById('claim-type').value;
    result.innerHTML = '<div class="placeholder-text">PROCESSING CLAIM...</div>';

    try {
        const res = await fetch('/api/insurance-claim', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ damage_type: type })
        });
        const d = await res.json();

        result.innerHTML = `<div class="claim-result-card">
            <div class="claim-id">🔗 ${d.claim_id}</div>
            <div class="priority-badge priority-medium" style="display:block;text-align:center;margin-bottom:0.5rem">${d.status} — Satellite Verified ✓</div>
            <div class="claim-amount"><div class="label">Approved Payout</div><div class="value">₹${d.approved_payout_inr.toLocaleString()}</div></div>
            <div class="claim-details">
                <div class="claim-row"><span class="label">Damage Type</span><span class="value">${d.damage_type}</span></div>
                <div class="claim-row"><span class="label">Estimated Damage</span><span class="value">₹${d.estimated_damage_inr.toLocaleString()}</span></div>
                <div class="claim-row"><span class="label">Damage Score</span><span class="value">${d.damage_score}%</span></div>
                <div class="claim-row"><span class="label">Processing Time</span><span class="value">${d.processing_time_hours} hours</span></div>
            </div>
            <div style="margin-top:0.75rem"><div style="font-size:0.65rem;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.3rem">Required Documents</div>
                ${d.documents_required.map(doc => `<span class="channel-chip" style="margin:2px">${doc}</span>`).join('')}
            </div>
        </div>`;
    } catch (e) { result.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">CLAIM PROCESSING FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 13: GAMIFIED AWARENESS QUIZ
// ══════════════════════════════════════════════════════════════

let quizData = null, quizScore = 0, quizAnswered = 0, quizTimer = null;

const startQuiz = safeGet('start-quiz');
if (startQuiz) startQuiz.onclick = async () => {
    const area = document.getElementById('quiz-area');
    area.innerHTML = '<div class="placeholder-text">LOADING QUESTIONS...</div>';
    quizScore = 0;
    quizAnswered = 0;

    try {
        const res = await fetch('/api/quiz?count=5');
        quizData = await res.json();

        updateQuizScore();
        startQuizTimer(quizData.time_limit_sec);

        let html = '';
        quizData.questions.forEach((q, qi) => {
            html += `<div class="quiz-question" id="qq-${qi}">
                <div class="q-text">${qi + 1}. ${q.question}</div>
                ${q.options.map((o, oi) => `<button class="quiz-option" data-qi="${qi}" data-oi="${oi}" onclick="answerQuiz(${qi},${oi})">${o}</button>`).join('')}
                <div class="quiz-explanation" id="qe-${qi}">💡 ${q.explanation}</div>
            </div>`;
        });
        area.innerHTML = html;
    } catch (e) { area.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">QUIZ LOAD FAILED</div>'; }
};

window.answerQuiz = function(qi, oi) {
    const q = quizData.questions[qi];
    const btns = document.querySelectorAll(`[data-qi="${qi}"]`);
    btns.forEach((b, i) => {
        b.disabled = true;
        if (i === q.correct_index) b.classList.add('correct');
        if (i === oi && oi !== q.correct_index) b.classList.add('wrong');
    });
    document.getElementById(`qe-${qi}`).style.display = 'block';
    quizAnswered++;
    if (oi === q.correct_index) quizScore++;
    updateQuizScore();
};

function updateQuizScore() {
    document.getElementById('quiz-score').innerText = `Score: ${quizScore}/${quizAnswered}`;
}

function startQuizTimer(seconds) {
    if (quizTimer) clearInterval(quizTimer);
    let remaining = seconds;
    const el = document.getElementById('quiz-timer');
    quizTimer = setInterval(() => {
        remaining--;
        const min = Math.floor(remaining / 60);
        const sec = remaining % 60;
        el.innerText = `⏱ ${min}:${sec.toString().padStart(2, '0')}`;
        if (remaining <= 0) { clearInterval(quizTimer); el.innerText = '⏱ TIME UP'; el.style.color = 'var(--critical)'; }
    }, 1000);
}

// ══════════════════════════════════════════════════════════════
// FEATURE 14: WEARABLE DEVICES
// ══════════════════════════════════════════════════════════════

const refreshWearables = safeGet('refresh-wearables');
if (refreshWearables) refreshWearables.onclick = async () => {
    const list = document.getElementById('wearable-list');
    list.innerHTML = '<div class="placeholder-text">SYNCING DEVICES...</div>';

    try {
        const res = await fetch('/api/wearable-status');
        const d = await res.json();

        document.getElementById('wb-total').innerText = d.total_devices;
        document.getElementById('wb-active').innerText = d.active;
        document.getElementById('wb-alerts').innerText = d.alerts_sent_today;

        let html = '';
        d.devices.forEach(dev => {
            const isAlert = dev.status === 'Alert Sent' || dev.flood_risk_nearby;
            const batColor = dev.battery_pct > 50 ? 'var(--safe)' : dev.battery_pct > 20 ? 'var(--warning)' : 'var(--critical)';
            html += `<div class="wearable-card">
                <div class="wearable-icon${isAlert ? ' alert-state' : ''}"><i data-lucide="${isAlert ? 'alert-triangle' : 'watch'}"></i></div>
                <div class="wearable-info">
                    <div class="name">${dev.wearer} <span class="status-indicator ${dev.status === 'Offline' ? 'status-offline' : dev.status === 'Low Battery' ? 'status-weak' : isAlert ? 'status-alert' : 'status-online'}"></span></div>
                    <div class="status-text">${dev.status} • ${dev.last_heartbeat}${dev.vibration_sent ? ' • 📳 Vibrated' : ''}</div>
                </div>
                <div class="battery-bar"><div class="battery-fill" style="width:${dev.battery_pct}%;background:${batColor}"></div></div>
            </div>`;
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SYNC FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 15: RELIEF LOGISTICS
// ══════════════════════════════════════════════════════════════

const optLogistics = safeGet('optimize-logistics');
if (optLogistics) optLogistics.onclick = async () => {
    const list = document.getElementById('logistics-list');
    list.innerHTML = '<div class="placeholder-text">OPTIMIZING ROUTES...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/logistics?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('log-centers').innerText = d.total_centers;
        document.getElementById('log-served').innerText = d.total_people_served.toLocaleString();
        document.getElementById('log-score').innerText = d.optimization_score + '%';

        featureLayers.clearLayers();
        d.centers.forEach(c => {
            L.circleMarker([c.lat, c.lon], { radius: 8, color: '#a855f7', fillColor: '#a855f7', fillOpacity: 0.7 })
                .bindPopup(`<b>${c.name}</b><br>Capacity: ${c.capacity_pct}%<br>Served: ${c.people_served}`).addTo(featureLayers);
        });

        let html = '<div class="env-section"><h4>Distribution Centers</h4>';
        d.centers.forEach(c => {
            const capColor = c.capacity_pct > 70 ? 'var(--safe)' : c.capacity_pct > 40 ? 'var(--warning)' : 'var(--critical)';
            html += `<div class="logistics-card">
                <h4>${c.name} <span style="font-size:0.6rem;color:var(--text-muted)">${c.id}</span></h4>
                <div class="route-status">👥 ${c.people_served.toLocaleString()} served • ⏱ ETA ${c.eta_hours}h • ${c.route_status}</div>
                <div class="capacity-bar"><div class="capacity-fill" style="width:${c.capacity_pct}%;background:${capColor}"></div></div>
            </div>`;
        });

        html += '</div><div class="env-section"><h4>Optimized Deliveries</h4>';
        d.optimized_deliveries.forEach(del => {
            html += `<div class="feature-card">
                <div class="card-header"><span class="card-title">#${del.priority} ${del.item}</span><span class="priority-badge priority-medium">-${del.delay_reduction_pct}% delay</span></div>
                <div class="card-body">${del.from_center} → ${del.to} • Qty: ${del.quantity} • ETA: ${del.eta_min} min</div>
            </div>`;
        });
        html += '</div>';
        list.innerHTML = html;
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">OPTIMIZATION FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 16: AI DECISION ENGINE
// ══════════════════════════════════════════════════════════════

const runDecision = safeGet('run-decision');
if (runDecision) runDecision.onclick = async () => {
    const list = document.getElementById('decision-list');
    list.innerHTML = '<div class="placeholder-text">PROCESSING DECISION MATRIX...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;
    const severity = Math.floor(Math.random() * 60) + 40; // Simulated severity for demo

    try {
        const res = await fetch(`/api/decision-engine?lat=${lat}&lon=${lon}&severity=${severity}`);
        const d = await res.json();

        document.getElementById('dec-actions').innerText = d.total_actions;
        document.getElementById('dec-auto').innerText = d.actions_auto_triggered;

        let html = `<div class="alert-box info" style="margin-bottom:0.5rem"><i data-lucide="brain"></i><span>AI Confidence: ${d.confidence}% • Latency: ${d.decision_time_ms}ms</span></div>`;
        d.auto_actions.forEach(action => {
            const colorClass = action.color === 'critical' ? 'priority-critical' : action.color === 'warning' ? 'priority-high' : 'priority-medium';
            html += `<div class="feature-card">
                <div class="card-header"><span class="card-title"><i data-lucide="${action.icon}"></i> ${action.action}</span><span class="priority-badge ${colorClass}">${action.status}</span></div>
                <div class="card-body">
                    <strong>Scope:</strong> ${action.scope}<br>
                    <strong>Resources:</strong> ${action.resources}<br>
                    <strong>ETA:</strong> <span style="color:var(--primary)">${action.eta}</span>
                </div>
            </div>`;
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">DECISION ENGINE OFFLINE</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 17: AUTO SOS DETECTION
// ══════════════════════════════════════════════════════════════

document.getElementById('scan-autosos').onclick = async () => {
    const list = document.getElementById('autosos-list');
    list.innerHTML = '<div class="placeholder-text">SCANNING SENSOR TELEMETRY...</div>';

    try {
        const res = await fetch('/api/auto-sos');
        const d = await res.json();

        document.getElementById('asos-total').innerText = d.total_auto_detections;
        document.getElementById('asos-critical').innerText = d.critical_count;

        featureLayers.clearLayers();
        let html = '';
        d.signals.forEach(sig => {
            const color = sig.urgency === 'CRITICAL' ? '#ff3d71' : sig.urgency === 'HIGH' ? '#f59e0b' : '#00e5ff';
            
            L.circleMarker([sig.lat, sig.lon], { 
                radius: 8, color: color, fillColor: color, fillOpacity: 0.6 
            }).bindPopup(`<b>Auto SOS: ${sig.person}</b><br>Trigger: ${sig.trigger}<br>Urgency: ${sig.urgency}`).addTo(featureLayers);

            html += `<div class="feature-card" style="border-left: 3px solid ${color}">
                <div class="card-header"><span class="card-title">${sig.person}</span><span class="priority-badge ${sig.urgency === 'CRITICAL' ? 'priority-critical' : 'priority-high'}">${sig.urgency}</span></div>
                <div class="card-body">
                    <strong>Trigger:</strong> ${sig.trigger}<br>
                    <strong>Water Depth:</strong> ${sig.water_depth_estimated}m • ${sig.time_detected}<br>
                    <strong>Rescue:</strong> ${sig.rescue_dispatched ? '✅ DISPATCHED' : '⏳ PENDING'}
                </div>
            </div>`;
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SOS MONITORING FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 18: HUMAN BEHAVIOR PREDICTION
// ══════════════════════════════════════════════════════════════

document.getElementById('predict-behavior').onclick = async () => {
    const list = document.getElementById('behavior-list');
    list.innerHTML = '<div class="placeholder-text">MODELING CROWD DYNAMICS...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/behavior-prediction?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('bh-zones').innerText = d.total_zones;
        document.getElementById('bh-risk').innerText = d.high_risk_zones;

        featureLayers.clearLayers();
        let html = '';
        d.zones.forEach(zone => {
            const color = zone.stampede_risk > 60 ? '#ff3d71' : zone.stampede_risk > 30 ? '#ffcc00' : '#00ff88';
            
            L.circle([zone.lat, zone.lon], { 
                radius: 100, color: color, fillColor: color, fillOpacity: 0.4 
            }).bindPopup(`<b>${zone.zone_type}</b><br>Stampede Risk: ${zone.stampede_risk}%<br>Density: ${zone.crowd_density}`).addTo(featureLayers);

            html += `<div class="feature-card">
                <div class="card-header"><span class="card-title">${zone.zone_type}</span><span class="priority-badge ${zone.stampede_risk > 60 ? 'priority-critical' : 'priority-medium'}">${zone.stampede_risk}% Risk</span></div>
                <div class="card-body">
                    <strong>Density:</strong> ${zone.crowd_density} people<br>
                    <strong>Flow:</strong> ${zone.predicted_flow_rate}/min • ${zone.movement_direction}<br>
                    <strong>Bottleneck:</strong> ${zone.bottleneck ? '⚠️ YES' : 'NO'}
                </div>
            </div>`;
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">PREDICTION ENGINE ERROR</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 19: POWER RISK MONITORING
// ══════════════════════════════════════════════════════════════

document.getElementById('scan-powerrisk').onclick = async () => {
    const list = document.getElementById('powerrisk-list');
    list.innerHTML = '<div class="placeholder-text">DETECTING GRID HAZARDS...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/power-risk?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('pr-zones').innerText = d.total_electrical_zones;
        document.getElementById('pr-extreme').innerText = d.extreme_risk;

        featureLayers.clearLayers();
        let html = `<div class="alert-box ${d.extreme_risk > 0 ? 'danger' : 'safe'}" style="margin-bottom:0.5rem"><i data-lucide="zap"></i><span>Grid Status: ${d.grid_status}</span></div>`;
        d.zones.forEach(zone => {
            const isExtreme = zone.electrocution_risk === 'EXTREME';
            const color = isExtreme ? '#ff3d71' : zone.electrocution_risk === 'HIGH' ? '#ffcc00' : '#00ff88';
            
            L.circleMarker([zone.lat, zone.lon], { 
                radius: 6, color: color, fillColor: color, fillOpacity: 0.8 
            }).bindPopup(`<b>${zone.type}</b><br>Risk: ${zone.electrocution_risk}<br>Voltage: ${zone.voltage_kv}kV`).addTo(featureLayers);

            if (isExtreme) {
                html += `<div class="feature-card" style="border: 1px solid var(--critical); background: rgba(255,61,113,0.05)">
                    <div class="card-header"><span class="card-title">${zone.type}</span><span class="priority-badge priority-critical">${zone.electrocution_risk}</span></div>
                    <div class="card-body">
                        <strong>Voltage:</strong> ${zone.voltage_kv} kV<br>
                        <strong>Depth:</strong> ${zone.flood_depth_m}m • CONTACT: YES<br>
                        <strong>Status:</strong> <span style="color:var(--critical)">${zone.shutdown_status}</span>
                    </div>
                </div>`;
            }
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">GRID SCAN FAILED</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 20: AI POLICY HUB
// ══════════════════════════════════════════════════════════════

document.getElementById('generate-policy').onclick = async () => {
    const list = document.getElementById('policy-list');
    list.innerHTML = '<div class="placeholder-text">CONSULTING POLICY AI...</div>';

    try {
        const res = await fetch('/api/policy-ai');
        const d = await res.json();

        document.getElementById('pol-count').innerText = d.total_recommendations;
        document.getElementById('pol-savings').innerText = `₹${d.total_potential_savings_cr}Cr`;

        let html = '';
        d.policies.forEach(p => {
            html += `<div class="feature-card">
                <div class="card-header"><span class="card-title">${p.title}</span><span class="priority-badge ${p.priority === 'Critical' ? 'priority-critical' : 'priority-high'}">${p.priority}</span></div>
                <div class="card-body">
                    <p style="margin-bottom:0.5rem">${p.description}</p>
                    <div class="infra-meta">
                        <span>👥 Impact: <strong>${(p.impact_population/1000).toFixed(0)}k</strong></span>
                        <span>💰 Savings: <strong>₹${p.estimated_savings_cr}Cr</strong></span>
                        <span>🛡 Conf: <strong>${p.confidence}%</strong></span>
                    </div>
                </div>
            </div>`;
        });
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">POLICY HUB OFFLINE</div>'; }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 21: ZERO-NETWORK SURVIVAL MODE
// ══════════════════════════════════════════════════════════════

const survivalModeToggle = document.getElementById('survival-mode-toggle');

survivalModeToggle.onchange = async function() {
    const isEnabled = this.checked;
    document.body.classList.toggle('survival-mode', isEnabled);
    
    if (isEnabled) {
        document.getElementById('global-status').innerHTML = '<span class="status-dot" style="background:var(--critical)"></span> SURVIVAL_MODE_ACTIVE';
        alert("CRITICAL: Switching to Zero-Network Mode. Internet and cellular connections lost. Activating Mesh Network and Offline Telemetry.");
        activateOfflineMode();
    } else {
        document.getElementById('global-status').innerHTML = '<span class="status-dot"></span> SYSTEM_ONLINE';
        alert("Network restored. Syncing with Global Satellite Grid.");
    }
};

async function activateOfflineMode() {
    switchTab('mesh-tab'); 
    const meshList = document.getElementById('mesh-list');
    meshList.innerHTML = '<div class="placeholder-text">INITIATING OFFLINE PROTOCOL...</div>';
    
    try {
        const res = await fetch('/api/survival-mode');
        const d = await res.json();
        
        let html = `
            <div class="alert-box danger" style="margin-bottom:0.8rem"><i data-lucide="wifi-off"></i><span>NO NETWORK • OFFLINE MAPS ACTIVE</span></div>
            <div class="env-section"><h4>Survival Procedures</h4>
                <ul style="font-size:0.7rem; color:var(--text); padding-left:1rem; line-height:1.6">
                    ${d.survival_tips.map(tip => `<li>${tip}</li>`).join('')}
                </ul>
            </div>
            <div class="env-section" style="margin-top:1rem"><h4>Nearby Shelters (Offline Cache)</h4>`;
        
        d.preloaded_data.shelters.forEach(s => {
            html += `<div class="shelter-card"><h3>${s.name}</h3><p>${s.distance_km}km ${s.direction} • Capacity: ${s.capacity}</p></div>`;
        });
        html += `</div>`;
        meshList.innerHTML = html;
        lucide.createIcons();
    } catch (e) { meshList.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SURVIVAL CACHE CORRUPTED</div>'; }
}

// ══════════════════════════════════════════════════════════════
// MULTI-DISASTER SWITCHING
// ══════════════════════════════════════════════════════════════

document.querySelectorAll('.disaster-btn').forEach(btn => {
    btn.onclick = async () => {
        document.querySelectorAll('.disaster-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const type = btn.dataset.type;
        const results = document.getElementById('disaster-results');
        results.innerHTML = `<div class="placeholder-text">SWITCHING TO ${type.toUpperCase()} AI...</div>`;
        
        try {
            const res = await fetch(`/api/multi-disaster?disaster_type=${type}`);
            const d = await res.json();
            
            let html = `
                <div style="text-align:center;margin-bottom:0.8rem">
                    <div style="font-size:0.65rem;color:var(--text-muted);text-transform:uppercase">Severity Index</div>
                    <div style="font-size:2.2rem;font-weight:800;color:${d.color};font-family:var(--font-mono)">${d.severity_index}</div>
                </div>
                <div class="alert-box info" style="border-color:${d.color}; color:${d.color}">
                    <i data-lucide="${d.icon}"></i><span>${d.prediction}</span>
                </div>
                <div class="env-grid" style="margin-top:0.8rem">
                    <div class="env-chip"><div class="val">${d.active_zones}</div><small>Active Zones</small></div>
                    <div class="env-chip"><div class="val">${d.model_confidence}%</div><small>AI Confidence</small></div>
                </div>`;
            
            if (type === 'cyclone') {
                html += `<div style="margin-top:0.7rem; font-size:0.7rem">🌪 Wind: ${d.wind_speed_kmh} km/h • Surge: ${d.storm_surge_m}m • Category: ${d.category}</div>`;
            } else if (type === 'earthquake') {
                html += `<div style="margin-top:0.7rem; font-size:0.7rem">⚡ Magnitude: ${d.magnitude} • Depth: ${d.depth_km}km • Aftershocks: ${d.aftershock_probability}%</div>`;
            }
            results.innerHTML = html;
            lucide.createIcons();
        } catch (e) { results.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">MODEL SWITCH FAILED</div>'; }
    };
});
// ══════════════════════════════════════════════════════════════
// FEATURE 22: AI SATELLITE SENTINEL
// ══════════════════════════════════════════════════════════════

document.getElementById('run-satellite-intel').onclick = async () => {
    const list = document.getElementById('satellite-intel-results');
    list.innerHTML = '<div class="placeholder-text">ORBITAL SYNC IN PROGRESS...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    // Show radar sweep effect on map
    const sweep = document.createElement('div');
    sweep.className = 'satellite-radar-sweep';
    mapContainer.appendChild(sweep);

    try {
        const res = await fetch(`/api/satellite-intelligence?lat=${lat}&lon=${lon}`);
        const d = await res.json();
        
        // Remove sweep after response
        setTimeout(() => sweep.remove(), 1000);

        document.getElementById('sat-points').innerText = d.total_points;
        document.getElementById('sat-cloud').innerText = d.cloud_cover;
        document.getElementById('sat-latency').innerText = d.processing_latency_ms + 'ms';

        featureLayers.clearLayers();
        let html = `
            <div class="telemetry-panel" style="margin-bottom:0.75rem">
                <div class="telemetry-row"><span class="telemetry-label">SAT:</span><span>${d.satellite}</span></div>
                <div class="telemetry-row"><span class="telemetry-label">SENSOR:</span><span>${d.sensor_mode}</span></div>
                <div class="telemetry-row"><span class="telemetry-label">GSD:</span><span>${d.ground_sample_dist}</span></div>
            </div>`;

        d.analysis_points.forEach(point => {
            const color = point.severity === 'Critical' ? '#ff3d71' : point.severity === 'High' ? '#f59e0b' : '#00e5ff';
            
            L.circleMarker([point.lat, point.lon], { 
                radius: 6, color: color, fillColor: color, fillOpacity: 0.9 
            }).bindPopup(`<b>${point.type}</b><br>Severity: ${point.severity}<br>Confidence: ${point.confidence}%`).addTo(featureLayers);

            html += `
                <div class="feature-card" style="border-left: 3px solid ${color}">
                    <div class="card-header">
                        <span class="card-title">${point.type}</span>
                        <span class="priority-badge ${point.severity === 'Critical' ? 'priority-critical' : 'priority-high'}">${point.confidence}%</span>
                    </div>
                    <div class="card-body">
                        ID: ${point.id} • ${point.last_scan}<br>
                        Location: ${point.lat.toFixed(4)}, ${point.lon.toFixed(4)}
                    </div>
                </div>`;
        });
        
        list.innerHTML = html;
        lucide.createIcons();
    } catch (e) { 
        sweep.remove();
        list.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">SATELLITE LINK FAILED</div>'; 
    }
};

// ══════════════════════════════════════════════════════════════
// UNIVERSAL LOADING FEEDBACK
// ══════════════════════════════════════════════════════════════

document.querySelectorAll('.btn-primary, .sub-tab').forEach(el => {
    const originalText = el.innerHTML;
    el.addEventListener('click', () => {
        if (el.id === 'simulate-twin' || el.id === 'run-satellite-intel' || el.id.includes('scan') || el.id.includes('refresh') || el.id.includes('predict') || el.id.includes('optimize')) {
             // We don't want to change the text if it's an immediate tab switch, 
             // but only for action buttons.
        }
    });
});
// ══════════════════════════════════════════════════════════════
// NEW ADVANCED FEATURES LOGIC
// ══════════════════════════════════════════════════════════════

// 1. PREDICTION AI
document.getElementById('run-prediction').onclick = async () => {
    const area = document.getElementById('prediction-results');
    area.innerHTML = '<div class="placeholder-text">SYNCING HISTORICAL MODELS...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/prediction-engine?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        document.getElementById('pred-conf').innerText = d.confidence_index + '%';
        document.getElementById('pred-trend').innerText = d.risk_trend;
        document.getElementById('pred-trend').className = `mini-val ${d.risk_trend === 'Increasing' ? 'danger' : 'safe'}`;

        let html = `
            <div class="prediction-chart-container">
                <div class="chart-header">Water Level Trend (Weekly)</div>
                <div class="chart-bars">
                    ${d.historical_levels.map(l => `<div class="bar historical" style="height:${l*4}px" title="Historical: ${l}m"></div>`).join('')}
                    ${d.predicted_levels.map(l => `<div class="bar predicted" style="height:${l*4}px" title="Predicted: ${l}m"></div>`).join('')}
                </div>
                <div class="chart-legend">
                    <span class="legend-item"><span class="dot hist"></span> Historical</span>
                    <span class="legend-item"><span class="dot pred"></span> Forecast</span>
                </div>
            </div>
            <div class="alert-box ${d.anomaly_detected ? 'danger' : 'info'}" style="margin-top:0.5rem">
                <i data-lucide="${d.anomaly_detected ? 'alert-octagon' : 'info'}"></i>
                <span>${d.anomaly_detected ? 'CRITICAL ANOMALY: Risk of Flash Flood elevated.' : 'Conditions stable based on historical patterns.'}</span>
            </div>
        `;
        area.innerHTML = html;
        lucide.createIcons();
    } catch (e) { area.innerHTML = '<div class="placeholder-text danger">PREDICTION OFFLINE</div>'; }
};

// 2. SATELLITE COMPARISON
document.getElementById('run-comparison').onclick = async () => {
    const area = document.getElementById('compare-results');
    area.innerHTML = '<div class="placeholder-text">FETCHING ORBITAL IMAGERY...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/satellite-comparison?lat=${lat}&lon=${lon}`);
        const d = await res.json();

        area.innerHTML = `
            <div class="comparison-ui">
                <div class="diff-meta">
                    <span>${d.before_date}</span>
                    <span>VS</span>
                    <span>${d.after_date}</span>
                </div>
                <div class="comparison-slider">
                    <img src="${d.before_url}" class="img-before">
                    <img src="${d.after_url}" class="img-after">
                </div>
                <div class="diff-stats">
                    <div class="diff-chip">📉 Change: ${d.change_detected_pct}%</div>
                    <div class="diff-chip">🏠 Submerged: ${d.submerged_structures}</div>
                </div>
            </div>
        `;
    } catch (e) { area.innerHTML = '<div class="placeholder-text danger">COMPARISON FAILED</div>'; }
};

// 3. ANTI-GRAVITY DRONE SUPPLY
document.getElementById('dispatch-supply').onclick = async () => {
    const area = document.getElementById('supply-status');
    const item = document.getElementById('supply-item').value;
    area.innerHTML = '<div class="placeholder-text">LOCKING TARGET...</div>';
    const lat = marker ? marker.getLatLng().lat : 20.5;
    const lon = marker ? marker.getLatLng().lng : 78.9;

    try {
        const res = await fetch(`/api/drone-supply-mission?lat=${lat}&lon=${lon}&item=${item}`);
        const d = await res.json();

        area.innerHTML = `
            <div class="feature-card" style="border:1px solid var(--primary); background:rgba(0,229,255,0.05)">
                <div class="card-header"><span class="card-title">${d.drone_type}</span><span class="priority-badge priority-high">${d.status}</span></div>
                <div class="card-body">
                    <strong>Payload:</strong> ${d.payload}<br>
                    <strong>Gravity Sync:</strong> <span style="color:var(--safe)">${d.gravity_comp_status}</span><br>
                    <strong>ETA:</strong> ${d.eta_min} min • ID: ${d.mission_id}
                </div>
                <div class="progress-bar-mini"><div class="progress-fill pulse" style="width:40%"></div></div>
            </div>
        `;
        
        // Add drone marker to map temporarily
        const droneM = L.circleMarker([lat + 0.005, lon + 0.005], { 
            radius: 8, color: '#00e5ff', fillColor: '#00e5ff', fillOpacity: 0.8 
        }).bindPopup(`<b>Anti-Gravity Supply Drone</b><br>Payload: ${d.payload}`).addTo(featureLayers);
        
        setTimeout(() => featureLayers.removeLayer(droneM), 10000);

    } catch (e) { area.innerHTML = '<div class="placeholder-text danger">DISPATCH FAILED</div>'; }
};

// 4. ADMIN DASHBOARD
document.getElementById('refresh-admin').onclick = async () => {
    const grid = document.getElementById('admin-stats-grid');
    grid.innerHTML = '<div class="placeholder-text">SYNCING ADMIN CONSOLE...</div>';

    try {
        const res = await fetch('/api/admin/system-stats');
        const d = await res.json();

        const stats = [
            { label: 'Active Victims', val: d.active_victims, icon: 'user-plus', color: 'var(--critical)' },
            { label: 'Responders', val: d.total_responders, icon: 'users', color: 'var(--primary)' },
            { label: 'Efficiency', val: d.rescue_efficiency, icon: 'zap', color: 'var(--safe)' },
            { label: 'Infrastructure', val: d.infrastructure_vulnerability, icon: 'building', color: 'var(--warning)' },
            { label: 'Avg ETA', val: d.avg_response_time, icon: 'clock', color: 'var(--primary)' },
            { label: 'Latency', val: d.system_latency, icon: 'cpu', color: 'var(--safe)' }
        ];

        grid.innerHTML = stats.map(s => `
            <div class="admin-stat-card">
                <i data-lucide="${s.icon}" style="color:${s.color}"></i>
                <div class="admin-stat-info">
                    <span class="val">${s.val}</span>
                    <span class="label">${s.label}</span>
                </div>
            </div>
        `).join('');
        lucide.createIcons();
    } catch (e) { grid.innerHTML = '<div class="placeholder-text danger">ADMIN SYNC FAILED</div>'; }
};

// 5. ALERT BROADCAST
document.getElementById('send-broadcast').onclick = async () => {
    const msg = document.getElementById('broadcast-msg').value;
    const severity = document.getElementById('alert-severity').value;
    const history = document.getElementById('broadcast-history');

    if (!msg) return alert("Please enter a message");

    try {
        const res = await fetch('/api/admin/broadcast-alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: msg, severity })
        });
        const d = await res.json();

        const alertItem = document.createElement('div');
        alertItem.className = 'feature-card';
        alertItem.style.borderLeft = `4px solid ${severity === 'CRITICAL' ? 'var(--critical)' : severity === 'WARNING' ? 'var(--warning)' : 'var(--primary)'}`;
        alertItem.innerHTML = `
            <div class="card-header"><span class="card-title">${severity} ALERT</span><span class="priority-badge">${d.reached_users} Users</span></div>
            <div class="card-body">${msg}</div>
        `;
        history.prepend(alertItem);
        document.getElementById('broadcast-msg').value = '';
    } catch (e) { alert("Broadcast system offline"); }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 27: LIVE BROADCASTS
// ══════════════════════════════════════════════════════════════

const BROADCAST_CHANNELS = [
    { id: 'kK3u7S6-v-M', name: 'NDTV 24x7', lang: 'English', type: 'News' },
    { id: 'XmIdT7S7S9U', name: 'India Today', lang: 'English', type: 'News' },
    { id: 'NyN_S2_D7mY', name: 'Republic World', lang: 'English', type: 'News' },
    { id: 'Y_pZ-mO0v7o', name: 'ABP News', lang: 'Hindi', type: 'News' },
    { id: '1sXm0u0Y7I4', name: 'Aaj Tak', lang: 'Hindi', type: 'News' },
    { id: 'X5uS1H_6I8Y', name: 'BBC World', lang: 'English', type: 'Global' }
];

function renderBroadcasts() {
    const grid = document.getElementById('broadcast-grid');
    if (!grid) return;
    grid.innerHTML = BROADCAST_CHANNELS.map(ch => `
        <div class="broadcast-card" onclick="playStream('${ch.id}')">
            <div class="card-thumb" style="background-image: url('https://img.youtube.com/vi/${ch.id}/mqdefault.jpg')">
                <div class="live-tag">LIVE</div>
            </div>
            <div class="card-details">
                <div class="ch-name">${ch.name}</div>
                <div class="ch-meta">${ch.lang} • ${ch.type}</div>
            </div>
        </div>
    `).join('');
}

window.playStream = (id) => {
    const player = document.getElementById('stream-player');
    if (player) {
        player.innerHTML = `<iframe width="100%" height="100%" src="https://www.youtube.com/embed/${id}?autoplay=1" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    }
};

// ══════════════════════════════════════════════════════════════
// FEATURE 28: VOXGUARD AI AGENT
// ══════════════════════════════════════════════════════════════

class VoxGuardAI {
    constructor() {
        this.recognition = null;
        this.isListening = false;
        this.synth = window.speechSynthesis;
        this.voxBtn = document.getElementById('vox-mic-btn');
        this.voxStatus = document.getElementById('vox-status');
        this.autoAnnounce = document.getElementById('auto-announce-toggle');
        
        this.initRecognition();
        this.bindEvents();
    }

    initRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            
            this.recognition.onresult = (e) => this.handleVoiceCommand(e.results[0][0].transcript);
            this.recognition.onstart = () => this.setUIState(true);
            this.recognition.onend = () => this.setUIState(false);
        }
    }

    bindEvents() {
        if (this.voxBtn) {
            this.voxBtn.onclick = () => {
                if (this.isListening) this.recognition.stop();
                else this.recognition.start();
            };
        }
    }

    setUIState(listening) {
        this.isListening = listening;
        this.voxBtn.classList.toggle('listening', listening);
        if (this.voxStatus) {
            this.voxStatus.style.display = listening ? 'block' : 'none';
            if (listening) this.voxStatus.innerText = "VOXGUARD LISTENING...";
        }
    }

    async handleVoiceCommand(command) {
        if (this.voxStatus) this.voxStatus.innerText = `VOX: "${command.toUpperCase()}"`;
        this.logActivity(`Voice command: "${command}"`);
        const cmd = command.toLowerCase();

        if (cmd.includes('risk') || cmd.includes('status')) {
            const risk = document.getElementById('hl-avg')?.innerText || "Moderate";
            this.speak(`Current system risk level is ${risk}.`);
        } else if (cmd.includes('broadcast') || cmd.includes('alert')) {
            this.speak("Opening alert console for your broadcast.");
            switchCategory('admin');
            switchTab('user-alerts-tab');
        } else if (cmd.includes('profile')) {
            this.speak("Opening commander profile.");
            switchCategory('admin');
            switchTab('admin-profile-tab');
        } else {
            this.speak("VoxGuard received your command. Processing.");
        }
    }

    speak(text) {
        if (!this.synth) return;
        if (this.synth.speaking) this.synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = 0.9;
        utterance.rate = 1;
        this.synth.speak(utterance);
        this.logActivity(`AI Vocal: "${text}"`);
    }

    logActivity(msg) {
        const log = document.getElementById('admin-activity-log');
        if (!log) return;
        const item = document.createElement('div');
        item.className = 'log-item';
        item.style.fontSize = '0.65rem';
        item.style.padding = '0.3rem 0';
        item.style.borderBottom = '1px solid var(--glass-border)';
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        item.innerHTML = `<small style="color:var(--primary); margin-right:5px">${time}</small> <span>${msg}</span>`;
        log.prepend(item);
    }

    announceAlert(alertMsg) {
        if (this.autoAnnounce && this.autoAnnounce.checked) {
            this.speak(`Critical Alert Broadcast: ${alertMsg}`);
        }
    }
}

// Initialize VoxGuard
const voxGuard = new VoxGuardAI();

// Hook into Alert Broadcast
const sendBroadcastBtn = safeGet('send-broadcast');
if (sendBroadcastBtn) {
    const originalSendBroadcast = sendBroadcastBtn.onclick;
    sendBroadcastBtn.onclick = async function() {
        const msgEl = safeGet('broadcast-msg');
        const severityEl = safeGet('alert-severity');
        const msg = msgEl ? msgEl.value : '';
        const severity = severityEl ? severityEl.value : 'INFO';
        
        if (originalSendBroadcast) await originalSendBroadcast();
        
        if (msg) {
            const audioLog = safeGet('broadcast-audio-log');
            if (audioLog && typeof voxGuard !== 'undefined') {
                const item = document.createElement('div');
                item.className = 'log-item';
                item.style.display = 'flex';
                item.style.justifyContent = 'space-between';
                item.style.fontSize = '0.65rem';
                item.style.padding = '0.4rem 0';
                item.innerHTML = `<span>${msg.substring(0, 25)}...</span><button class="btn-icon" onclick="voxGuard.speak('${msg.replace(/'/g, "\\'")}')" style="width:20px;height:20px;padding:0;min-height:auto"><i data-lucide="play" style="width:10px;height:10px"></i></button>`;
                audioLog.prepend(item);
                lucide.createIcons();
            }
            
            if (severity === 'CRITICAL' && typeof voxGuard !== 'undefined') voxGuard.announceAlert(msg);
        }
    };
}
// ══════════════════════════════════════════════════════════════
// FEATURE 29: 7-DAY HYDRO OUTLOOK
// ══════════════════════════════════════════════════════════════

const runHydro = safeGet('run-hydro-outlook');
if (runHydro) runHydro.onclick = async () => {
    if (!marker) { alert("Select a location first."); return; }
    const { lat, lng } = marker.getLatLng();
    const results = document.getElementById('hydro-results');
    results.innerHTML = '<div class="placeholder-text">ORACLE_LINK: SYNTHESIZING HYDRO-CALENDAR...</div>';

    try {
        const res = await fetch(`/api/hydrograph-daily?lat=${lat}&lon=${lng}`);
        const data = await res.json();

        document.getElementById('hydro-avg').innerText = data.avg_risk;
        const peak = Math.max(...data.daily_data.map(d => d.water_level_m));
        document.getElementById('hydro-peak').innerText = peak + 'm';

        let html = '<div class="daily-hydro-grid" style="display: flex; flex-direction: column; gap: 0.6rem;">';
        data.daily_data.forEach(day => {
            html += `
                <div class="daily-hydro-card clickable-card glow-${day.color_key}">
                    <div class="card-header">
                        <span class="card-title">${day.date}</span>
                        <span class="priority-badge" style="background:var(--${day.color_key})">${day.risk_status}</span>
                    </div>
                    <div class="card-body" style="display:flex; justify-content:space-between; align-items:center;">
                        <div class="hydro-metrics">
                            <span style="font-size:0.9rem; font-weight:800; color:var(--text)">${day.water_level_m}m</span>
                            <span style="font-size:0.6rem; color:var(--text-muted); margin-left:10px">${day.rainfall_mm}mm Rain</span>
                        </div>
                        <div class="hydro-trend" style="color:${day.trend === 'Rising' ? 'var(--critical)' : 'var(--safe)'}; font-size:0.65rem; font-weight:700;">
                            <i data-lucide="${day.trend === 'Rising' ? 'trending-up' : 'trending-down'}" style="width:12px; height:12px; vertical-align:middle; margin-right:4px"></i>
                            ${day.trend.toUpperCase()}
                        </div>
                    </div>
                </div>`;
        });
        html += '</div>';
        results.innerHTML = html;
        lucide.createIcons({ nodes: results.querySelectorAll('[data-lucide]') });
    } catch (e) {
        results.innerHTML = '<div class="placeholder-text" style="color:var(--critical)">FORECAST LINK FAILED</div>';
    }
};

