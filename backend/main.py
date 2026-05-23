from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from ml_engine import FloodDetector
from geospatial import GeospatialProcessor
from geopy.geocoders import Nominatim
import os
import shutil
import random
import hashlib
import time
import math
from datetime import datetime, timedelta

app = FastAPI(title="FloodSense AI API v7.0 — Ultimate Disaster Intelligence")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

detector = FloodDetector()
geoprocessor = GeospatialProcessor()
geolocator = Nominatim(user_agent="floodguard_ultimate_v7")

# ─────────────────────────────────────────────────────────────
# ORIGINAL CORE ENDPOINTS
# ─────────────────────────────────────────────────────────────

@app.get("/analyze-flood")
async def analyze_flood(lat: float, lon: float, radius: int = 15):
    raw_locations = geoprocessor.get_nearby_infrastructure(lat, lon, radius)
    safe_zones = geoprocessor.rank_safe_locations(lat, lon, raw_locations)
    damage_index = round((len(raw_locations) * 0.42) % 100, 2)
    risk_score = round(100 - (damage_index * 1.5), 1)
    inventory = {
        "hospitals": len([l for l in raw_locations if l['type'] == 'Hospital']),
        "shelters": len([l for l in raw_locations if l['type'] == 'Shelter']),
        "schools": len([l for l in raw_locations if l['type'] == 'School']),
    }
    forecast = []
    for i in range(1, 5):
        day_risk = min(100, max(10, risk_score + random.uniform(-15, 25)))
        forecast.append({"day": i, "risk": round(day_risk, 1), "trend": "Rising" if day_risk > risk_score else "Stable"})
    try:
        location = geolocator.reverse(f"{lat}, {lon}", timeout=5)
        area_name = location.raw.get('address', {}).get('suburb') or \
                    location.raw.get('address', {}).get('neighbourhood') or \
                    location.raw.get('address', {}).get('city') or "Protected Sector"
    except:
        area_name = "Target Zone Alpha"
    temp = round(22 + random.uniform(0, 10), 1)
    velocity = round(random.uniform(0.1, 2.5), 2)
    if risk_score < 35:
        status, layer_color, category = "CRITICAL", "RED", "Risk Area"
    elif risk_score < 70:
        status, layer_color, category = "WARNING", "YELLOW", "Low Risk"
    else:
        status, layer_color, category = "SECURE", "GREEN", "Safe Area"
    return {
        "metadata": {"satellite_id": "SENSE-FORECAST-7", "timestamp": datetime.utcnow().isoformat() + "Z", "processing_engine": "FloodSense AI v7.0-Ultimate"},
        "location": {"name": area_name, "lat": lat, "lon": lon},
        "climate": {"temperature_c": temp, "velocity_kms": velocity, "risk_score": risk_score},
        "risk_profile": {"status": status, "category": category, "visual_layer": layer_color},
        "inventory": inventory, "forecast": forecast, "safe_zones": safe_zones[:15]
    }

@app.get("/live-flood-zones")
async def get_live_flood_zones(lat: float, lon: float):
    offset = 0.05
    return {"type": "FeatureCollection", "features": [{"type": "Feature", "properties": {"severity": "High", "depth_m": 1.2},
        "geometry": {"type": "Polygon", "coordinates": [[[lon-offset, lat-offset], [lon+offset, lat-offset], [lon+offset, lat+offset], [lon-offset, lat+offset], [lon-offset, lat-offset]]]}}]}

@app.post("/detect")
async def detect_from_image(file: UploadFile = File(...)):
    os.makedirs("temp", exist_ok=True)
    file_path = f"temp/{file.filename}"
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    mask, message = detector.detect_flood(file_path)
    if mask is None:
        raise HTTPException(status_code=400, detail=message)
    return {"status": "success", "message": message, "intensity_score": float(mask.mean()), "filename": file.filename}

@app.post("/sos")
async def broadcast_sos(data: dict):
    beacon_id = f"GARD-{random.randint(1000, 9999)}-X"
    return {"status": "SIGNAL_BROADCASTED", "beacon_id": beacon_id, "responders": ["NDRF_UNIT_4", "LOCAL_COAST_GUARD"], "eta_minutes": random.randint(15, 45)}

# ─────────────────────────────────────────────────────────────
# 1. AI DIGITAL TWIN (City-Level Simulation)
# ─────────────────────────────────────────────────────────────

RIVERS = {
    "ganga": {"name": "Ganga River", "length_km": 2525, "basins": ["Uttarakhand", "UP", "Bihar", "West Bengal"], "dams": ["Tehri Dam", "Farakka Barrage"], "base_flow": 12000},
    "brahmaputra": {"name": "Brahmaputra", "length_km": 2900, "basins": ["Assam", "Arunachal Pradesh"], "dams": ["Subansiri Dam"], "base_flow": 19800},
    "godavari": {"name": "Godavari", "length_km": 1465, "basins": ["Maharashtra", "Telangana", "AP"], "dams": ["Jayakwadi Dam", "Sriram Sagar"], "base_flow": 3500},
    "krishna": {"name": "Krishna", "length_km": 1400, "basins": ["Maharashtra", "Karnataka", "AP"], "dams": ["Nagarjuna Sagar", "Srisailam"], "base_flow": 2100},
    "yamuna": {"name": "Yamuna", "length_km": 1376, "basins": ["Uttarakhand", "Delhi", "UP"], "dams": ["Lakhwar Dam", "Hathnikund Barrage"], "base_flow": 3200},
}

@app.get("/api/digital-twin")
async def digital_twin(river: str = "ganga", dam_release: int = 50, rainfall: int = 50):
    r = RIVERS.get(river, RIVERS["ganga"])
    flow_rate = r["base_flow"] + (dam_release * 80) + (rainfall * 120)
    water_level = round(3.5 + (dam_release * 0.04) + (rainfall * 0.06), 2)
    flood_probability = min(100, round((dam_release * 0.4) + (rainfall * 0.5) + random.uniform(-5, 5), 1))
    scenarios = []
    for i in range(1, 7):
        hour = i * 4
        projected_level = round(water_level + (i * 0.3 * (flood_probability / 100)), 2)
        scenarios.append({"hour": hour, "water_level_m": projected_level, "flow_rate_cumecs": int(flow_rate + (i * 200 * (flood_probability / 100))), "status": "DANGER" if projected_level > 6.5 else "WARNING" if projected_level > 5.0 else "NORMAL"})
    affected_pop = int((flood_probability / 100) * random.randint(50000, 500000))
    affected_area_sqkm = round((flood_probability / 100) * random.uniform(100, 2000), 1)
    buildings = {"residential": random.randint(200, 5000), "commercial": random.randint(50, 800), "critical": random.randint(5, 50), "total_at_risk": random.randint(500, 8000)}
    return {
        "river": r, "simulation": {"dam_release_pct": dam_release, "rainfall_mm": rainfall, "current_flow_cumecs": flow_rate, "current_water_level_m": water_level, "flood_probability_pct": flood_probability},
        "timeline": scenarios, "impact": {"estimated_affected_population": affected_pop, "affected_area_sqkm": affected_area_sqkm, "evacuation_recommended": flood_probability > 65, "buildings_at_risk": buildings},
        "dam_status": [{"name": d, "gate_open_pct": dam_release, "reservoir_level_pct": min(100, 40 + dam_release)} for d in r["dams"]]
    }

# ─────────────────────────────────────────────────────────────
# 2. AI DECISION ENGINE (Auto Actions)
# ─────────────────────────────────────────────────────────────

@app.get("/api/decision-engine")
async def decision_engine(lat: float = 20.5, lon: float = 78.9, severity: int = 50):
    actions = []
    if severity > 80:
        actions = [
            {"priority": 1, "action": "MANDATORY EVACUATION", "icon": "alert-triangle", "scope": "All residential zones within 5km of river", "eta": "IMMEDIATE", "resources": "NDRF 4 units, Army 2 battalions, 15 buses", "status": "AUTO-TRIGGERED", "color": "critical"},
            {"priority": 2, "action": "EMERGENCY SHELTER ACTIVATION", "icon": "tent", "scope": "Open 12 schools + 5 community halls as shelters", "eta": "30 min", "resources": "Red Cross, Local admin, 50 volunteers", "status": "AUTO-TRIGGERED", "color": "critical"},
            {"priority": 3, "action": "DAM GATE REGULATION", "icon": "waves", "scope": "Reduce upstream dam release by 40%", "eta": "15 min", "resources": "CWC directive, Dam operators", "status": "SENT TO CWC", "color": "warning"},
            {"priority": 4, "action": "MEDICAL TEAM DEPLOYMENT", "icon": "heart-pulse", "scope": "Deploy 8 ambulances, 3 mobile clinics", "eta": "45 min", "resources": "District hospital, 108 ambulance service", "status": "DISPATCHING", "color": "warning"},
            {"priority": 5, "action": "POWER GRID SHUTDOWN", "icon": "zap-off", "scope": "Isolate flooded electrical zones Sector 4-7", "eta": "10 min", "resources": "State electricity board", "status": "AUTO-TRIGGERED", "color": "critical"},
        ]
    elif severity > 50:
        actions = [
            {"priority": 1, "action": "ADVISORY EVACUATION", "icon": "alert-triangle", "scope": "Low-lying areas within 3km", "eta": "2 hours", "resources": "Local police, 5 buses", "status": "ADVISORY ISSUED", "color": "warning"},
            {"priority": 2, "action": "RESOURCE PRE-POSITIONING", "icon": "package", "scope": "Move relief supplies to staging areas", "eta": "1 hour", "resources": "SDRF warehouse, 10 trucks", "status": "IN PROGRESS", "color": "warning"},
            {"priority": 3, "action": "ALERT BROADCAST", "icon": "radio", "scope": "SMS + sirens to 50,000 residents", "eta": "5 min", "resources": "Telecom operators, PA system", "status": "AUTO-TRIGGERED", "color": "safe"},
        ]
    else:
        actions = [
            {"priority": 1, "action": "MONITORING ENHANCED", "icon": "eye", "scope": "Increase sensor polling to 5-min intervals", "eta": "Continuous", "resources": "IoT sensors, Satellite feed", "status": "ACTIVE", "color": "safe"},
            {"priority": 2, "action": "PREPAREDNESS ALERT", "icon": "bell", "scope": "Notify emergency teams for standby", "eta": "Ongoing", "resources": "District admin, Fire service", "status": "SENT", "color": "safe"},
        ]
    pop_density = random.randint(500, 15000)
    return {"severity_level": severity, "population_density": pop_density, "auto_actions": actions,
            "total_actions": len(actions), "actions_auto_triggered": len([a for a in actions if "AUTO" in a["status"]]),
            "confidence": round(random.uniform(85, 99), 1), "decision_time_ms": random.randint(50, 500)}

# ─────────────────────────────────────────────────────────────
# 3. AUTO SOS DETECTION
# ─────────────────────────────────────────────────────────────

@app.get("/api/auto-sos")
async def auto_sos_detection():
    distress_signals = []
    triggers = ["No movement for 30+ min in flood zone", "Sudden signal drop", "Abnormal phone orientation (submerged)", "Repeated failed call attempts", "SOS gesture detected (shake pattern)", "Heart rate spike (wearable)", "Altitude drop below flood level"]
    names = ["Rajesh K.", "Priya M.", "Suresh B.", "Kavitha R.", "Arjun S.", "Deepa N.", "Mohan L.", "Sunita P.", "Vikram D.", "Lakshmi G."]
    for i in range(random.randint(5, 12)):
        distress_signals.append({
            "id": f"AUTO-SOS-{random.randint(10000, 99999)}", "person": random.choice(names),
            "trigger": random.choice(triggers), "confidence": round(random.uniform(65, 99), 1),
            "lat": round(20.5 + random.uniform(-0.05, 0.05), 6), "lon": round(78.9 + random.uniform(-0.05, 0.05), 6),
            "time_detected": f"{random.randint(1, 45)} min ago",
            "phone_battery": random.randint(2, 85),
            "last_movement": f"{random.randint(5, 120)} min ago",
            "water_depth_estimated": round(random.uniform(0.3, 3.5), 1),
            "rescue_dispatched": random.choice([True, False]),
            "urgency": random.choices(["CRITICAL", "HIGH", "MEDIUM"], weights=[30, 40, 30])[0]
        })
    distress_signals.sort(key=lambda x: ["CRITICAL", "HIGH", "MEDIUM"].index(x["urgency"]))
    return {"total_auto_detections": len(distress_signals), "critical_count": len([d for d in distress_signals if d["urgency"] == "CRITICAL"]),
            "rescue_dispatched": len([d for d in distress_signals if d["rescue_dispatched"]]),
            "detection_methods_active": 7, "signals": distress_signals}

# ─────────────────────────────────────────────────────────────
# 4. VOICE ASSISTANT (Enhanced with Telugu)
# ─────────────────────────────────────────────────────────────

VOICE_ALERTS = {
    "hi": {"flood_alert": "बाढ़ की चेतावनी! कृपया निकटतम आश्रय में जाएं।", "safe": "आपका क्षेत्र सुरक्षित है।", "evacuate": "तुरंत निकासी करें! ऊंचे स्थान पर जाएं।"},
    "ta": {"flood_alert": "வெள்ள எச்சரிக்கை! அருகிலுள்ள தங்குமிடத்திற்குச் செல்லுங்கள்.", "safe": "உங்கள் பகுதி பாதுகாப்பானது.", "evacuate": "உடனடியாக வெளியேறுங்கள்!"},
    "bn": {"flood_alert": "বন্যা সতর্কতা! নিকটস্থ আশ্রয়ে যান।", "safe": "আপনার এলাকা নিরাপদ।", "evacuate": "এখনই সরে যান!"},
    "te": {"flood_alert": "వరద హెచ్చరిక! సమీపంలోని ఆశ్రయానికి వెళ్ళండి.", "safe": "మీ ప్రాంతం సురక్షితం.", "evacuate": "వెంటనే ఖాళీ చేయండి!"},
    "mr": {"flood_alert": "पूर इशारा! जवळच्या निवाऱ्याकडे जा.", "safe": "तुमचा परिसर सुरक्षित आहे.", "evacuate": "ताबडतोब स्थलांतर करा!"},
    "en": {"flood_alert": "Flood alert in your area! Move to nearest shelter immediately.", "safe": "Your area is currently safe. Stay alert.", "evacuate": "Immediate evacuation required! Move to higher ground."},
}

@app.get("/api/voice-alert")
async def voice_alert(lang: str = "en", alert_type: str = "flood_alert"):
    alerts = VOICE_ALERTS.get(lang, VOICE_ALERTS["en"])
    message = alerts.get(alert_type, alerts["flood_alert"])
    lang_names = {"hi": "Hindi", "ta": "Tamil", "bn": "Bengali", "te": "Telugu", "mr": "Marathi", "en": "English"}
    return {"language": lang_names.get(lang, "English"), "lang_code": lang, "alert_type": alert_type, "message": message, "tts_enabled": True, "delivery_channels": ["Phone Call", "Speaker Device", "SMS", "App Notification"]}

# ─────────────────────────────────────────────────────────────
# 5. MULTI-DISASTER EXPANSION
# ─────────────────────────────────────────────────────────────

@app.get("/api/multi-disaster")
async def multi_disaster(disaster_type: str = "flood"):
    disasters = {
        "flood": {"icon": "waves", "color": "#00e5ff", "active_zones": random.randint(3, 12),
                  "severity_index": round(random.uniform(40, 95), 1), "affected_districts": random.randint(2, 15),
                  "displaced_people": random.randint(5000, 200000), "rescue_ops_active": random.randint(5, 25),
                  "prediction": "Heavy rainfall expected next 48h. Water levels rising.",
                  "model_confidence": round(random.uniform(80, 98), 1)},
        "cyclone": {"icon": "wind", "color": "#a855f7", "active_zones": random.randint(1, 5),
                    "severity_index": round(random.uniform(30, 90), 1), "affected_districts": random.randint(3, 20),
                    "wind_speed_kmh": random.randint(80, 250), "storm_surge_m": round(random.uniform(1, 6), 1),
                    "eye_lat": round(15 + random.uniform(-3, 3), 4), "eye_lon": round(82 + random.uniform(-5, 5), 4),
                    "category": random.choice(["Cat-1", "Cat-2", "Cat-3", "Cat-4", "Cat-5"]),
                    "landfall_hours": random.randint(6, 72),
                    "prediction": "Cyclonic system approaching coast.",
                    "model_confidence": round(random.uniform(75, 95), 1)},
        "landslide": {"icon": "mountain", "color": "#f59e0b", "active_zones": random.randint(1, 8),
                      "severity_index": round(random.uniform(20, 85), 1), "affected_districts": random.randint(1, 6),
                      "soil_saturation_pct": round(random.uniform(60, 100), 1),
                      "slope_instability_zones": random.randint(5, 30),
                      "roads_blocked": random.randint(2, 15),
                      "prediction": "Soil saturation critical in hilly regions.",
                      "model_confidence": round(random.uniform(70, 92), 1)},
        "earthquake": {"icon": "activity", "color": "#ef4444", "active_zones": random.randint(1, 3),
                       "severity_index": round(random.uniform(10, 90), 1), "affected_districts": random.randint(1, 10),
                       "magnitude": round(random.uniform(3.0, 8.5), 1),
                       "depth_km": round(random.uniform(5, 70), 1),
                       "aftershock_probability": round(random.uniform(30, 90), 1),
                       "buildings_damaged": random.randint(10, 5000),
                       "prediction": "Seismic activity detected. Aftershocks possible.",
                       "model_confidence": round(random.uniform(60, 88), 1)},
    }
    data = disasters.get(disaster_type, disasters["flood"])
    data["type"] = disaster_type
    data["timestamp"] = datetime.utcnow().isoformat() + "Z"
    return data

# ─────────────────────────────────────────────────────────────
# 6. RESCUE TEAM OPTIMIZATION
# ─────────────────────────────────────────────────────────────

@app.get("/api/rescue-optimize")
async def rescue_optimize(lat: float = 20.5, lon: float = 78.9):
    teams = []
    team_types = ["NDRF Unit", "Army Platoon", "Fire Brigade", "Coast Guard", "Civil Defense", "Red Cross", "Local Volunteers"]
    for i in range(random.randint(6, 12)):
        urgency_zone = random.choice(["Zone A - Critical", "Zone B - High", "Zone C - Medium", "Zone D - Low"])
        teams.append({
            "team_id": f"RSC-{random.randint(100, 999)}", "type": random.choice(team_types),
            "members": random.randint(4, 25),
            "lat": round(lat + random.uniform(-0.05, 0.05), 6), "lon": round(lon + random.uniform(-0.05, 0.05), 6),
            "assigned_zone": urgency_zone,
            "eta_min": random.randint(5, 90),
            "status": random.choice(["Deployed", "En Route", "Standby", "Returning"]),
            "equipment": random.sample(["Boats", "Ropes", "Medical Kit", "Stretcher", "Life Jackets", "Chainsaw", "Pump"], random.randint(2, 4)),
            "people_rescued": random.randint(0, 45),
            "efficiency_score": round(random.uniform(65, 99), 1)
        })
    teams.sort(key=lambda x: x["eta_min"])
    return {"total_teams": len(teams), "deployed": len([t for t in teams if t["status"] == "Deployed"]),
            "total_rescued": sum(t["people_rescued"] for t in teams),
            "avg_response_time_min": round(sum(t["eta_min"] for t in teams) / len(teams), 1),
            "optimization_gain_pct": round(random.uniform(20, 45), 1),
            "teams": teams}

# ─────────────────────────────────────────────────────────────
# 7. HYPERLOCAL FORECAST
# ─────────────────────────────────────────────────────────────

@app.get("/api/hyperlocal")
async def hyperlocal_forecast(lat: float, lon: float, grid_size: int = 5):
    grid = []
    for i in range(grid_size):
        for j in range(grid_size):
            cell_lat = round(lat + (i - grid_size // 2) * 0.002, 6)
            cell_lon = round(lon + (j - grid_size // 2) * 0.002, 6)
            drainage = random.choice(["Good", "Moderate", "Poor", "Blocked"])
            elevation = round(random.uniform(2, 25), 1)
            risk = round(random.uniform(10, 95), 1)
            if drainage == "Blocked": risk = min(100, risk + 25)
            if drainage == "Poor": risk = min(100, risk + 15)
            if elevation < 5: risk = min(100, risk + 20)
            grid.append({"lat": cell_lat, "lon": cell_lon, "risk_score": round(min(100, risk), 1), "drainage_status": drainage, "elevation_m": elevation, "rainfall_mm": round(random.uniform(0, 120), 1), "waterlog_depth_cm": round(random.uniform(0, 60), 1) if risk > 50 else 0})
    micro_weather = {"humidity_pct": round(random.uniform(60, 98), 1), "wind_speed_kmh": round(random.uniform(5, 80), 1), "cloud_cover_pct": round(random.uniform(40, 100), 1), "pressure_hpa": round(random.uniform(990, 1015), 1), "rainfall_intensity": random.choice(["Light", "Moderate", "Heavy", "Very Heavy", "Extreme"])}
    return {"grid": grid, "micro_weather": micro_weather, "total_cells": len(grid), "high_risk_cells": len([c for c in grid if c["risk_score"] > 70]), "avg_risk": round(sum(c["risk_score"] for c in grid) / len(grid), 1)}

# ─────────────────────────────────────────────────────────────
# 8. DRONE SWARM
# ─────────────────────────────────────────────────────────────

@app.get("/api/drone-status")
async def drone_status(lat: float = 20.5, lon: float = 78.9):
    drones = []
    statuses = ["Active", "Active", "Active", "Returning", "Charging", "Active"]
    names = ["Garuda-1", "Garuda-2", "Garuda-3", "Garuda-4", "Garuda-5", "Garuda-6"]
    for i in range(6):
        drones.append({"id": names[i], "status": statuses[i], "lat": round(lat + random.uniform(-0.05, 0.05), 6), "lon": round(lon + random.uniform(-0.05, 0.05), 6), "altitude_m": random.randint(50, 200), "battery_pct": random.randint(20, 100), "speed_kmh": round(random.uniform(20, 80), 1) if statuses[i] == "Active" else 0, "victims_detected": random.randint(0, 8), "water_spread_sqkm": round(random.uniform(0.5, 15), 2), "camera": "Thermal" if i % 2 == 0 else "RGB", "signal_strength": random.choice(["Strong", "Moderate", "Weak"])})
    return {"swarm_id": "GARUDA-SWARM-01", "total_drones": 6, "active": len([d for d in drones if d["status"] == "Active"]), "total_victims_detected": sum(d["victims_detected"] for d in drones), "total_water_spread_sqkm": round(sum(d["water_spread_sqkm"] for d in drones), 2), "drones": drones}

# ─────────────────────────────────────────────────────────────
# 9. 7-DAY HYDROGRAPH DAILY PROJECTION
# ─────────────────────────────────────────────────────────────

@app.get("/api/hydrograph-daily")
async def hydrograph_daily(lat: float, lon: float):
    days = []
    base_date = datetime.utcnow()
    base_water = round(random.uniform(1.5, 4.0), 2)
    
    for i in range(7):
        current_date = base_date + timedelta(days=i)
        growth = (i * 0.4) if i < 4 else (i * -0.2) # Simulate rise then fall
        water_level = round(base_water + growth + random.uniform(-0.2, 0.4), 2)
        rainfall = round(random.uniform(0, 80) if water_level > 4.5 else random.uniform(0, 20), 1)
        
        if water_level > 6.0: status, color = "DANGER", "critical"
        elif water_level > 4.5: status, color = "WATCH", "warning"
        else: status, color = "SAFE", "safe"
        
        trend = "Rising" if growth > 0 else "Falling" if growth < 0 else "Stable"
        
        days.append({
            "date": current_date.strftime("%b %d (%a)"),
            "water_level_m": water_level,
            "rainfall_mm": rainfall,
            "risk_status": status,
            "color_key": color,
            "trend": trend
        })
        
    return {
        "location": {"lat": lat, "lon": lon},
        "projection_period": "7 Days",
        "avg_risk": round(sum(d["water_level_m"] for d in days) / 7, 2),
        "daily_data": days
    }

# ─────────────────────────────────────────────────────────────
# 9. HUMAN BEHAVIOR PREDICTION
# ─────────────────────────────────────────────────────────────

@app.get("/api/behavior-prediction")
async def behavior_prediction(lat: float = 20.5, lon: float = 78.9):
    crowd_zones = []
    zone_types = ["Market Area", "Railway Station", "Bus Terminal", "Bridge Crossing", "Temple Complex", "Residential Colony", "School Zone", "Hospital Vicinity"]
    for i in range(random.randint(5, 10)):
        density = random.randint(100, 5000)
        panic_level = round(random.uniform(10, 95), 1)
        stampede_risk = round(min(100, panic_level * 0.7 + (density / 100)), 1)
        crowd_zones.append({
            "zone_id": f"CZ-{i+1:02d}", "zone_type": random.choice(zone_types),
            "lat": round(lat + random.uniform(-0.04, 0.04), 6), "lon": round(lon + random.uniform(-0.04, 0.04), 6),
            "crowd_density": density, "panic_level": panic_level,
            "stampede_risk": stampede_risk,
            "movement_direction": random.choice(["North", "South", "East", "West", "Scattered", "Converging"]),
            "predicted_flow_rate": random.randint(50, 500),
            "bottleneck": random.choice([True, False]),
            "recommendation": "Deploy crowd control" if stampede_risk > 60 else "Monitor" if stampede_risk > 30 else "Normal"
        })
    crowd_zones.sort(key=lambda x: x["stampede_risk"], reverse=True)
    return {"total_zones": len(crowd_zones), "high_risk_zones": len([z for z in crowd_zones if z["stampede_risk"] > 60]),
            "total_crowd_estimated": sum(z["crowd_density"] for z in crowd_zones),
            "prediction_accuracy": round(random.uniform(78, 96), 1), "zones": crowd_zones}

# ─────────────────────────────────────────────────────────────
# 10. HUMAN DETECTION & RESCUE
# ─────────────────────────────────────────────────────────────

@app.get("/api/human-detection")
async def human_detection(lat: float = 20.5, lon: float = 78.9):
    detections = []
    types = ["Adult", "Child", "Elderly", "Animal", "Group (3-5)", "Group (5+)"]
    urgencies = ["Critical", "High", "Medium", "Low"]
    for i in range(random.randint(8, 18)):
        det_type = random.choice(types)
        urgency = random.choices(urgencies, weights=[15, 30, 35, 20])[0]
        detections.append({"id": f"DET-{random.randint(1000, 9999)}", "type": det_type, "urgency": urgency, "lat": round(lat + random.uniform(-0.03, 0.03), 6), "lon": round(lon + random.uniform(-0.03, 0.03), 6), "confidence_pct": round(random.uniform(72, 99), 1), "water_depth_m": round(random.uniform(0.3, 3.0), 1), "time_detected": f"{random.randint(1, 45)} min ago", "needs_boat": random.choice([True, False]), "needs_airlift": urgency == "Critical" and random.choice([True, False])})
    detections.sort(key=lambda x: urgencies.index(x["urgency"]))
    return {"total_detections": len(detections), "critical": len([d for d in detections if d["urgency"] == "Critical"]), "ndrf_dispatched": random.randint(2, 6), "rescue_boats": random.randint(3, 10), "helicopters": random.randint(0, 3), "detections": detections}

# ─────────────────────────────────────────────────────────────
# 11. MESH NETWORK
# ─────────────────────────────────────────────────────────────

@app.get("/api/mesh-network")
async def mesh_network():
    nodes = []
    for i in range(random.randint(12, 25)):
        nodes.append({"id": f"NODE-{i+1:03d}", "type": random.choice(["Phone", "Relay", "Hub", "Phone", "Phone"]), "status": random.choices(["Online", "Offline", "Weak"], weights=[60, 15, 25])[0], "peers": random.randint(1, 6), "messages_relayed": random.randint(0, 150), "signal_dbm": random.randint(-90, -30), "battery_pct": random.randint(10, 100)})
    online = len([n for n in nodes if n["status"] == "Online"])
    return {"network_id": "MESH-FLOOD-01", "total_nodes": len(nodes), "online_nodes": online, "total_messages": sum(n["messages_relayed"] for n in nodes), "coverage_radius_km": round(online * 0.3, 1), "internet_available": False, "emergency_broadcasts": random.randint(5, 30), "nodes": nodes}

# ─────────────────────────────────────────────────────────────
# 12. EMOTIONAL AI (Unique Feature)
# ─────────────────────────────────────────────────────────────

@app.get("/api/emotional-ai")
async def emotional_ai(user_message: str = "I'm scared, water is rising"):
    stress_keywords = {"scared": 80, "help": 70, "drowning": 95, "trapped": 90, "dying": 98, "panic": 75, "lost": 60, "alone": 65, "dark": 55, "cold": 50, "rising": 70, "emergency": 85, "children": 90, "family": 70, "can't": 65}
    stress_level = 30
    for word, score in stress_keywords.items():
        if word.lower() in user_message.lower():
            stress_level = max(stress_level, score)

    if stress_level > 80:
        response = "I understand you're in a very difficult situation. Help is on the way. Please stay calm and keep your phone dry. If water is rising, move to the highest point available — rooftop or upper floor. You are NOT alone. Emergency teams have been notified of your location."
        guidance_type = "CRISIS SUPPORT"
        resources = ["Breathing exercise: Inhale for 4 sec, hold 4 sec, exhale 4 sec", "Emergency contact: 112", "Keep flashlight on for rescue teams", "Signal for help from elevated position"]
    elif stress_level > 50:
        response = "I can sense you're worried. That's completely natural in this situation. Please know that monitoring systems are active and rescue teams are deployed in your area. Stay indoors if possible and away from windows. Keep essential items ready."
        guidance_type = "CALMING GUIDANCE"
        resources = ["Pack essentials: water, phone, documents, medicine", "Stay on upper floors", "Keep emergency radio on", "Inform family of your location"]
    else:
        response = "You're doing well by staying informed. The situation is being monitored continuously. Keep checking for updates and follow official instructions. Your preparedness is your strength."
        guidance_type = "REASSURANCE"
        resources = ["Stay updated via official channels", "Help neighbors if safe to do so", "Keep phone charged", "Follow evacuation routes if advised"]

    return {
        "user_message": user_message, "stress_level": stress_level,
        "emotional_state": "Severe Distress" if stress_level > 80 else "Anxious" if stress_level > 50 else "Alert",
        "ai_response": response, "guidance_type": guidance_type, "resources": resources,
        "professional_help_recommended": stress_level > 85,
        "helpline": "iCall: 9152987821 | Vandrevala Foundation: 1860-2662-345"
    }

# ─────────────────────────────────────────────────────────────
# 13. BLOCKCHAIN RELIEF
# ─────────────────────────────────────────────────────────────

@app.get("/api/blockchain-relief")
async def blockchain_relief():
    transactions = []
    categories = ["Funds", "Food Packets", "Medicine", "Clothing", "Blankets", "Water Bottles", "Tarpaulins"]
    sources = ["PM Relief Fund", "State Govt.", "Red Cross", "UNICEF", "Private Donor", "NGO Pool", "CSR Fund"]
    destinations = ["Camp A - Bihar", "Camp B - Assam", "Camp C - Kerala", "District HQ", "Mobile Unit", "Village Cluster"]
    for i in range(random.randint(15, 25)):
        cat = random.choice(categories)
        amt = random.randint(5000, 500000) if cat == "Funds" else random.randint(50, 5000)
        tx_hash = hashlib.sha256(f"tx-{i}-{time.time()}".encode()).hexdigest()[:16]
        transactions.append({"tx_hash": f"0x{tx_hash}", "block": random.randint(10000, 99999), "category": cat, "amount": amt, "unit": "INR" if cat == "Funds" else "units", "source": random.choice(sources), "destination": random.choice(destinations), "status": random.choices(["Delivered", "In Transit", "Verified", "Pending"], weights=[40, 25, 20, 15])[0], "timestamp": (datetime.utcnow() - timedelta(hours=random.randint(1, 72))).isoformat() + "Z"})
    total_funds = sum(t["amount"] for t in transactions if t["category"] == "Funds")
    return {"chain_id": "FLOODRELIEF-CHAIN", "total_transactions": len(transactions), "total_funds_inr": total_funds, "transparency_score": round(random.uniform(92, 99.5), 1), "verified_pct": round(len([t for t in transactions if t["status"] in ["Delivered", "Verified"]]) / len(transactions) * 100, 1), "transactions": transactions}

# ─────────────────────────────────────────────────────────────
# 14. HEALTH RISK
# ─────────────────────────────────────────────────────────────

@app.get("/api/health-risk")
async def health_risk(lat: float = 20.5, lon: float = 78.9):
    diseases = [
        {"name": "Dengue", "risk_pct": round(random.uniform(20, 85), 1), "cases_predicted": random.randint(50, 800), "peak_day": random.randint(5, 20), "prevention": "Remove stagnant water, use mosquito nets"},
        {"name": "Cholera", "risk_pct": round(random.uniform(15, 75), 1), "cases_predicted": random.randint(20, 400), "peak_day": random.randint(3, 15), "prevention": "Boil drinking water, maintain hygiene"},
        {"name": "Malaria", "risk_pct": round(random.uniform(10, 60), 1), "cases_predicted": random.randint(30, 500), "peak_day": random.randint(7, 25), "prevention": "Use mosquito repellent, drain water bodies"},
        {"name": "Leptospirosis", "risk_pct": round(random.uniform(15, 70), 1), "cases_predicted": random.randint(10, 200), "peak_day": random.randint(4, 18), "prevention": "Avoid wading in flood water, wear boots"},
        {"name": "Typhoid", "risk_pct": round(random.uniform(10, 55), 1), "cases_predicted": random.randint(20, 300), "peak_day": random.randint(5, 20), "prevention": "Drink only purified water, get vaccinated"},
    ]
    diseases.sort(key=lambda x: x["risk_pct"], reverse=True)
    return {"location": {"lat": lat, "lon": lon}, "water_contamination_index": round(random.uniform(30, 90), 1), "sanitation_score": round(random.uniform(20, 80), 1), "diseases": diseases, "total_predicted_cases": sum(d["cases_predicted"] for d in diseases), "alert_level": "CRITICAL" if diseases[0]["risk_pct"] > 70 else "WARNING" if diseases[0]["risk_pct"] > 40 else "MODERATE"}

# ─────────────────────────────────────────────────────────────
# 15. TRAFFIC & ROUTES
# ─────────────────────────────────────────────────────────────

@app.get("/api/traffic-routes")
async def traffic_routes(lat: float = 20.5, lon: float = 78.9):
    blocked_roads = [{"road_name": random.choice(["NH-44", "SH-12", "MG Road", "Ring Road", "Canal Road", "Station Road", "Market Street", "Bridge Bypass"]), "lat": round(lat + random.uniform(-0.04, 0.04), 6), "lon": round(lon + random.uniform(-0.04, 0.04), 6), "reason": random.choice(["Waterlogged", "Submerged", "Debris", "Bridge Damaged"]), "depth_cm": random.randint(15, 150), "status": random.choice(["Closed", "Restricted"])} for _ in range(random.randint(5, 12))]
    evac_routes = [{"route_id": f"EVAC-{i+1}", "name": f"Route {chr(65+i)} — Safe Corridor", "distance_km": round(random.uniform(2, 15), 1), "eta_min": random.randint(10, 60), "safety_score": round(random.uniform(70, 98), 1), "waypoints": [{"lat": round(lat + random.uniform(-0.02, 0.02), 6), "lon": round(lon + random.uniform(-0.02, 0.02), 6)} for _ in range(4)], "congestion": random.choice(["Low", "Moderate", "High"])} for i in range(3)]
    evac_routes.sort(key=lambda x: x["safety_score"], reverse=True)
    return {"blocked_roads": blocked_roads, "evacuation_routes": evac_routes, "total_blocked": len(blocked_roads), "recommended_route": evac_routes[0]["route_id"]}

# ─────────────────────────────────────────────────────────────
# 16. INFRASTRUCTURE WEAKNESS DETECTION
# ─────────────────────────────────────────────────────────────

@app.get("/api/infrastructure")
async def infrastructure_suggestions(lat: float = 20.5, lon: float = 78.9):
    suggestions = [
        {"type": "Drainage Upgrade", "priority": "Critical", "description": "Storm drain capacity insufficient for 100mm/hr rainfall. Install 1200mm diameter pipes.", "cost_cr": round(random.uniform(5, 50), 1), "impact_score": round(random.uniform(75, 95), 1), "timeline_months": random.randint(6, 24)},
        {"type": "Flood Wall", "priority": "High", "description": "Construct 3m reinforced concrete flood wall along river embankment.", "cost_cr": round(random.uniform(10, 80), 1), "impact_score": round(random.uniform(80, 98), 1), "timeline_months": random.randint(12, 36)},
        {"type": "Weak Bridge Alert", "priority": "Critical", "description": "Bridge B-14 shows structural fatigue. Max load exceeded during floods.", "cost_cr": round(random.uniform(8, 40), 1), "impact_score": round(random.uniform(85, 99), 1), "timeline_months": random.randint(3, 12)},
        {"type": "Building Reinforcement", "priority": "High", "description": "42 buildings in Sector 7 have foundation weakness. Retrofitting required.", "cost_cr": round(random.uniform(5, 30), 1), "impact_score": round(random.uniform(70, 90), 1), "timeline_months": random.randint(6, 18)},
        {"type": "Road Elevation", "priority": "Medium", "description": "Raise road by 1.5m in low-lying stretch to prevent waterlogging.", "cost_cr": round(random.uniform(2, 20), 1), "impact_score": round(random.uniform(60, 85), 1), "timeline_months": random.randint(3, 12)},
        {"type": "Early Warning Tower", "priority": "High", "description": "Install solar-powered flood siren towers with 5km radius.", "cost_cr": round(random.uniform(0.5, 5), 1), "impact_score": round(random.uniform(85, 99), 1), "timeline_months": random.randint(1, 6)},
    ]
    return {"location": {"lat": lat, "lon": lon}, "suggestions": suggestions, "total_cost_cr": round(sum(s["cost_cr"] for s in suggestions), 1), "avg_impact": round(sum(s["impact_score"] for s in suggestions) / len(suggestions), 1), "flood_vulnerability_index": round(random.uniform(40, 90), 1)}

# ─────────────────────────────────────────────────────────────
# 17. ENVIRONMENT
# ─────────────────────────────────────────────────────────────

@app.get("/api/environment")
async def environment_monitoring(lat: float = 20.5, lon: float = 78.9):
    crops = ["Rice", "Wheat", "Cotton", "Sugarcane", "Jute", "Maize"]
    crop_damage = [{"crop": c, "damage_pct": round(random.uniform(10, 90), 1), "area_hectares": random.randint(50, 5000), "loss_cr": round(random.uniform(1, 50), 1)} for c in crops]
    return {"soil_erosion": {"index": round(random.uniform(20, 85), 1), "status": random.choice(["Severe", "Moderate", "Low"]), "topsoil_loss_cm": round(random.uniform(0.5, 8), 1)}, "crop_damage": crop_damage, "total_crop_loss_cr": round(sum(c["loss_cr"] for c in crop_damage), 1), "water_quality": {"ph": round(random.uniform(5.5, 8.5), 1), "turbidity_ntu": round(random.uniform(50, 500), 1), "dissolved_oxygen_mgl": round(random.uniform(2, 8), 1), "status": random.choice(["Poor", "Moderate", "Acceptable"])}, "biodiversity_impact": {"species_at_risk": random.randint(5, 30), "habitat_loss_sqkm": round(random.uniform(5, 200), 1), "recovery_months": random.randint(6, 36)}, "forest_damage_pct": round(random.uniform(5, 45), 1)}

# ─────────────────────────────────────────────────────────────
# 18. INSURANCE CLAIMS
# ─────────────────────────────────────────────────────────────

@app.post("/api/insurance-claim")
async def insurance_claim(data: dict):
    claim_id = f"CLM-{random.randint(100000, 999999)}"
    damage_type = data.get("damage_type", "Property")
    cats = {"Property": (50000, 2500000), "Vehicle": (20000, 800000), "Crop": (10000, 500000), "Livestock": (5000, 200000)}
    mn, mx = cats.get(damage_type, (50000, 2500000))
    estimated_damage = random.randint(mn, mx)
    payout = int(estimated_damage * random.uniform(0.6, 0.9))
    return {"claim_id": claim_id, "status": "Processing", "damage_type": damage_type, "satellite_verified": True, "damage_score": round(random.uniform(40, 95), 1), "estimated_damage_inr": estimated_damage, "approved_payout_inr": payout, "processing_time_hours": random.randint(2, 48), "documents_required": ["Aadhaar Card", "Property Deed", "Photos", "FIR Copy"] if damage_type == "Property" else ["ID Proof", "Registration", "Photos"]}

# ─────────────────────────────────────────────────────────────
# 19. POWER & ELECTRICITY RISK MONITORING
# ─────────────────────────────────────────────────────────────

@app.get("/api/power-risk")
async def power_risk(lat: float = 20.5, lon: float = 78.9):
    zones = []
    for i in range(random.randint(5, 12)):
        water_contact = random.choice([True, False, True, True])
        zones.append({
            "zone_id": f"ELEC-{i+1:02d}",
            "type": random.choice(["Transformer", "Junction Box", "Overhead Line", "Substation", "Street Light", "Power Cable"]),
            "lat": round(lat + random.uniform(-0.04, 0.04), 6), "lon": round(lon + random.uniform(-0.04, 0.04), 6),
            "voltage_kv": random.choice([0.4, 11, 33, 66, 132]),
            "water_contact": water_contact,
            "electrocution_risk": "EXTREME" if water_contact and random.random() > 0.3 else "HIGH" if water_contact else "LOW",
            "shutdown_status": random.choice(["Active - DANGER", "Shutdown", "Pending Shutdown"]) if water_contact else "Safe",
            "flood_depth_m": round(random.uniform(0.2, 2.5), 1) if water_contact else 0,
            "affected_households": random.randint(50, 2000)
        })
    extreme_zones = len([z for z in zones if z["electrocution_risk"] == "EXTREME"])
    return {"total_electrical_zones": len(zones), "extreme_risk": extreme_zones,
            "shutdown_recommended": extreme_zones, "total_affected_households": sum(z["affected_households"] for z in zones),
            "grid_status": "PARTIALLY ISOLATED" if extreme_zones > 0 else "NORMAL", "zones": zones}

# ─────────────────────────────────────────────────────────────
# 20. AI POLICY SUGGESTION (Government Level)
# ─────────────────────────────────────────────────────────────

@app.get("/api/policy-ai")
async def policy_ai():
    policies = [
        {"id": "POL-001", "title": "Mandatory Flood Insurance in Zone A", "category": "Financial", "priority": "Critical",
         "description": "Based on 5-year flood data, all properties in Zone A (river proximity < 2km) should have mandatory flood insurance coverage.",
         "impact_population": random.randint(100000, 500000), "estimated_savings_cr": round(random.uniform(50, 500), 1),
         "implementation_months": random.randint(6, 18), "confidence": round(random.uniform(85, 98), 1),
         "data_sources": ["Satellite imagery", "Historical flood records", "Property registrations", "Insurance claim data"]},
        {"id": "POL-002", "title": "River Buffer Zone Regulation", "category": "Urban Planning", "priority": "Critical",
         "description": "No new construction should be permitted within 500m of river banks. Existing structures need retrofitting.",
         "impact_population": random.randint(50000, 200000), "estimated_savings_cr": round(random.uniform(100, 1000), 1),
         "implementation_months": random.randint(12, 36), "confidence": round(random.uniform(80, 95), 1),
         "data_sources": ["Terrain analysis", "Building permits", "Flood simulation models"]},
        {"id": "POL-003", "title": "Smart Drainage Investment Program", "category": "Infrastructure", "priority": "High",
         "description": "AI analysis shows 65% of urban flooding is due to inadequate drainage. Allocate ₹2000 Cr for smart drainage upgrades.",
         "impact_population": random.randint(200000, 1000000), "estimated_savings_cr": round(random.uniform(200, 2000), 1),
         "implementation_months": random.randint(24, 48), "confidence": round(random.uniform(88, 97), 1),
         "data_sources": ["Drainage capacity models", "Rainfall patterns", "Waterlogging reports"]},
        {"id": "POL-004", "title": "Community CERT Program Expansion", "category": "Emergency Response", "priority": "High",
         "description": "Expand Community Emergency Response Teams to all flood-prone villages. Train 50,000 volunteers.",
         "impact_population": random.randint(500000, 2000000), "estimated_savings_cr": round(random.uniform(30, 200), 1),
         "implementation_months": random.randint(6, 24), "confidence": round(random.uniform(82, 94), 1),
         "data_sources": ["Response time analysis", "Casualty data", "Community readiness scores"]},
        {"id": "POL-005", "title": "Early Warning System Modernization", "category": "Technology", "priority": "Critical",
         "description": "Deploy IoT sensors across 5000 river points with AI-based 72-hour prediction. Current system has only 24-hour lead time.",
         "impact_population": random.randint(1000000, 5000000), "estimated_savings_cr": round(random.uniform(500, 5000), 1),
         "implementation_months": random.randint(12, 30), "confidence": round(random.uniform(90, 99), 1),
         "data_sources": ["Current warning system gaps", "Technology benchmarks", "International best practices"]},
    ]
    return {"total_recommendations": len(policies), "critical_count": len([p for p in policies if p["priority"] == "Critical"]),
            "total_potential_savings_cr": round(sum(p["estimated_savings_cr"] for p in policies), 1),
            "total_impact_population": sum(p["impact_population"] for p in policies),
            "analysis_engine": "FloodSense AI PolicyAI v2.0", "policies": policies}

# ─────────────────────────────────────────────────────────────
# 21. ZERO-NETWORK SURVIVAL MODE
# ─────────────────────────────────────────────────────────────

@app.get("/api/survival-mode")
async def survival_mode(lat: float = 20.5, lon: float = 78.9):
    return {
        "mode": "ZERO-NETWORK SURVIVAL",
        "offline_maps": {"status": "Cached", "coverage_km": 50, "last_updated": (datetime.utcnow() - timedelta(hours=random.randint(1, 12))).isoformat() + "Z"},
        "mesh_network": {"active": True, "nearby_devices": random.randint(3, 15), "messages_queued": random.randint(0, 10)},
        "preloaded_data": {
            "shelters": [{"name": f"Shelter {chr(65+i)}", "distance_km": round(random.uniform(0.5, 5), 1), "direction": random.choice(["N", "NE", "E", "SE", "S", "SW", "W", "NW"]), "capacity": random.randint(50, 500)} for i in range(5)],
            "hospitals": [{"name": f"Hospital {chr(65+i)}", "distance_km": round(random.uniform(1, 10), 1), "direction": random.choice(["N", "NE", "E", "SE", "S", "SW", "W", "NW"])} for i in range(3)],
            "evacuation_routes": [{"name": f"Route {chr(65+i)}", "distance_km": round(random.uniform(2, 8), 1), "terrain": random.choice(["Road", "Path", "Elevated"])} for i in range(3)]
        },
        "emergency_contacts": [{"service": "NDRF", "number": "011-24363260"}, {"service": "Emergency", "number": "112"}, {"service": "Ambulance", "number": "108"}, {"service": "Police", "number": "100"}],
        "survival_tips": [
            "Move to the highest point in your building",
            "Signal for help with flashlight or bright cloth",
            "Do NOT walk through flowing water",
            "Purify water by boiling for 1 minute",
            "Conserve phone battery — turn off unnecessary apps",
            "Stay away from electrical equipment and fallen wires",
            "If trapped, tap on pipes or walls to signal rescuers"
        ],
        "battery_saver_mode": True,
        "last_known_risk_level": random.choice(["Critical", "High", "Moderate"])
    }

# ─────────────────────────────────────────────────────────────
# REMAINING EXISTING ENDPOINTS
# ─────────────────────────────────────────────────────────────

@app.get("/api/quiz")
async def get_quiz(count: int = 5):
    QUIZ_BANK = [
        {"q": "What is the first thing you should do during a flood warning?", "options": ["Go to higher ground", "Take photos", "Drive through water", "Wait outside"], "answer": 0, "explanation": "Always move to higher ground immediately."},
        {"q": "How deep does water need to be to sweep away a car?", "options": ["2 feet", "6 inches", "5 feet", "10 feet"], "answer": 0, "explanation": "Just 2 feet of moving water can float most vehicles."},
        {"q": "Which disease is most common after floods in India?", "options": ["Dengue", "Flu", "Diabetes", "Asthma"], "answer": 0, "explanation": "Dengue spreads rapidly due to stagnant water."},
        {"q": "What should you avoid during a flood?", "options": ["Walking in flood water", "Staying indoors", "Listening to radio", "Stocking food"], "answer": 0, "explanation": "Flood water carries debris, chemicals, and electrical hazards."},
        {"q": "Which Indian state has the most frequent floods?", "options": ["Assam", "Rajasthan", "Gujarat", "Tamil Nadu"], "answer": 0, "explanation": "Assam faces annual flooding from the Brahmaputra."},
        {"q": "What is the NDRF?", "options": ["National Disaster Response Force", "National Defense Research Foundation", "Natural Disaster Relief Fund", "None"], "answer": 0, "explanation": "NDRF is India's specialized disaster response force."},
        {"q": "During floods, drinking water should be:", "options": ["Boiled or purified", "From the tap", "From the river", "From open wells"], "answer": 0, "explanation": "All water may be contaminated during floods."},
        {"q": "India's emergency number is:", "options": ["112", "100", "911", "108"], "answer": 0, "explanation": "112 is India's unified emergency number."},
        {"q": "Flash floods are caused by:", "options": ["Heavy rainfall in short time", "Slow drizzle", "Snowfall", "Earthquake"], "answer": 0, "explanation": "Flash floods occur from intense short-period rainfall."},
        {"q": "Flood insurance should be purchased:", "options": ["Before flood season", "During the flood", "After the flood", "Never"], "answer": 0, "explanation": "Insurance must be purchased before disasters."},
    ]
    questions = random.sample(QUIZ_BANK, min(count, len(QUIZ_BANK)))
    shuffled = []
    for q in questions:
        correct = q["options"][q["answer"]]
        opts = q["options"][:]
        random.shuffle(opts)
        shuffled.append({"question": q["q"], "options": opts, "correct_index": opts.index(correct), "explanation": q["explanation"]})
    return {"questions": shuffled, "total": len(shuffled), "time_limit_sec": 120}

@app.get("/api/wearable-status")
async def wearable_status():
    devices = []
    names = ["Ravi K.", "Priya S.", "Mohan R.", "Sunita D.", "Amit P.", "Lakshmi N.", "Kiran J.", "Deepa M."]
    for i, name in enumerate(names):
        devices.append({"id": f"WB-{1000+i}", "wearer": name, "status": random.choices(["Active", "Alert Sent", "Offline", "Low Battery"], weights=[50, 20, 15, 15])[0], "battery_pct": random.randint(5, 100), "last_heartbeat": f"{random.randint(1, 30)} sec ago", "flood_risk_nearby": random.choice([True, False]), "vibration_sent": random.choice([True, False]), "gps_lat": round(20.5 + random.uniform(-0.1, 0.1), 6), "gps_lon": round(78.9 + random.uniform(-0.1, 0.1), 6)})
    return {"total_devices": len(devices), "active": len([d for d in devices if d["status"] in ["Active", "Alert Sent"]]), "alerts_sent_today": random.randint(5, 50), "devices": devices}

# ─────────────────────────────────────────────────────────────
# 22. AI SATELLITE SENTINEL
# ─────────────────────────────────────────────────────────────

@app.get("/api/satellite-intelligence")
async def satellite_intelligence(lat: float, lon: float):
    # Simulated satellite pass data
    satellites = ["SENSE-NET-01", "SENTINEL-2B", "LANDSAT-9", "RISAT-1A"]
    sensors = ["SAR (Synthetic Aperture Radar)", "Multispectral", "Hyperspectral", "Thermal Infrared"]
    
    analysis_points = []
    types = ["Flooded Building", "Blocked Road", "Vegetation Saturation", "Debris Accumulation", "High Soil Moisture"]
    for i in range(random.randint(5, 12)):
        analysis_points.append({
            "id": f"SAT-{random.randint(100, 999)}",
            "type": random.choice(types),
            "lat": round(lat + random.uniform(-0.02, 0.02), 6),
            "lon": round(lon + random.uniform(-0.02, 0.02), 6),
            "confidence": round(random.uniform(85, 99.8), 1),
            "severity": random.choice(["Critical", "High", "Medium"]),
            "last_scan": f"{random.randint(5, 120)} min ago"
        })
    
    return {
        "satellite": random.choice(satellites),
        "sensor_mode": random.choice(sensors),
        "resolution": "0.3m/pixel",
        "revisit_period": "3.5 hours",
        "cloud_cover": f"{random.randint(0, 45)}%",
        "ground_sample_dist": "25cm",
        "analysis_points": analysis_points,
        "total_points": len(analysis_points),
        "processing_latency_ms": random.randint(150, 450),
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }

# ─────────────────────────────────────────────────────────────
# 23. ADVANCED PREDICTION ENGINE
# ─────────────────────────────────────────────────────────────

@app.get("/api/prediction-engine")
async def prediction_engine(lat: float, lon: float):
    # Historical baseline vs forecasting
    historical = [round(random.uniform(5, 25), 1) for _ in range(7)] # Last 7 days water levels
    forecast = [round(historical[-1] + random.uniform(-2, 5), 1) for _ in range(7)] # Next 7 days
    
    return {
        "unit": "meters",
        "historical_levels": historical,
        "predicted_levels": forecast,
        "confidence_index": round(random.uniform(85, 99), 1),
        "risk_trend": "Increasing" if forecast[-1] > historical[-1] else "Stable",
        "anomaly_detected": forecast[-1] > 20,
        "data_sources": ["IMD Rainfall", "CWC Gauge", "Historical Records (1990-2025)"]
    }

# ─────────────────────────────────────────────────────────────
# 24. SATELLITE IMAGE COMPARISON
# ─────────────────────────────────────────────────────────────

@app.get("/api/satellite-comparison")
async def satellite_comparison(lat: float, lon: float):
    return {
        "before_url": "https://images.unsplash.com/photo-1500382017468-9049fee7473d?auto=format&fit=crop&w=800&q=60", # Dry landscape
        "after_url": "https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=800&q=60", # Flooded area
        "before_date": "2024-03-10",
        "after_date": "2026-04-10",
        "change_detected_pct": round(random.uniform(30, 85), 1),
        "submerged_structures": random.randint(5, 50),
        "vegetation_loss_pct": round(random.uniform(10, 40), 1)
    }

# ─────────────────────────────────────────────────────────────
# 25. ANTI-GRAVITY DRONE MISSIONS
# ─────────────────────────────────────────────────────────────

@app.get("/api/drone-supply-mission")
async def drone_supply_mission(lat: float, lon: float, item: str = "Medical Kit"):
    mission_id = f"AG-DRN-{random.randint(1000, 9999)}"
    return {
        "mission_id": mission_id,
        "drone_type": "AG-1000 Anti-Gravity Lifter",
        "gravity_comp_status": "Active (1.0G Output)",
        "payload": item,
        "weight_kg": 25.5,
        "eta_min": random.randint(5, 15),
        "status": "In Flight",
        "battery_optimized": True,
        "target_lock": {"lat": lat, "lon": lon}
    }

# ─────────────────────────────────────────────────────────────
# 26. ADMIN DASHBOARD & ALERTS
# ─────────────────────────────────────────────────────────────

@app.get("/api/admin/system-stats")
async def admin_system_stats():
    return {
        "active_victims": random.randint(50, 500),
        "total_responders": random.randint(200, 1000),
        "rescue_efficiency": f"{random.randint(85, 99)}%",
        "infrastructure_vulnerability": f"{random.randint(10, 40)}%",
        "avg_response_time": f"{random.randint(8, 25)} min",
        "system_latency": "14ms",
        "uptime": "99.99%",
        "connected_drones": 24,
        "mesh_nodes_active": 156
    }

@app.post("/api/admin/broadcast-alert")
async def broadcast_alert(data: dict):
    # Simulated broadcast
    return {
        "status": "BROADCAST_COMPLETE",
        "alert_id": f"ALRT-{random.randint(1000, 9999)}",
        "message": data.get("message", "Evacuation Alert"),
        "reached_users": random.randint(5000, 50000),
        "delivery_channels": ["SMS", "App Push", "Outdoor Sirens", "Radio"],
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }

# ─────────────────────────────────────────────────────────────
# 27. AUTOMATED GRID-BASED FLOOD PREDICTION
# ─────────────────────────────────────────────────────────────

@app.get("/api/auto-grid-analysis")
async def auto_grid_analysis():
    # Mocking data for grid cells
    grids_data = [
        {"id": "GRID-A1", "lat": 20.51, "lon": 78.91, "rainfall": 120, "water": True, "elevation": 5, "water_body": True, "drainage": "Poor"},
        {"id": "GRID-A2", "lat": 20.52, "lon": 78.92, "rainfall": 20, "water": True, "elevation": 15, "water_body": False, "drainage": "Good"},
        {"id": "GRID-B1", "lat": 20.53, "lon": 78.93, "rainfall": 65, "water": False, "elevation": 8, "water_body": False, "drainage": "Moderate"},
        {"id": "GRID-B2", "lat": 20.54, "lon": 78.94, "rainfall": 10, "water": False, "elevation": 45, "water_body": False, "drainage": "Good"},
        {"id": "GRID-C1", "lat": 20.55, "lon": 78.95, "rainfall": 110, "water": False, "elevation": 12, "water_body": True, "drainage": "Good"},
    ]
    
    results = []
    
    for data in grids_data:
        risk_level = "Low Flood Risk"
        reason = "Normal conditions"
        color = "GREEN"
        
        if data["water"]:
            if data["rainfall"] >= 100:
                risk_level = "High Flood Risk"
                reason = "Water detected + High rainfall (Flood Detected)"
                color = "RED"
            else:
                risk_level = "Medium Flood Risk"
                reason = "Water detected but low rainfall (Possible drainage issue or upstream flow)"
                color = "YELLOW"
        else:
            if data["elevation"] < 10 and data["rainfall"] >= 50:
                if data["rainfall"] >= 100 or data["drainage"] == "Poor":
                     risk_level = "High Flood Risk"
                     reason = "Low elevation + High rainfall / Poor drainage"
                     color = "RED"
                else:
                     risk_level = "Medium Flood Risk"
                     reason = "Low elevation + Moderate rainfall (Flood risk)"
                     color = "YELLOW"
            elif data["water_body"] and data["rainfall"] >= 80:
                 risk_level = "Medium Flood Risk"
                 reason = "Proximity to water body + High rainfall"
                 color = "YELLOW"
            else:
                risk_level = "Low Flood Risk"
                reason = "No immediate flood indicators detected"
                color = "GREEN"
                
        results.append({
            "grid_id": data["id"],
            "lat": data["lat"],
            "lon": data["lon"],
            "risk_level": risk_level,
            "reason": reason,
            "color": color,
            "metrics": {
                "rainfall_mm": data["rainfall"],
                "elevation_m": data["elevation"],
                "water_body": data["water_body"],
                "drainage_status": data["drainage"]
            }
        })

    return {
        "status": "success",
        "description": "Automated regional scan for flood risks without manual input",
        "total_grids_scanned": len(results),
        "high_risk_grids": len([r for r in results if r["risk_level"] == "High Flood Risk"]),
        "grids": results
    }

# Serve Frontend
app.mount("/", StaticFiles(directory="../frontend", html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
