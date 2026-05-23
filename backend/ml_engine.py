import cv2
import numpy as np

class FloodDetector:
    def __init__(self):
        # Constants for water detection in HSV space (blue/murky water)
        self.LOWER_WATER = np.array([90, 50, 50])
        self.UPPER_WATER = np.array([130, 255, 255])

    def detect_flood(self, post_image_path, pre_image_path=None):
        """
        Simulates flood detection. 
        If pre_image is provided, it performs change detection.
        Otherwise, it uses color segmentation for water bodies.
        """
        image = cv2.imread(post_image_path)
        if image is None:
            return None, "Image not found"

        hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
        
        # Segment water
        mask = cv2.inRange(hsv, self.LOWER_WATER, self.UPPER_WATER)
        
        # Apply morphological operations to clean up Noise
        kernel = np.ones((5, 5), np.uint8)
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
        
        # If pre_image is provided, we subtract permanent water bodies
        if pre_image_path:
            pre_image = cv2.imread(pre_image_path)
            if pre_image is not None:
                pre_hsv = cv2.cvtColor(pre_image, cv2.COLOR_BGR2HSV)
                pre_mask = cv2.inRange(pre_hsv, self.LOWER_WATER, self.UPPER_WATER)
                # Flood is where there's water now but wasn't before
                flood_mask = cv2.subtract(mask, pre_mask)
                return flood_mask, "Flood detection completed via change detection"

        return mask, "Water detection completed (color segmentation)"

    def estimate_damage(self, flood_mask, infra_layer):
        """
        Overlay flood mask with infrastructure layers.
        mask: binary image where 255 is water
        infra_layer: binary image where 255 is infrastructure (roads/buildings)
        """
        damage_overlay = cv2.bitwise_and(flood_mask, infra_layer)
        damage_pixels = np.count_nonzero(damage_overlay)
        total_infra_pixels = np.count_nonzero(infra_layer)
        
        severity = (damage_pixels / total_infra_pixels * 100) if total_infra_pixels > 0 else 0
        return severity, damage_overlay
