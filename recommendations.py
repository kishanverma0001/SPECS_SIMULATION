"""Rule-based eyewear recommendation mapping for each face shape."""

RECOMMENDATIONS = {
    "Oval": [
        {
            "name": "Rectangle",
            "reason": "Structured angles add subtle definition while complementing balanced proportions.",
            "asset": "/static/frames/rectangle.svg",
        },
        {
            "name": "Aviator",
            "reason": "Teardrop contours echo naturally balanced facial symmetry.",
            "asset": "/static/frames/aviator.svg",
        },
        {
            "name": "Wayfarer",
            "reason": "Classic slightly tapered rims maintain proportion without overwhelming features.",
            "asset": "/static/frames/wayfarer.svg",
        },
    ],
    "Round": [
        {
            "name": "Rectangle",
            "reason": "Crisp horizontal lines add structure and elongate softer facial contours.",
            "asset": "/static/frames/rectangle.svg",
        },
        {
            "name": "Square",
            "reason": "Defined corners create visual contrast against fuller cheeks and rounded curves.",
            "asset": "/static/frames/square.svg",
        },
        {
            "name": "Geometric",
            "reason": "Distinctive angular edges bring sharpness and balanced definition.",
            "asset": "/static/frames/geometric.svg",
        },
    ],
    "Square": [
        {
            "name": "Round",
            "reason": "Curved rims soften strong jaw angles and balance a structured forehead.",
            "asset": "/static/frames/round.svg",
        },
        {
            "name": "Oval",
            "reason": "Gentle, rounded edges offset angular features with a smoother profile.",
            "asset": "/static/frames/oval.svg",
        },
        {
            "name": "Aviator",
            "reason": "Sweeping lower curves contrast nicely with a defined jawline.",
            "asset": "/static/frames/aviator.svg",
        },
    ],
    "Heart": [
        {
            "name": "Round",
            "reason": "Balanced circular rims soften a wider upper face and complement a narrower chin.",
            "asset": "/static/frames/round.svg",
        },
        {
            "name": "Oval",
            "reason": "Smooth proportions draw focus toward the eyes and harmonize lower-face taper.",
            "asset": "/static/frames/oval.svg",
        },
        {
            "name": "Rimless",
            "reason": "Lightweight, minimal edges avoid adding extra visual weight to the forehead.",
            "asset": "/static/frames/rimless.svg",
        },
    ],
    "Diamond": [
        {
            "name": "Oval",
            "reason": "Soft curves balance prominent cheekbones and complement a narrower brow and chin.",
            "asset": "/static/frames/oval.svg",
        },
        {
            "name": "Cat Eye",
            "reason": "Upswept upper corners highlight the eyes and add width to the brow line.",
            "asset": "/static/frames/cat-eye.svg",
        },
        {
            "name": "Browline",
            "reason": "Accentuated upper rims add visual width to a narrower forehead.",
            "asset": "/static/frames/browline.svg",
        },
    ],
    "Oblong": [
        {
            "name": "Oversized",
            "reason": "Taller frame depth breaks up vertical length and adds horizontal balance.",
            "asset": "/static/frames/oversized.svg",
        },
        {
            "name": "Square",
            "reason": "Bold, taller proportions create the appearance of added facial width.",
            "asset": "/static/frames/square.svg",
        },
        {
            "name": "Wayfarer",
            "reason": "Substantial temples and balanced depth complement an elongated profile.",
            "asset": "/static/frames/wayfarer.svg",
        },
    ],
}

ALL_FRAMES = [
    {"name": "Rectangle", "asset": "/static/frames/rectangle.svg"},
    {"name": "Square", "asset": "/static/frames/square.svg"},
    {"name": "Round", "asset": "/static/frames/round.svg"},
    {"name": "Oval", "asset": "/static/frames/oval.svg"},
    {"name": "Aviator", "asset": "/static/frames/aviator.svg"},
    {"name": "Wayfarer", "asset": "/static/frames/wayfarer.svg"},
    {"name": "Geometric", "asset": "/static/frames/geometric.svg"},
    {"name": "Rimless", "asset": "/static/frames/rimless.svg"},
    {"name": "Cat Eye", "asset": "/static/frames/cat-eye.svg"},
    {"name": "Browline", "asset": "/static/frames/browline.svg"},
    {"name": "Oversized", "asset": "/static/frames/oversized.svg"},
    {"name": "Clubmaster", "asset": "/static/frames/clubmaster.svg"},
    {"name": "Navigator", "asset": "/static/frames/navigator.svg"},
    {"name": "Hexagonal", "asset": "/static/frames/hexagonal.svg"},
]


def get_recommendations(face_shape: str) -> list[dict]:
    """Return the three recommended frame styles for a given face shape."""
    return RECOMMENDATIONS.get(face_shape, RECOMMENDATIONS["Oval"])
