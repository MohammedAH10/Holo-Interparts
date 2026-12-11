"""Map MediaPipe handedness output to user-facing left/right labels."""

from __future__ import annotations

from dataclasses import dataclass

_FLIPPED = {"Left": "Right", "Right": "Left"}

# BGR colors used by the OpenCV overlay.
_COLORS = {
    "Left": (255, 176, 0),
    "Right": (0, 176, 255),
    "Unknown": (180, 180, 180),
}


def normalize_side(raw: object) -> str:
    """Return ``Left``, ``Right`` or ``Unknown`` for a raw handedness label."""
    side = str(raw or "").strip().title()
    return side if side in _FLIPPED else "Unknown"


@dataclass(frozen=True)
class HandLabel:
    """Resolved label for one detected hand."""

    side: str
    score: float
    mirrored: bool
    swapped: bool

    @property
    def text(self) -> str:
        return self.side

    @property
    def confidence(self) -> str:
        return f"{self.score:.0%}"

    @property
    def color(self) -> tuple[int, int, int]:
        return label_color(self.side)


def resolve_hand_label(
    raw_label: object,
    score: object = 0.0,
    *,
    mirrored: bool = True,
    swap_hands: bool = False,
) -> HandLabel:
    """Turn MediaPipe's handedness output into a display label.

    MediaPipe assumes the input frame is mirrored, as it is with a selfie
    camera. When the frame is not mirrored the reported side is reversed, so it
    is flipped back here. ``swap_hands`` applies a final manual correction for
    cameras that report the opposite side.
    """
    side = normalize_side(raw_label)

    if side in _FLIPPED and not mirrored:
        side = _FLIPPED[side]
    if side in _FLIPPED and swap_hands:
        side = _FLIPPED[side]

    try:
        confidence = float(score)
    except (TypeError, ValueError):
        confidence = 0.0

    return HandLabel(
        side=side,
        score=min(1.0, max(0.0, confidence)),
        mirrored=bool(mirrored),
        swapped=bool(swap_hands),
    )


def label_color(side: object) -> tuple[int, int, int]:
    """BGR color for a hand side, used for the label badge and skeleton."""
    return _COLORS.get(normalize_side(side), _COLORS["Unknown"])
