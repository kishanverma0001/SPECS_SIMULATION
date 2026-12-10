# FrameFit AI

**Smart Eyewear Recommendation Using Facial Analysis**

---

## Problem Statement

People often find it difficult to determine which spectacle frame styles complement their facial proportions when shopping online or in-store.

## Proposed Solution

FrameFit AI analyzes facial landmarks and geometric proportions from a single front-facing photograph to estimate face shape, recommend complementary eyewear styles, and let the user preview frames directly on their photo via an interactive HTML5 Canvas virtual try-on.

---

## Features

- **Photo Upload & Webcam Capture**: Upload a JPG, PNG, or WEBP image (up to 10 MB) or capture a photo using your browser camera.
- **In-Memory Facial Landmark Detection**: Uses MediaPipe Face Landmarker (`models/face_landmarker.task`) without storing user photos on disk.
- **Geometric Proportion Analysis**: Computes unitless facial ratios (length/width, jaw/cheekbones, forehead/cheekbones, jaw angle, and chin taper).
- **Rule-Based Face Shape Classification**: Categorizes faces into **Oval**, **Round**, **Square**, **Heart**, **Diamond**, or **Oblong** with a heuristic match score.
- **Eyewear Recommendations**: Suggests three complementary frame styles with plain-language explanations.
- **Interactive Virtual Try-On & PNG Export**: Automatically aligns transparent local SVG frames to eye landmarks with manual size, position, and rotation controls, plus one-click PNG download.
- **Landmark Visualization ("Show Analysis")**: Toggles a Canvas overlay showing the detected facial outline, eye centers, and measurement lines.

---

## Technology Stack

- **Backend**: Python 3.11, FastAPI, Uvicorn
- **Computer Vision & Geometry**: MediaPipe, OpenCV (`opencv-python-headless`), NumPy, Pillow
- **Frontend**: HTML5, CSS3, Vanilla JavaScript, HTML5 Canvas, local SVG assets
- **Deployment**: Single Render Web Service (`render.yaml`)

---

## Architecture

```text
Browser (Upload / Webcam)
   ↓
FastAPI (GET /, POST /api/analyze, GET /api/health)
   ↓
Pillow Validation & EXIF Orientation + Resizing
   ↓
MediaPipe Face Landmarker (478 facial landmarks)
   ↓
Facial Geometry & Normalized Ratios
   ↓
Rule-Based Classifier (6 Face Shapes)
   ↓
Eyewear Recommendation Engine
   ↓
JSON Response (Shape, Ratios, Recommendations, Try-On & Overlay Coordinates)
   ↓
HTML5 Canvas Virtual Glasses Try-On & PNG Download
```

---

## Facial Landmark Detection

FrameFit AI uses the pre-trained MediaPipe `FaceLandmarker` model bundled locally at `models/face_landmarker.task`. All landmark indices are centralized in `config.py`. Because MediaPipe does not directly detect the hairline, forehead width and face length use landmark-based approximations near the upper brow/temple region.

---

## Facial Geometry

From pixel-space coordinates (accounting for image aspect ratio), the system computes:

- `face_length_width_ratio`: Vertical face length divided by maximum facial width
- `forehead_cheekbone_ratio`: Forehead width approximation divided by cheekbone width
- `jaw_cheekbone_ratio`: Jaw width divided by cheekbone width
- `forehead_jaw_ratio`: Forehead width approximation divided by jaw width
- `jaw_angle`: Average interior jaw angle (cheekbone → jaw corner → chin)
- `chin_jaw_taper_ratio`: Chin width divided by jaw width

---

## Face Shape Classification

`classifier.py` evaluates normalized ratios against configurable thresholds in `config.py` using weighted scoring rules (no custom ML model training). It outputs:

- Primary `face_shape` (`Oval`, `Round`, `Square`, `Heart`, `Diamond`, or `Oblong`)
- Heuristic `match_score` (not a scientific probability or AI accuracy metric)
- Secondary `alternative_shape`

---

## Recommendation Algorithm

`recommendations.py` maps each face shape to three complementary frame styles:

- **Oval** → Rectangle, Aviator, Wayfarer
- **Round** → Rectangle, Square, Geometric
- **Square** → Round, Oval, Aviator
- **Heart** → Round, Oval, Rimless
- **Diamond** → Oval, Cat Eye, Browline
- **Oblong** → Oversized, Square, Wayfarer

---

## Virtual Try-On

`static/js/tryon.js` renders the user's photo on an HTML5 Canvas and overlays transparent SVG frames from `static/frames/` aligned to the detected left/right eye coordinates and head roll angle. Users can adjust size, vertical/horizontal offset, and rotation, toggle the facial measurement overlay, or download the result as a PNG.

---

## Installation (Local Setup)

1. Create and activate a Python 3.11 virtual environment:

```bash
python3.11 -m venv venv
source venv/bin/activate
```

2. Install dependencies:

```bash
pip install -r requirements.txt
```

3. Run the application:

```bash
uvicorn app:app --reload
```

4. Open `http://127.0.0.1:8000` in your browser.

---

## Render Deployment

1. Push this repository to GitHub (ensure `models/face_landmarker.task` is committed).
2. Open [Render](https://render.com) and select **New + → Blueprint** (or **Web Service**).
3. Connect your GitHub repository. Render will automatically read `render.yaml`, install dependencies, and start Uvicorn on `$PORT`.
4. No `.env` file, API keys, database, or post-deploy setup are required.

---

## Limitations

- Geometric heuristics may vary with camera angle, facial expression, hairstyle, or harsh lighting.
- Forehead measurements are landmark-based approximations since MediaPipe does not detect the hairline.
- Eyewear recommendations are aesthetic suggestions, not professional optical fitting advice.

## Future Scope

- Pupillary distance (PD) calibration using a reference card.
- Color/skin-tone frame finish suggestions.
- Optional frame-size width estimation in millimeters.

## Privacy

Uploaded and captured photographs are processed strictly in memory and discarded immediately after the analysis response is returned. No images or user histories are stored on disk.
