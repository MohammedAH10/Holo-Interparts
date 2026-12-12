"""Wire protocol for the Python-to-browser hand bridge."""

from __future__ import annotations

import base64
import json
import time
from dataclasses import dataclass
from typing import Mapping, Sequence

LANDMARK_COUNT = 21
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8790
DEFAULT_PATH = "/ws"

_SIDES = ("Left", "Right")


@dataclass(frozen=True)
class HandSample:
    """One detected hand ready to serialise for the browser."""

    label: str
    score: float
    landmarks: Sequence[Mapping[str, float]]


def _side(value: object) -> str:
    side = str(value or "").strip().title()
    return side if side in _SIDES else "Unknown"


def _score(value: object) -> float:
    try:
        score = float(value)
    except (TypeError, ValueError):
        score = 0.0
    return round(min(1.0, max(0.0, score)), 3)


def landmark_points(
    landmarks: Sequence[Mapping[str, float]], digits: int = 5
) -> list[dict[str, float]]:
    """Return the first 21 landmark dictionaries with compact float rounding."""
    points = []
    for point in list(landmarks)[:LANDMARK_COUNT]:
        points.append(
            {
                "x": round(float(point["x"]), digits),
                "y": round(float(point["y"]), digits),
                "z": round(float(point["z"]), digits),
            }
        )
    return points


def build_hand_message(
    hands: Sequence[HandSample],
    width: int,
    height: int,
    *,
    timestamp_ms: float | None = None,
    frame_jpeg: bytes | None = None,
) -> dict:
    """Build the JSON object consumed by ``src/remoteHandTracking.js``."""
    message = {
        "type": "hands",
        "t": int(time.monotonic() * 1000) if timestamp_ms is None else int(timestamp_ms),
        "width": int(width),
        "height": int(height),
        "hands": [
            {
                "label": _side(hand.label),
                "score": _score(hand.score),
                "landmarks": landmark_points(hand.landmarks),
            }
            for hand in hands
        ],
    }
    if frame_jpeg:
        message["frame"] = frame_data_url(frame_jpeg)
    return message


def frame_data_url(jpeg: bytes, mime: str = "image/jpeg") -> str:
    """Encode an already-compressed camera frame for the browser canvas."""
    return f"data:{mime};base64,{base64.b64encode(jpeg).decode('ascii')}"


def encode_message(message: dict) -> str:
    """Serialise a bridge message without unnecessary whitespace."""
    return json.dumps(message, separators=(",", ":"))
