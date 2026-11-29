# VisionAI – AI Model Training Studio

### 1. Project Description
- VisionAI is a browser-based AI image classification application.
- Allows users to create their own image classes.
- Users can train an AI model using uploaded images.
- Identifies objects in real time using a webcam.

### 2. Features
- Create custom image classes.
- Upload multiple images for training.
- Train a custom AI classifier.
- Real-time object detection using a webcam.
- Display prediction confidence.
- Show an **Unknown Object** message for unrecognized objects.
- Download the trained model and class labels.

### 3. Technologies Used
- HTML5
- CSS3
- JavaScript
- TensorFlow.js
- MobileNet

### 4. Project Structure
```text
VisionAI/
├── index.html
├── styles.css
├── script.js
├── model.json
├── weights.bin
├── metadata.json
├── .gitignore
└── README.md
```

### 5. Installation and Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/manmitgouda423-arch/VisionAI-Image-Classifier.git
   ```
2. Open the project folder in VS Code.
3. Install the Live Server extension.
4. Run `index.html` using Live Server.
5. Wait for the AI libraries to load.

### 6. How to Use
1. Create at least two image classes.
2. Upload images for each class.
3. Click **Train AI Model**.
4. Wait until model training is completed.
5. Click **Start Camera**.
6. Allow webcam permission.
7. Show an object in front of the camera.
8. View the prediction results.

### 7. Dependencies
- TensorFlow.js
- MobileNet
- Internet connection to load the AI libraries through CDN links.

### 8. Requirements
- Modern web browser.
- Webcam access.
- VS Code with Live Server.
- Training images for custom classes.

### 9. Unknown Object Detection
- Objects outside the trained classes may be identified as unknown.
- The application uses confidence and prediction-margin checks.
- Low-confidence predictions display an **Unknown Object** message.
