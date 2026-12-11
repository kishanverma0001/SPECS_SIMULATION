"""MediaPipe facial landmark detection and geometric measurement module."""

import io
import math
import threading
from typing import Any

import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision
from PIL import Image, ImageOps, UnidentifiedImageError

from config import (
    ALLOWED_PIL_FORMATS,
    LANDMARK_INDICES,
    MAX_HEAD_ROLL_DEGREES,
    MAX_HORIZONTAL_EYE_ASYMMETRY,
    MAX_PROCESSING_DIMENSION,
    MODEL_PATH,
)


class AnalysisError(Exception):
    """Base exception for user-facing analysis errors."""

    def __init__(self, code: str, message: str, status_code: int = 400):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


_landmarker_lock = threading.Lock()
_landmarker_instance: mp_vision.FaceLandmarker | None = None


def get_face_landmarker() -> mp_vision.FaceLandmarker:
    """Lazily initialize and reuse a single MediaPipe FaceLandmarker instance."""
    global _landmarker_instance
    if _landmarker_instance is None:
        with _landmarker_lock:
            if _landmarker_instance is None:
                base_options = mp_python.BaseOptions(model_asset_path=MODEL_PATH)
                options = mp_vision.FaceLandmarkerOptions(
                    base_options=base_options,
                    running_mode=mp_vision.RunningMode.IMAGE,
                    num_faces=2,
                    min_face_detection_confidence=0.5,
                    min_face_presence_confidence=0.5,
                    min_tracking_confidence=0.5,
                    output_face_blendshapes=False,
                    output_facial_transformation_matrixes=False,
                )
                _landmarker_instance = mp_vision.FaceLandmarker.create_from_options(options)
    return _landmarker_instance


def _load_and_prepare_image(image_bytes: bytes) -> np.ndarray:
    """Validate, EXIF-orient, convert to RGB, and resize huge images in memory."""
    try:
        with Image.open(io.BytesIO(image_bytes)) as probe:
            probe.verify()
        with Image.open(io.BytesIO(image_bytes)) as img:
            if img.format not in ALLOWED_PIL_FORMATS:
                raise AnalysisError(
                    "BAD_IMAGE",
                    "We couldn't process this image. Please try another JPG or PNG.",
                )
            img = ImageOps.exif_transpose(img)
            img = img.convert("RGB")
            width, height = img.size
            max_dim = max(width, height)
            if max_dim > MAX_PROCESSING_DIMENSION:
                scale = MAX_PROCESSING_DIMENSION / float(max_dim)
                new_size = (max(1, int(round(width * scale))), max(1, int(round(height * scale))))
                img = img.resize(new_size, Image.Resampling.LANCZOS)
            return np.asarray(img, dtype=np.uint8)
    except AnalysisError:
        raise
    except (UnidentifiedImageError, OSError, ValueError):
        raise AnalysisError(
            "BAD_IMAGE",
            "We couldn't process this image. Please try another JPG or PNG.",
        )


def _pt_px(landmarks: list[Any], idx: int, width: int, height: int) -> tuple[float, float]:
    lm = landmarks[idx]
    return (lm.x * width, lm.y * height)


def _pt_norm(landmarks: list[Any], idx: int) -> dict[str, float]:
    lm = landmarks[idx]
    return {"x": round(float(lm.x), 5), "y": round(float(lm.y), 5)}


def _dist(p1: tuple[float, float], p2: tuple[float, float]) -> float:
    return math.hypot(p2[0] - p1[0], p2[1] - p1[1])


def _angle_degrees(a: tuple[float, float], b: tuple[float, float], c: tuple[float, float]) -> float:
    """Return interior angle at vertex b formed by segments ba and bc in degrees."""
    v1 = (a[0] - b[0], a[1] - b[1])
    v2 = (c[0] - b[0], c[1] - b[1])
    mag1 = math.hypot(*v1)
    mag2 = math.hypot(*v2)
    if mag1 < 1e-6 or mag2 < 1e-6:
        return 125.0
    cos_theta = (v1[0] * v2[0] + v1[1] * v2[1]) / (mag1 * mag2)
    cos_theta = max(-1.0, min(1.0, cos_theta))
    return math.degrees(math.acos(cos_theta))


def analyze_face_image(image_bytes: bytes) -> dict[str, Any]:
    """
    Detect a single face in `image_bytes`, extract landmarks, validate pose,
    and return normalized geometric measurements and try-on coordinates.
    """
    rgb_array = _load_and_prepare_image(image_bytes)
    height, width = rgb_array.shape[:2]

    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_array)
    landmarker = get_face_landmarker()
    with _landmarker_lock:
        result = landmarker.detect(mp_image)

    if not result.face_landmarks:
        raise AnalysisError(
            "NO_FACE",
            "We couldn't detect a face. Try using a clear, front-facing photo.",
        )

    if len(result.face_landmarks) > 1:
        raise AnalysisError(
            "MULTIPLE_FACES",
            "Please upload a photo containing only one person.",
        )

    landmarks = result.face_landmarks[0]
    idx = LANDMARK_INDICES

    # Pixel-space points for accurate aspect-ratio-preserving geometry
    forehead_top = _pt_px(landmarks, idx["forehead_top"], width, height)
    chin_bottom = _pt_px(landmarks, idx["chin_bottom"], width, height)
    forehead_left = _pt_px(landmarks, idx["forehead_left"], width, height)
    forehead_right = _pt_px(landmarks, idx["forehead_right"], width, height)
    cheek_left = _pt_px(landmarks, idx["cheekbone_left"], width, height)
    cheek_right = _pt_px(landmarks, idx["cheekbone_right"], width, height)
    jaw_left = _pt_px(landmarks, idx["jaw_left"], width, height)
    jaw_right = _pt_px(landmarks, idx["jaw_right"], width, height)
    chin_left = _pt_px(landmarks, idx["chin_left"], width, height)
    chin_right = _pt_px(landmarks, idx["chin_right"], width, height)
    nose_tip = _pt_px(landmarks, idx["nose_tip"], width, height)

    # Eye centers (midpoint of outer and inner corners)
    le_outer = _pt_px(landmarks, idx["left_eye_outer"], width, height)
    le_inner = _pt_px(landmarks, idx["left_eye_inner"], width, height)
    re_inner = _pt_px(landmarks, idx["right_eye_inner"], width, height)
    re_outer = _pt_px(landmarks, idx["right_eye_outer"], width, height)

    left_eye_px = ((le_outer[0] + le_inner[0]) / 2.0, (le_outer[1] + le_inner[1]) / 2.0)
    right_eye_px = ((re_inner[0] + re_outer[0]) / 2.0, (re_inner[1] + re_outer[1]) / 2.0)

    # Head roll & yaw checks
    dx_eyes = right_eye_px[0] - left_eye_px[0]
    dy_eyes = right_eye_px[1] - left_eye_px[1]
    rotation_deg = math.degrees(math.atan2(dy_eyes, dx_eyes))
    if abs(rotation_deg) > MAX_HEAD_ROLL_DEGREES:
        raise AnalysisError(
            "BAD_ANGLE",
            "For better results, use a photo where you're looking directly at the camera.",
        )

    cheekbone_width = _dist(cheek_left, cheek_right)
    if cheekbone_width < 1e-3:
        raise AnalysisError(
            "NO_FACE",
            "We couldn't detect a face. Try using a clear, front-facing photo.",
        )

    left_nose_gap = abs(nose_tip[0] - cheek_left[0])
    right_nose_gap = abs(cheek_right[0] - nose_tip[0])
    asymmetry = abs(left_nose_gap - right_nose_gap) / cheekbone_width
    if asymmetry > MAX_HORIZONTAL_EYE_ASYMMETRY:
        raise AnalysisError(
            "BAD_ANGLE",
            "For better results, use a photo where you're looking directly at the camera.",
        )

    # Facial measurements in pixel space (used only to compute unitless ratios)
    face_length = _dist(forehead_top, chin_bottom)
    forehead_width = _dist(forehead_left, forehead_right)
    jaw_width = _dist(jaw_left, jaw_right)
    chin_width = _dist(chin_left, chin_right)
    face_width = max(forehead_width, cheekbone_width, jaw_width)
    eye_distance = _dist(left_eye_px, right_eye_px)
    eye_face_ratio = eye_distance / max(face_width, 1e-6)
    if eye_face_ratio < 0.44:
        fit_size = "Wide"
    elif eye_face_ratio > 0.49:
        fit_size = "Narrow"
    else:
        fit_size = "Medium"

    left_jaw_angle = _angle_degrees(cheek_left, jaw_left, chin_bottom)
    right_jaw_angle = _angle_degrees(cheek_right, jaw_right, chin_bottom)
    jaw_angle = (left_jaw_angle + right_jaw_angle) / 2.0

    measurements = {
        "face_length_width_ratio": round(face_length / max(face_width, 1e-6), 2),
        "forehead_cheekbone_ratio": round(forehead_width / max(cheekbone_width, 1e-6), 2),
        "jaw_cheekbone_ratio": round(jaw_width / max(cheekbone_width, 1e-6), 2),
        "forehead_jaw_ratio": round(forehead_width / max(jaw_width, 1e-6), 2),
        "chin_jaw_taper_ratio": round(chin_width / max(jaw_width, 1e-6), 2),
        "jaw_angle": round(jaw_angle, 1),
        "fit_size": fit_size,
    }

    try_on = {
        "left_eye": {
            "x": round(left_eye_px[0] / width, 5),
            "y": round(left_eye_px[1] / height, 5),
        },
        "right_eye": {
            "x": round(right_eye_px[0] / width, 5),
            "y": round(right_eye_px[1] / height, 5),
        },
        "rotation": round(rotation_deg, 2),
    }

    overlay = {
        "face_oval": [_pt_norm(landmarks, i) for i in idx["face_oval"]],
        "left_eye": try_on["left_eye"],
        "right_eye": try_on["right_eye"],
        "forehead_line": [_pt_norm(landmarks, idx["forehead_left"]), _pt_norm(landmarks, idx["forehead_right"])],
        "cheekbone_line": [_pt_norm(landmarks, idx["cheekbone_left"]), _pt_norm(landmarks, idx["cheekbone_right"])],
        "jaw_line": [_pt_norm(landmarks, idx["jaw_left"]), _pt_norm(landmarks, idx["jaw_right"])],
        "length_line": [_pt_norm(landmarks, idx["forehead_top"]), _pt_norm(landmarks, idx["chin_bottom"])],
    }

    return {
        "measurements": measurements,
        "try_on": try_on,
        "overlay": overlay,
    }
