def analyze_flood_risk(area_name, rainfall_mm, is_water_detected):
    # 1. Classify Rainfall Data
    if rainfall_mm < 50:
        rain_status = "LOW"
    elif 50 <= rainfall_mm <= 100:
        rain_status = "MODERATE"
    else:
        rain_status = "HIGH"

    # 2. Decision Logic for Identification
    water_presence = "YES" if is_water_detected else "NO"
    flood_detected = "NO"
    flood_cause = "None"

    if is_water_detected:
        if rain_status == "HIGH":
            # If water is detected and rainfall is high -> Flood due to rainfall
            flood_detected = "YES"
            flood_cause = "Heavy Rainfall"
        else:
            # If water is detected but rainfall is low -> Flood due to drainage or upstream flow
            # (Assuming moderate counts as 'low' relatively here based on the strict binary constraints, 
            #  or we treat anything not 'HIGH' as 'LOW' pressure for this branch)
            flood_detected = "YES"
            flood_cause = "Drainage / Upstream Flow / Dam Release"
    else:
        # If no water is detected -> No flood
        flood_detected = "NO"
        flood_cause = "No Threat Detected"

    # 3. Output standard packet
    print(f"Area Analyzed: {area_name}")
    print(f"- Rainfall Data: {rainfall_mm} mm/day ({rain_status})")
    print(f"- Water Detected (Satellite): {water_presence}")
    print(f"- Flood Status: {flood_detected}")
    print(f"- Assessed Cause: {flood_cause}")
    print("-" * 50)


if __name__ == "__main__":
    print("\n" + "=" * 50)
    print(" SYSTEM EXECUTION: FLOOD IDENTIFICATION LOGIC")
    print("=" * 50 + "\n")

    # Scenario 1: Heavy rain causing flood
    analyze_flood_risk("Urban Sector Alpha", rainfall_mm=130, is_water_detected=True)

    # Scenario 2: Unexpected drainage block/upstream flow causing flood despite low rain
    analyze_flood_risk("Low-lying District Delta", rainfall_mm=10, is_water_detected=True)

    # Scenario 3: River area with normal flow (no flood)
    analyze_flood_risk("Highland Heights", rainfall_mm=80, is_water_detected=False)

    print("\nEXECUTION COMPLETE.")
