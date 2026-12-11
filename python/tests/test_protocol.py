"""Unit tests for the Python hand bridge wire format."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hand_tracking.protocol import (  # noqa: E402
    HandSample,
    build_hand_message,
    encode_message,
    frame_data_url,
    landmark_points,
)


def sample(label="Left", score=0.876, count=21):
    points = [{"x": 0.1 + i / 100, "y": 0.2 + i / 100, "z": -0.001 * i} for i in range(count)]
    return HandSample(label=label, score=score, landmarks=points)


class LandmarkTests(unittest.TestCase):
    def test_rounds_and_limits_landmarks_to_21(self):
        points = landmark_points(sample(count=25).landmarks)
        self.assertEqual(len(points), 21)
        self.assertEqual(points[0], {"x": 0.1, "y": 0.2, "z": 0.0})
        self.assertEqual(points[20]["x"], 0.3)


class MessageTests(unittest.TestCase):
    def test_builds_a_hands_packet_with_resolved_metadata(self):
        message = build_hand_message(
            [sample("Left", 1.7), sample("sideways", -1)],
            1280,
            720,
            timestamp_ms=1234,
        )
        self.assertEqual(message["type"], "hands")
        self.assertEqual(message["t"], 1234)
        self.assertEqual(message["width"], 1280)
        self.assertEqual(message["height"], 720)
        self.assertEqual([hand["label"] for hand in message["hands"]], ["Left", "Unknown"])
        self.assertEqual([hand["score"] for hand in message["hands"]], [1.0, 0.0])
        self.assertEqual(len(message["hands"][0]["landmarks"]), 21)
        self.assertNotIn("frame", message)

    def test_attaches_a_jpeg_data_url_only_when_provided(self):
        message = build_hand_message([sample()], 640, 480, frame_jpeg=b"\xff\xd8\xff")
        self.assertTrue(message["frame"].startswith("data:image/jpeg;base64,"))

    def test_frame_data_url_encodes_bytes(self):
        self.assertEqual(frame_data_url(b"abc"), "data:image/jpeg;base64,YWJj")

    def test_encoded_message_is_compact_json(self):
        message = build_hand_message([sample()], 640, 480, timestamp_ms=7)
        encoded = encode_message(message)
        self.assertNotIn(" ", encoded)
        self.assertEqual(json.loads(encoded)["t"], 7)


if __name__ == "__main__":
    unittest.main()
