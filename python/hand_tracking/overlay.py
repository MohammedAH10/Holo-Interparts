"""OpenCV drawing helpers for the hand tracking demo."""

from __future__ import annotations

import cv2
import mediapipe as mp

from .labels import HandLabel

_FPS_POSITION = (12, 30)
_FPS_COLOR = (230, 230, 230)
_LABEL_FONT = cv2.FONT_HERSHEY_DUPLEX
_LABEL_TEXT = (24, 24, 24)
_LABEL_PADDING = 8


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


def draw_hand_label(frame, hand_landmarks, label: HandLabel) -> None:
    """Draw a colored badge with the left/right label above the hand."""
    height, width = frame.shape[:2]
    xs = [int(point.x * width) for point in hand_landmarks.landmark]
    ys = [int(point.y * height) for point in hand_landmarks.landmark]
    if not xs:
        return

    title = label.text.upper()
    subtitle = label.confidence
    title_scale, title_thickness = 0.9, 2
    (title_w, title_h), title_base = cv2.getTextSize(
        title, _LABEL_FONT, title_scale, title_thickness
    )
    (sub_w, sub_h), sub_base = cv2.getTextSize(subtitle, _LABEL_FONT, 0.55, 1)

    box_w = max(title_w, sub_w) + 2 * _LABEL_PADDING
    box_h = title_h + title_base + sub_h + sub_base + 3 * _LABEL_PADDING
    x = max(0, min(min(xs) - _LABEL_PADDING, width - box_w))
    y = max(0, min(ys) - box_h - 12)

    cv2.rectangle(frame, (x, y), (x + box_w, y + box_h), label.color, -1)
    cv2.putText(
        frame,
        title,
        (x + _LABEL_PADDING, y + _LABEL_PADDING + title_h),
        _LABEL_FONT,
        title_scale,
        _LABEL_TEXT,
        title_thickness,
        cv2.LINE_AA,
    )
    cv2.putText(
        frame,
        subtitle,
        (x + _LABEL_PADDING, y + 2 * _LABEL_PADDING + title_h + sub_h),
        _LABEL_FONT,
        0.55,
        _LABEL_TEXT,
        1,
        cv2.LINE_AA,
    )
