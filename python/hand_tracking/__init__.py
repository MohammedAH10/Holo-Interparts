"""Webcam hand tracking with left and right hand labels."""

from .labels import HandLabel, label_color, normalize_side, resolve_hand_label

__all__ = ["HandLabel", "label_color", "normalize_side", "resolve_hand_label"]
