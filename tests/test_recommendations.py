"""Unit tests for eyewear recommendation mapping."""

import os
import unittest

from config import BASE_DIR
from recommendations import ALL_FRAMES, get_recommendations


class TestRecommendations(unittest.TestCase):
    def test_expected_mappings(self):
        expected = {
            "Oval": ["Rectangle", "Aviator", "Wayfarer"],
            "Round": ["Rectangle", "Square", "Geometric"],
            "Square": ["Round", "Oval", "Aviator"],
            "Heart": ["Round", "Oval", "Rimless"],
            "Diamond": ["Oval", "Cat Eye", "Browline"],
            "Oblong": ["Oversized", "Square", "Wayfarer"],
        }
        for shape, names in expected.items():
            recs = get_recommendations(shape)
            self.assertEqual([r["name"] for r in recs], names)
            for rec in recs:
                self.assertTrue(rec["reason"])
                self.assertTrue(rec["asset"].startswith("/static/frames/"))

    def test_all_svg_assets_exist(self):
        for frame in ALL_FRAMES:
            rel_path = frame["asset"].lstrip("/")
            full_path = os.path.join(BASE_DIR, rel_path)
            self.assertTrue(os.path.isfile(full_path), f"Missing SVG asset: {full_path}")


if __name__ == "__main__":
    unittest.main()
