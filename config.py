"""Configuration, landmark indices, and heuristic thresholds for FrameFit AI."""

import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "models", "face_landmarker.task")

# Upload & image processing constraints
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_PROCESSING_DIMENSION = 1400

# Face pose / angle sanity thresholds (normalized)
MAX_HEAD_ROLL_DEGREES = 22.0
MAX_HORIZONTAL_EYE_ASYMMETRY = 0.38

# MediaPipe FaceLandmarker 468/478-point mesh indices.
# Kept in one place so they can be easily adjusted.
# Note: MediaPipe does not directly detect the hairline; forehead points are
# landmark-based approximations near the upper brow / temple region.
LANDMARK_INDICES = {
    # Vertical face length approximation (upper forehead landmark to chin bottom)
    "forehead_top": 10,
    "chin_bottom": 152,
    # Forehead width proxy (upper-temple landmarks)
    "forehead_left": 54,
    "forehead_right": 284,
    # Cheekbone / zygomatic width
    "cheekbone_left": 234,
    "cheekbone_right": 454,
    # Jaw / gonion width
    "jaw_left": 172,
    "jaw_right": 397,
    # Chin width & taper landmarks
    "chin_left": 149,
    "chin_right": 378,
    # Eye outer & inner corners for eye center and inter-pupillary approximation
    "left_eye_outer": 33,
    "left_eye_inner": 133,
    "right_eye_inner": 362,
    "right_eye_outer": 263,
    # Nose tip (used for horizontal symmetry / yaw check)
    "nose_tip": 1,
    # Face outline indices for optional Canvas analysis overlay (clockwise)
    "face_oval": [
        10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
        397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
        172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
    ],
}

# Heuristic thresholds for rule-based face shape classification.
# All ratios are unitless and scale-invariant.
CLASSIFIER_THRESHOLDS = {
    # face_length / face_width
    "length_width": {
        "short_max": 1.24,      # Round / Square tendency
        "medium_min": 1.24,
        "medium_max": 1.44,     # Oval / Heart / Diamond tendency
        "long_min": 1.45,       # Oblong tendency
    },
    # jaw_width / cheekbone_width
    "jaw_cheekbone": {
        "narrow_max": 0.78,     # Heart / Diamond
        "moderate_max": 0.88,   # Oval
        "wide_min": 0.88,       # Square / Round / Oblong
    },
    # forehead_width / cheekbone_width
    "forehead_cheekbone": {
        "narrow_max": 0.87,     # Diamond (cheekbones widest)
        "balanced_min": 0.88,
    },
    # forehead_width / jaw_width
    "forehead_jaw": {
        "heart_min": 1.20,      # Forehead noticeably wider than jaw
        "balanced_max": 1.16,
    },
    # jaw_angle in degrees (angle formed by cheekbone -> jaw corner -> chin)
    "jaw_angle": {
        "angular_max": 124.0,   # More angular jaw (Square)
        "rounded_min": 124.0,   # Softer / more rounded jaw (Round / Oval)
    },
    # chin_width / jaw_width (lower-face taper)
    "chin_jaw_taper": {
        "tapered_max": 0.56,    # Pointed / narrow chin (Heart / Diamond)
    },
}
