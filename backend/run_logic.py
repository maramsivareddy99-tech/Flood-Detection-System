def detect_flood(area, rainfall_mm, water_presence_detected):
    # Classify rainfall based on the defined rules
    if rainfall_mm < 50:
        rainfall_level = "Low"
    elif 50 <= rainfall_mm <= 100:
        rainfall_level = "Moderate"
    else:
        rainfall_level = "Heavy"
    
    water_presence = "YES" if water_presence_detected else "NO"
    flood_status = "NO"
    reason = "Normal conditions or no threat detected."

    # Core Detection Logic
    if water_presence_detected:
        if rainfall_mm >= 50:  # Rainfall > Threshold (Moderate or Heavy)
            flood_status = "YES"
            reason = "Rainfall-Induced Flood"
        else:                  # Rainfall LOW
            flood_status = "YES"
            reason = "Drainage / External Source (Dam Release, Upstream Flow)"
    else:
        # Water Detected == NO
        flood_status = "NO"
        reason = "No Flood"

    # Print output matching the requested format
    print(f"Area: {area}")
    print(f"Rainfall level: {rainfall_level} ({rainfall_mm} mm)")
    print(f"Water presence: {water_presence}")
    print(f"Flood status: {flood_status}")
    print(f"Reason for flood: {reason}")
    print("-" * 40)


if __name__ == "__main__":
    print("=" * 40)
    print("   AI FLOOD DETECTION ENGINE STATUS   ")
    print("=" * 40 + "\n")
    
    # Test Scenario 1: Heavy Rain & Water Detected
    detect_flood(
        area="Coastal District Zone A", 
        rainfall_mm=145, 
        water_presence_detected=True
    )
    
    # Test Scenario 2: Low Rain & Water Detected (Anomaly!)
    detect_flood(
        area="Downtown Urban Grid 4", 
        rainfall_mm=15, 
        water_presence_detected=True
    )
    
    # Test Scenario 3: Moderate Rain & No Water Detected
    detect_flood(
        area="Highland Ridge Sector 9", 
        rainfall_mm=85, 
        water_presence_detected=False
    )
