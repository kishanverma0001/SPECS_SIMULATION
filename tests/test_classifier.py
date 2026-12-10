"""Unit tests for the rule-based face shape classifier."""

import unittest

from classifier import classify_face_shape


class TestClassifier(unittest.TestCase):
    def test_oval_classification(self):
        result = classify_face_shape(
            {
                "face_length_width_ratio": 1.36,
                "forehead_cheekbone_ratio": 0.94,
                "jaw_cheekbone_ratio": 0.82,
                "forehead_jaw_ratio": 1.14,
                "jaw_angle": 130.0,
                "chin_jaw_taper_ratio": 0.62,
            }
        )
        self.assertEqual(result["face_shape"], "Oval")
        self.assertGreaterEqual(result["match_score"], 55)
        self.assertLessEqual(result["match_score"], 96)

    def test_round_classification(self):
        result = classify_face_shape(
            {
                "face_length_width_ratio": 1.15,
                "forehead_cheekbone_ratio": 0.95,
                "jaw_cheekbone_ratio": 0.88,
                "forehead_jaw_ratio": 1.08,
                "jaw_angle": 134.0,
                "chin_jaw_taper_ratio": 0.68,
            }
        )
        self.assertEqual(result["face_shape"], "Round")

    def test_square_classification(self):
        result = classify_face_shape(
            {
                "face_length_width_ratio": 1.20,
                "forehead_cheekbone_ratio": 0.97,
                "jaw_cheekbone_ratio": 0.95,
                "forehead_jaw_ratio": 1.02,
                "jaw_angle": 115.0,
                "chin_jaw_taper_ratio": 0.72,
            }
        )
        self.assertEqual(result["face_shape"], "Square")

    def test_heart_classification(self):
        result = classify_face_shape(
            {
                "face_length_width_ratio": 1.30,
                "forehead_cheekbone_ratio": 0.96,
                "jaw_cheekbone_ratio": 0.74,
                "forehead_jaw_ratio": 1.30,
                "jaw_angle": 128.0,
                "chin_jaw_taper_ratio": 0.48,
            }
        )
        self.assertEqual(result["face_shape"], "Heart")

    def test_diamond_classification(self):
        result = classify_face_shape(
            {
                "face_length_width_ratio": 1.34,
                "forehead_cheekbone_ratio": 0.80,
                "jaw_cheekbone_ratio": 0.73,
                "forehead_jaw_ratio": 1.09,
                "jaw_angle": 127.0,
                "chin_jaw_taper_ratio": 0.50,
            }
        )
        self.assertEqual(result["face_shape"], "Diamond")

    def test_oblong_classification(self):
        result = classify_face_shape(
            {
                "face_length_width_ratio": 1.56,
                "forehead_cheekbone_ratio": 0.95,
                "jaw_cheekbone_ratio": 0.90,
                "forehead_jaw_ratio": 1.05,
                "jaw_angle": 126.0,
                "chin_jaw_taper_ratio": 0.65,
            }
        )
        self.assertEqual(result["face_shape"], "Oblong")


if __name__ == "__main__":
    unittest.main()
