"""Rule-based heuristic face shape classifier."""

from typing import Any
from config import CLASSIFIER_THRESHOLDS

FACE_SHAPE_EXPLANATIONS = {
    "Oval": (
        "Your face appears moderately longer than it is wide, with cheekbones "
        "slightly wider than the jaw and a softly rounded lower contour."
    ),
    "Round": (
        "Your face length and width are relatively close in proportion, with "
        "fuller cheekbones and a softer, rounded jawline."
    ),
    "Square": (
        "Your forehead, cheekbones, and jawline share similar widths, paired "
        "with a more angular jaw contour and balanced facial length."
    ),
    "Heart": (
        "Your upper face and forehead approximation appear wider than your jaw, "
        "tapering smoothly toward a narrower chin."
    ),
    "Diamond": (
        "Your cheekbones form the widest region of your face, tapering toward "
        "a narrower forehead approximation and a narrower chin."
    ),
    "Oblong": (
        "Your face appears noticeably longer than it is wide, with relatively "
        "consistent width across the forehead, cheekbones, and jaw."
    ),
}


def _range_score(value: float, low: float, high: float, falloff: float) -> float:
    """Return 1.0 inside [low, high], decaying linearly to 0.0 over `falloff`."""
    if low <= value <= high:
        return 1.0
    dist = low - value if value < low else value - high
    return max(0.0, 1.0 - (dist / max(falloff, 1e-6)))


def _min_score(value: float, minimum: float, falloff: float) -> float:
    """Return 1.0 when value >= minimum, decaying linearly below it."""
    if value >= minimum:
        return 1.0
    return max(0.0, 1.0 - ((minimum - value) / max(falloff, 1e-6)))


def _max_score(value: float, maximum: float, falloff: float) -> float:
    """Return 1.0 when value <= maximum, decaying linearly above it."""
    if value <= maximum:
        return 1.0
    return max(0.0, 1.0 - ((value - maximum) / max(falloff, 1e-6)))


def classify_face_shape(measurements: dict[str, float]) -> dict[str, Any]:
    """
    Score all six face-shape categories using normalized facial ratios
    and return the top face shape, heuristic match score, alternative shape,
    and a plain-language geometric explanation.
    """
    t = CLASSIFIER_THRESHOLDS

    lw = measurements["face_length_width_ratio"]
    fc = measurements["forehead_cheekbone_ratio"]
    jc = measurements["jaw_cheekbone_ratio"]
    fj = measurements["forehead_jaw_ratio"]
    jaw_angle = measurements["jaw_angle"]
    chin_taper = measurements["chin_jaw_taper_ratio"]

    # Weighted rule scores in [0, 100] for each of the 6 categories.
    scores: dict[str, float] = {}

    # 1. OVAL: moderately longer than wide, jaw moderately narrower than cheekbones, rounded jaw
    oval_raw = (
        0.35 * _range_score(lw, t["length_width"]["medium_min"], t["length_width"]["medium_max"], 0.22)
        + 0.25 * _range_score(jc, 0.79, t["jaw_cheekbone"]["moderate_max"], 0.14)
        + 0.15 * _range_score(fc, 0.88, 1.02, 0.14)
        + 0.15 * _range_score(fj, 0.98, t["forehead_jaw"]["balanced_max"], 0.14)
        + 0.10 * _min_score(jaw_angle, t["jaw_angle"]["rounded_min"], 15.0)
    )
    scores["Oval"] = oval_raw * 100.0

    # 2. ROUND: length close to width, rounded jaw, similar forehead and cheekbone width
    round_raw = (
        0.42 * _max_score(lw, t["length_width"]["short_max"], 0.20)
        + 0.28 * _min_score(jaw_angle, t["jaw_angle"]["rounded_min"], 14.0)
        + 0.18 * _range_score(fc, 0.86, 1.04, 0.14)
        + 0.12 * _range_score(jc, 0.80, 0.98, 0.14)
    )
    scores["Round"] = round_raw * 100.0

    # 3. SQUARE: length close to width, forehead/cheekbones/jaw similar, angular jaw
    square_raw = (
        0.30 * _max_score(lw, t["length_width"]["short_max"] + 0.06, 0.20)
        + 0.28 * _min_score(jc, t["jaw_cheekbone"]["wide_min"], 0.14)
        + 0.27 * _max_score(jaw_angle, t["jaw_angle"]["angular_max"], 14.0)
        + 0.15 * _range_score(fc, 0.88, 1.06, 0.14)
    )
    scores["Square"] = square_raw * 100.0

    # 4. HEART: forehead wider than jaw, narrow chin, face tapers downward
    heart_raw = (
        0.40 * _min_score(fj, t["forehead_jaw"]["heart_min"], 0.16)
        + 0.25 * _max_score(jc, t["jaw_cheekbone"]["narrow_max"] + 0.04, 0.14)
        + 0.20 * _max_score(chin_taper, t["chin_jaw_taper"]["tapered_max"] + 0.05, 0.12)
        + 0.15 * _range_score(lw, 1.18, 1.44, 0.20)
    )
    scores["Heart"] = heart_raw * 100.0

    # 5. DIAMOND: cheekbones widest, narrower forehead, narrow jaw/chin
    diamond_raw = (
        0.38 * _max_score(fc, t["forehead_cheekbone"]["narrow_max"], 0.12)
        + 0.34 * _max_score(jc, t["jaw_cheekbone"]["narrow_max"] + 0.03, 0.12)
        + 0.15 * _max_score(chin_taper, t["chin_jaw_taper"]["tapered_max"] + 0.05, 0.12)
        + 0.13 * _range_score(lw, 1.24, 1.48, 0.20)
    )
    scores["Diamond"] = diamond_raw * 100.0

    # 6. OBLONG: significantly longer than wide, forehead/cheekbones/jaw relatively similar
    oblong_raw = (
        0.52 * _min_score(lw, t["length_width"]["long_min"], 0.20)
        + 0.24 * _range_score(fc, 0.86, 1.06, 0.14)
        + 0.24 * _range_score(jc, 0.78, 1.02, 0.14)
    )
    scores["Oblong"] = oblong_raw * 100.0

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    best_shape, best_score = ranked[0]
    alt_shape, _ = ranked[1]

    # Clamp heuristic match score to a clean integer range [55, 96]
    match_score = int(round(max(55.0, min(96.0, best_score))))

    return {
        "face_shape": best_shape,
        "match_score": match_score,
        "alternative_shape": alt_shape,
        "explanation": FACE_SHAPE_EXPLANATIONS[best_shape],
    }
