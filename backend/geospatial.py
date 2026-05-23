import requests
from geopy.distance import geodesic

class GeospatialProcessor:
    def __init__(self):
        self.OSM_API_URL = "https://overpass-api.de/api/interpreter"

    def get_nearby_infrastructure(self, lat, lon, radius_km=30):
        """
        Fetch shelters, hospitals, and schools within radius using Overpass API.
        """
        overpass_query = f"""
        [out:json];
        (
          node["amenity"="hospital"](around:{radius_km * 1000},{lat},{lon});
          node["amenity"="school"](around:{radius_km * 1000},{lat},{lon});
          node["amenity"="community_centre"](around:{radius_km * 1000},{lat},{lon});
          node["amenity"="place_of_worship"](around:{radius_km * 1000},{lat},{lon});
        );
        out body;
        """
        try:
            response = requests.post(self.OSM_API_URL, data={'data': overpass_query}, timeout=15)
            response.raise_for_status()
            data = response.json()
            return data.get('elements', [])
        except Exception as e:
            print(f"Error fetching OSM data: {e}")
            return []

    def rank_safe_locations(self, user_lat, user_lon, locations, flood_zones=None):
        """
        Rank locations based on proximity and safety (elevation/flood avoidance).
        """
        ranked_list = []
        for loc in locations:
            loc_lat = loc.get('lat')
            loc_lon = loc.get('lon')
            name = loc.get('tags', {}).get('name', 'Unnamed Shelter')
            amenity = loc.get('tags', {}).get('amenity', 'shelter')
            
            # Distance calculation
            dist = geodesic((user_lat, user_lon), (loc_lat, loc_lon)).km
            
            # Simple scoring: 100 - distance (closer is better)
            # Future: Subtract score if elevation is low or near flood zone
            score = max(0, 100 - (dist * 2))
            
            # If we had flood zones, we'd check if loc_lat/lon is inside any flood polygon
            # For now, we assume all OSM nodes are valid if not explicitly blocked
            
            ranked_list.append({
                "name": name,
                "type": amenity,
                "lat": loc_lat,
                "lon": loc_lon,
                "distance_km": round(dist, 2),
                "score": round(score, 1)
            })
            
        # Sort by score descending
        return sorted(ranked_list, key=lambda x: x['score'], reverse=True)
