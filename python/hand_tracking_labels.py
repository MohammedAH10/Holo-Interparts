#!/usr/bin/env python3
"""Track hands from a webcam and label them Left or Right."""

from __future__ import annotations

import argparse
import sys
import time

import cv2
import mediapipe as mp

from hand_tracking.labels import resolve_hand_label
from hand_tracking.overlay import draw_fps, draw_hand_label, draw_skeleton

WINDOW = "AirCAD Hand Tracking"


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Detect hands from a webcam and label them Left / Right."
    )
    parser.add_argument("--camera", type=int, default=0, help="webcam index (default: 0)")
    parser.add_argument("--width", type=int, default=1280, help="capture width")
    parser.add_argument("--height", type=int, default=720, help="capture height")
    parser.add_argument(
        "--mirror",
        dest="mirror",
        action="store_true",
        default=True,
        help="mirror the frame like a selfie camera (default)",
    )
    parser.add_argument(
        "--no-mirror",
        dest="mirror",
        action="store_false",
        help="show the raw, unmirrored camera frame",
    )
    parser.add_argument(
        "--max-hands",
        type=int,
        default=2,
        choices=(1, 2),
        help="maximum number of hands to detect (default: 2)",
    )
    parser.add_argument(
        "--min-detection-confidence",
        type=float,
        default=0.6,
        help="minimum hand detection confidence (default: 0.6)",
    )
    parser.add_argument(
        "--min-tracking-confidence",
        type=float,
        default=0.5,
        help="minimum hand tracking confidence (default: 0.5)",
    )
    parser.add_argument(
        "--swap-hands",
        action="store_true",
        help="swap Left/Right if your camera reports the opposite side",
    )
    return parser.parse_args(argv)


def open_camera(index: int, width: int, height: int) -> cv2.VideoCapture:
    capture = cv2.VideoCapture(index)
    capture.set(cv2.CAP_PROP_FRAME_WIDTH, width)
    capture.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
    if not capture.isOpened():
        capture.release()
        raise RuntimeError(f"could not open camera {index}")
    return capture


def run(args: argparse.Namespace) -> int:
    try:
        capture = open_camera(args.camera, args.width, args.height)
    except RuntimeError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    try:
        with mp.solutions.hands.Hands(
            max_num_hands=args.max_hands,
            min_detection_confidence=args.min_detection_confidence,
            min_tracking_confidence=args.min_tracking_confidence,
        ) as hands:
            fps = 0.0
            previous = time.perf_counter()
            while True:
                ok, frame = capture.read()
                if not ok:
                    print("error: could not read a frame from the camera", file=sys.stderr)
                    return 1

                if args.mirror:
                    frame = cv2.flip(frame, 1)

                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                rgb.flags.writeable = False
                detection = hands.process(rgb)

                if detection.multi_hand_landmarks:
                    handedness = detection.multi_handedness or []
                    for index, hand_landmarks in enumerate(detection.multi_hand_landmarks):
                        draw_skeleton(frame, hand_landmarks)

                        result = handedness[index].classification[0] if index < len(handedness) else None
                        label = resolve_hand_label(
                            result.label if result else "Unknown",
                            result.score if result else 0.0,
                            mirrored=args.mirror,
                            swap_hands=args.swap_hands,
                        )
                        draw_hand_label(frame, hand_landmarks, label)

                now = time.perf_counter()
                delta = now - previous
                previous = now
                if delta > 0:
                    fps = (fps * 0.9) + (0.1 / delta)
                draw_fps(frame, fps)

                cv2.imshow(WINDOW, frame)
                if cv2.waitKey(1) & 0xFF in (27, ord("q")):
                    return 0
    finally:
        capture.release()
        cv2.destroyAllWindows()


def main(argv=None) -> int:
    try:
        return run(parse_args(argv))
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
