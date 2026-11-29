import cv2
import numpy as np
from ultralytics import YOLO
import time

class CrowdDetector:
    def __init__(self, max_capacity=30, threshold_percentage=0.8):
        """
        Initialize the crowd detection system
        
        Args:
            max_capacity (int): Maximum capacity of the bus
            threshold_percentage (float): Threshold percentage to determine if filled
        """
        self.max_capacity = max_capacity
        self.threshold = int(max_capacity * threshold_percentage)
        
        # Load YOLOv8 model
        print("Loading YOLOv8 model...")
        self.model = YOLO('yolov8n.pt')  # Using nano version for faster inference
        
        # Initialize camera
        self.cap = cv2.VideoCapture(0)
        if not self.cap.isOpened():
            raise ValueError("Could not open camera")
        
        # Set camera properties for better performance
        self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        self.cap.set(cv2.CAP_PROP_FPS, 30)
        
        print(f"Crowd Detection System Initialized")
        print(f"Max Capacity: {self.max_capacity}")
        print(f"Threshold: {self.threshold} people (80%)")
        print("Press 'q' to quit")
    
    def detect_people(self, frame):
        """
        Detect people in the frame using YOLOv8
        
        Args:
            frame: Input video frame
            
        Returns:
            tuple: (people_count, annotated_frame)
        """
        # Run YOLOv8 inference
        results = self.model(frame, verbose=False)
        
        people_count = 0
        annotated_frame = frame.copy()
        
        # Process detections
        for result in results:
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    # Get class ID and confidence
                    class_id = int(box.cls[0])
                    confidence = float(box.conf[0])
                    
                    # Class 0 is 'person' in COCO dataset
                    if class_id == 0 and confidence > 0.5:
                        people_count += 1
                        
                        # Get bounding box coordinates
                        x1, y1, x2, y2 = map(int, box.xyxy[0])
                        
                        # Draw bounding box
                        cv2.rectangle(annotated_frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
                        
                        # Add confidence label
                        label = f'Person: {confidence:.2f}'
                        cv2.putText(annotated_frame, label, (x1, y1-10), 
                                  cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)
        
        return people_count, annotated_frame
    
    def get_occupancy_status(self, people_count):
        """
        Determine if the bus is filled based on people count
        
        Args:
            people_count (int): Number of detected people
            
        Returns:
            str: 'Filled' or 'Not Filled'
        """
        return 'Filled' if people_count >= self.threshold else 'Not Filled'
    
    def add_status_overlay(self, frame, people_count, status):
        """
        Add status information overlay to the frame
        
        Args:
            frame: Input frame
            people_count (int): Number of detected people
            status (str): Occupancy status
            
        Returns:
            frame: Frame with overlay
        """
        height, width = frame.shape[:2]
        
        # Create semi-transparent overlay
        overlay = frame.copy()
        cv2.rectangle(overlay, (10, 10), (400, 120), (0, 0, 0), -1)
        frame = cv2.addWeighted(frame, 0.7, overlay, 0.3, 0)
        
        # Add text information
        cv2.putText(frame, f'People Count: {people_count}', (20, 40), 
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        cv2.putText(frame, f'Max Capacity: {self.max_capacity}', (20, 65), 
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        cv2.putText(frame, f'Threshold: {self.threshold}', (20, 90), 
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        
        # Add status with color coding
        status_color = (0, 0, 255) if status == 'Filled' else (0, 255, 0)  # Red if filled, Green if not
        cv2.putText(frame, f'Status: {status}', (20, 115), 
                   cv2.FONT_HERSHEY_SIMPLEX, 0.8, status_color, 2)
        
        # Add occupancy percentage
        occupancy_percentage = (people_count / self.max_capacity) * 100
        cv2.putText(frame, f'Occupancy: {occupancy_percentage:.1f}%', (220, 40), 
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        
        return frame
    
    def run(self):
        """
        Main loop for crowd detection
        """
        fps_counter = 0
        start_time = time.time()
        
        while True:
            ret, frame = self.cap.read()
            if not ret:
                print("Failed to grab frame")
                break
            
            # Detect people in the frame
            people_count, annotated_frame = self.detect_people(frame)
            
            # Get occupancy status
            status = self.get_occupancy_status(people_count)
            
            # Add status overlay
            final_frame = self.add_status_overlay(annotated_frame, people_count, status)
            
            # Calculate and display FPS
            fps_counter += 1
            if fps_counter % 30 == 0:
                end_time = time.time()
                fps = 30 / (end_time - start_time)
                start_time = end_time
                print(f"FPS: {fps:.1f} | People: {people_count} | Status: {status}")
            
            # Display the frame
            cv2.imshow('Bus Crowd Detection', final_frame)
            
            # Check for quit key
            if cv2.waitKey(1) & 0xFF == ord('q'):
                break
        
        # Cleanup
        self.cap.release()
        cv2.destroyAllWindows()
        print("Crowd detection system stopped.")

def main():
    """
    Main function to run the crowd detection system
    """
    try:
        # Initialize crowd detector
        detector = CrowdDetector(max_capacity=30, threshold_percentage=0.8)
        
        # Run the detection system
        detector.run()
        
    except Exception as e:
        print(f"Error: {e}")
        print("Make sure your camera is connected and YOLOv8 is properly installed.")

if __name__ == "__main__":
    main()