"""Unit tests for left/right label resolution (no camera or MediaPipe needed)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hand_tracking.labels import (  # noqa: E402
    label_color,
    normalize_side,
    resolve_hand_label,
)


class NormalizeSideTests(unittest.TestCase):
    def test_accepts_known_labels_in_any_case(self):
        self.assertEqual(normalize_side("Left"), "Left")
        self.assertEqual(normalize_side("RIGHT"), "Right")
        self.assertEqual(normalize_side("  right "), "Right")

    def test_unknown_values_become_unknown(self):
        for raw in (None, "", "hand", 42):
            self.assertEqual(normalize_side(raw), "Unknown")


class ResolveHandLabelTests(unittest.TestCase):
    def test_mirrored_frame_keeps_mediapipe_label(self):
        label = resolve_hand_label("Left", 0.87, mirrored=True)
        self.assertEqual(label.side, "Left")
        self.assertEqual(label.text, "Left")
        self.assertEqual(label.confidence, "87%")
        self.assertTrue(label.mirrored)
        self.assertFalse(label.swapped)

    def test_unmirrored_frame_swaps_label(self):
        self.assertEqual(resolve_hand_label("Left", mirrored=False).side, "Right")
        self.assertEqual(resolve_hand_label("Right", mirrored=False).side, "Left")

    def test_manual_swap_applies_after_mirror_correction(self):
        self.assertEqual(
            resolve_hand_label("Left", mirrored=False, swap_hands=True).side, "Left"
        )
        self.assertEqual(
            resolve_hand_label("Left", mirrored=True, swap_hands=True).side, "Right"
        )

    def test_unknown_is_never_swapped(self):
        label = resolve_hand_label("hand", mirrored=False, swap_hands=True)
        self.assertEqual(label.side, "Unknown")
        self.assertEqual(label.text, "Unknown")

    def test_score_is_clamped_and_defaults_on_bad_input(self):
        self.assertEqual(resolve_hand_label("Left", 1.7).score, 1.0)
        self.assertEqual(resolve_hand_label("Left", -2).score, 0.0)
        self.assertEqual(resolve_hand_label("Left", "n/a").score, 0.0)
        self.assertEqual(resolve_hand_label("Left", None).score, 0.0)

    def test_color_differs_for_left_and_right(self):
        self.assertEqual(label_color("Left"), (255, 176, 0))
        self.assertEqual(label_color("Right"), (0, 176, 255))
        self.assertNotEqual(label_color("Left"), label_color("Right"))
        self.assertEqual(label_color("bogus"), label_color("Unknown"))


if __name__ == "__main__":
    unittest.main()
