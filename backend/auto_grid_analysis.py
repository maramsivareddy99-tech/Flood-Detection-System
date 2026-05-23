import random

def analyze_grid(grid_id, rainfall_mm, water_detected, elevation_m, water_body_proximity, drainage_status):
    risk_level = "Low Flood Risk"
    reason = "Normal conditions"
    
    # 3. Apply detection logic & 4. Classify
    if water_detected:
        if rainfall_mm >= 100:
            risk_level = "High Flood Risk"
            reason = "Water detected + High rainfall (Flood Detected)"
        else:
            risk_level = "Medium Flood Risk"
            reason = "Water detected but low rainfall (Possible drainage issue or upstream flow)"
    else:
        if elevation_m < 10 and rainfall_mm >= 50:
            if rainfall_mm >= 100 or drainage_status == "Poor":
                 risk_level = "High Flood Risk"
                 reason = "Low elevation + High rainfall / Poor drainage"
            else:
                 risk_level = "Medium Flood Risk"
                 reason = "Low elevation + Moderate rainfall (Flood risk)"
        elif water_body_proximity and rainfall_mm >= 80:
             risk_level = "Medium Flood Risk"
             reason = "Proximity to water body + High rainfall"
        else:
            risk_level = "Low Flood Risk"
            reason = "No immediate flood indicators detected"
            
    return {"Grid_ID": grid_id, "Risk_Level": risk_level, "Reason": reason}

def run_auto_analysis():
    # 1. Divide region into grid-based areas (Auto-generated mock grid)
    print("--- AUTOMATED GRID-BASED FLOOD PREDICTION ENGINE ---\n")
    print("Initializing regional scan...\n")
    
    # 2. Mocking data for 5 different grid cells
    grids_data = [
        {"id": "GRID-A1", "rainfall": 120, "water": True, "elevation": 5, "water_body": True, "drainage": "Poor"},
        {"id": "GRID-A2", "rainfall": 20, "water": True, "elevation": 15, "water_body": False, "drainage": "Good"},
        {"id": "GRID-B1", "rainfall": 65, "water": False, "elevation": 8, "water_body": False, "drainage": "Moderate"},
        {"id": "GRID-B2", "rainfall": 10, "water": False, "elevation": 45, "water_body": False, "drainage": "Good"},
        {"id": "GRID-C1", "rainfall": 110, "water": False, "elevation": 12, "water_body": True, "drainage": "Good"},
    ]
    
    results = []
    
    # Process each grid automatically without user location input
    for data in grids_data:
        res = analyze_grid(
            grid_id=data["id"],
            rainfall_mm=data["rainfall"],
            water_detected=data["water"],
            elevation_m=data["elevation"],
            water_body_proximity=data["water_body"],
            drainage_status=data["drainage"]
        )
        results.append(res)
        
    # 5. & 6. Output structured, map-ready JSON-like format
    print(f"{'GRID/AREA ID':<15} | {'RISK LEVEL':<20} | {'REASON FOR CLASSIFICATION'}")
    print("-" * 100)
    for r in results:
        print(f"[{r['Grid_ID']:<13}] | {r['Risk_Level']:<20} | {r['Reason']}")
    
    print("\n[INFO] Scan complete. Output is structured and map-ready.")

if __name__ == '__main__':
    run_auto_analysis()
