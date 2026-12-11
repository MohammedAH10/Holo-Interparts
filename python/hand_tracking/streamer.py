"""Capture webcam frames, run MediaPipe Hands, and publish bridge messages."""

from __future__ import annotations

import threading
import time

import cv2
import mediapipe as mp

from .labels import resolve_hand_label
from .protocol import HandSample, build_hand_message


class HandStreamer:
    """Background capture thread that keeps the latest hand packet available."""

    def __init__(
        self,
        *,
        camera: int = 0,
        width: int = 1280,
        height: int = 720,
        max_hands: int = 2,
        min_detection_confidence: float = 0.6,
        min_tracking_confidence: float = 0.5,
        swap_hands: bool = False,
        target_fps: float = 20.0,
        jpeg_quality: int = 70,
        video: bool = True,
    ) -> None:
        self.camera = camera
        self.width = width
        self.height = height
        self.max_hands = max_hands
        self.min_detection_confidence = min_detection_confidence
        self.min_tracking_confidence = min_tracking_confidence
        self.swap_hands = swap_hands
        self.target_fps = max(1.0, float(target_fps))
        self.jpeg_quality = min(100, max(10, int(jpeg_quality)))
        self.video = video

        self._lock = threading.Lock()
        self._latest: dict | None = None
        self._sequence = 0
        self._error: str | None = None
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    @property
    def error(self) -> str | None:
        with self._lock:
            return self._error

    @property
    def sequence(self) -> int:
        with self._lock:
            return self._sequence

    def latest(self) -> tuple[int, dict | None]:
        with self._lock:
            return self._sequence, self._latest

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(
            target=self._run, name="holo-hand-capture", daemon=True
        )
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=2.0)
            self._thread = None

    def _open_camera(self) -> cv2.VideoCapture:
        capture = cv2.VideoCapture(self.camera)
        capture.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
        capture.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)
        if not capture.isOpened():
            capture.release()
            raise RuntimeError(f"could not open camera {self.camera}")
        return capture

    def _samples(self, result) -> list[HandSample]:
        samples: list[HandSample] = []
        landmarks = result.multi_hand_landmarks or []
        handedness = result.multi_handedness or []
        for index, hand_landmarks in enumerate(landmarks):
            raw_label, score = "Unknown", 0.0
            if index < len(handedness):
                classes = handedness[index].classification
                if classes:
                    raw_label = classes[0].label
                    score = classes[0].score

            # The camera frame is sent unmirrored; the browser mirrors the
            # preview and landmark mapping. MediaPipe's mirrored-input
            # assumption is therefore wrong here, so resolve against it.
            label = resolve_hand_label(
                raw_label,
                score,
                mirrored=False,
                swap_hands=self.swap_hands,
            )
            points = [
                {"x": point.x, "y": point.y, "z": point.z}
                for point in hand_landmarks.landmark
            ]
            samples.append(HandSample(label.side, label.score, points))
        return samples

    def _encode_jpeg(self, frame) -> bytes | None:
        ok, encoded = cv2.imencode(
            ".jpg",
            frame,
            [int(cv2.IMWRITE_JPEG_QUALITY), self.jpeg_quality],
        )
        return encoded.tobytes() if ok else None

    def _run(self) -> None:
        capture = None
        hands = None
        interval = 1.0 / self.target_fps
        try:
            capture = self._open_camera()
            hands = mp.solutions.hands.Hands(
                max_num_hands=self.max_hands,
                min_detection_confidence=self.min_detection_confidence,
                min_tracking_confidence=self.min_tracking_confidence,
            )
            while not self._stop.is_set():
                started = time.monotonic()
                ok, frame = capture.read()
                if not ok:
                    raise RuntimeError("could not read a frame from the camera")

                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                rgb.flags.writeable = False
                result = hands.process(rgb)

                jpeg = self._encode_jpeg(frame) if self.video else None
                message = build_hand_message(
                    self._samples(result),
                    frame.shape[1],
                    frame.shape[0],
                    frame_jpeg=jpeg,
                )
                with self._lock:
                    self._latest = message
                    self._sequence += 1

                remaining = interval - (time.monotonic() - started)
                if remaining > 0:
                    self._stop.wait(remaining)
        except Exception as exc:  # surface capture/model errors to the CLI
            with self._lock:
                self._error = str(exc)
            self._stop.set()
        finally:
            if hands is not None:
                hands.close()
            if capture is not None:
                capture.release()
