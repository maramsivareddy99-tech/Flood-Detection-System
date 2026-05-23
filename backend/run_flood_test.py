import cv2
import numpy as np
import os
from ml_engine import FloodDetector

def create_mock_images():
    print("Generating mock satellite images...")
    # Create "before" image (No flood, just land and some normal river)
    pre_image = np.zeros((200, 200, 3), dtype=np.uint8)
    pre_image[:] = (50, 150, 50) # Green land (BGR)
    # Add a normal river (Blue in BGR)
    pre_image[80:120, :] = (255, 0, 0)
    cv2.imwrite("sample_before.jpg", pre_image)

    # Create "after" image (Flooded area expanded)
    post_image = np.copy(pre_image)
    # Flood covers more area! (Using murky/blue water color that fits the HSV range)
    # The HSV range in FloodDetector is [90, 50, 50] to [130, 255, 255]
    # Blue is around Hue 120. (Pure blue in OpenCV BGR is [255, 0, 0] which has Hue 120)
    post_image[40:160, :] = (255, 120, 50) # Flooded water
    cv2.imwrite("sample_after.jpg", post_image)

    # Create infrastructure layer (A road and a building)
    infra_layer = np.zeros((200, 200), dtype=np.uint8)
    infra_layer[20:180, 90:110] = 255 # Vertical Road
    infra_layer[50:70, 50:70] = 255 # Building 1
    infra_layer[130:150, 150:170] = 255 # Building 2
    
    return "sample_before.jpg", "sample_after.jpg", infra_layer

def run_flood_detection():
    pre_img_path, post_img_path, infra_layer = create_mock_images()
    
    print("\n--- Initializing AI Flood Detector ---")
    detector = FloodDetector()
    
    print(f"Scanning target area: '{post_img_path}' against baseline '{pre_img_path}'...")
    flood_mask, message = detector.detect_flood(post_img_path, pre_img_path)
    
    print(f"Algorithm Result: {message}")
    water_pixels = np.count_nonzero(flood_mask)
    print(f"Anomalous Water Pixels Detected: {water_pixels}")
    
    print("\n--- Estimating Infrastructure Damage ---")
    severity, damage_overlay = detector.estimate_damage(flood_mask, infra_layer)
    damaged_infra_pixels = np.count_nonzero(damage_overlay)
    
    print(f"Total infrastructure area: {np.count_nonzero(infra_layer)} pixels")
    print(f"Submerged infrastructure: {damaged_infra_pixels} pixels")
    print(f"CRITICAL SEVERITY INDEX: {severity:.2f}% of infrastructure affected!")
    
    print("\nCleaning up mock files...")
    os.remove(pre_img_path)
    os.remove(post_img_path)
    print("Done")

if __name__ == "__main__":
    run_flood_detection()
