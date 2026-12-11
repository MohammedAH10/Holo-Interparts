"""OpenCV drawing helpers for the hand tracking demo."""

from __future__ import annotations

import cv2
import mediapipe as mp

_FPS_POSITION = (12, 30)
_FPS_COLOR = (230, 230, 230)


def draw_skeleton(frame, hand_landmarks) -> None:
    """Draw the MediaPipe hand skeleton and landmarks on ``frame``."""
    mp.solutions.drawing_utils.draw_landmarks(
        frame,
        hand_landmarks,
        mp.solutions.hands.HAND_CONNECTIONS,
        mp.solutions.drawing_styles.get_default_hand_landmarks_style(),
        mp.solutions.drawing_styles.get_default_hand_connections_style(),
    )


def draw_fps(frame, fps: float) -> None:
    """Draw a smoothed frame-rate readout in the top-left corner."""
    cv2.putText(
        frame,
        f"{fps:5.1f} FPS",
        _FPS_POSITION,
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        _FPS_COLOR,
        2,
        cv2.LINE_AA,
    )
