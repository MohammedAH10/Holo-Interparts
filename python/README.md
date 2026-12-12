# AirCAD Python hand tracking

Standalone webcam demo that detects up to two hands with MediaPipe and draws a
clear **Left** or **Right** badge above each hand. It runs independently of the
Node/Three.js app and only needs a webcam.

## Setup

MediaPipe wheels usually ship for Python 3.9–3.12, so prefer one of those
versions if `pip install` cannot find a wheel.

```bash
cd python
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Run

```bash
python hand_tracking_labels.py
```

Point your open palms at the webcam. Each hand gets a colored badge with its
side and MediaPipe's confidence. Press `q` or `Esc` to quit.

| Option | Default | Description |
|---|---|---|
| `--camera` | `0` | Webcam index |
| `--width` / `--height` | `1280` / `720` | Requested capture size |
| `--mirror` / `--no-mirror` | mirrored | Selfie-style flip of the preview |
| `--max-hands` | `2` | Detect one or two hands |
| `--min-detection-confidence` | `0.6` | MediaPipe detection threshold |
| `--min-tracking-confidence` | `0.5` | MediaPipe tracking threshold |
| `--swap-hands` | off | Swap Left/Right if your camera reports the opposite side |

Examples:

```bash
python hand_tracking_labels.py --camera 1
python hand_tracking_labels.py --no-mirror --swap-hands
```

## How the left/right label works

MediaPipe infers handedness assuming the input image is mirrored, like a selfie
camera. The preview is mirrored by default, so labels appear from your point of
view. With `--no-mirror` the reported sides are swapped back automatically.
`--swap-hands` applies one more swap for cameras that report the opposite side.

The mapping is isolated in `hand_tracking/labels.py` and covered by tests that
do not need a camera, MediaPipe, or OpenCV.

## Stream to the AirCAD UI

`hand_stream.py` runs the same hand detection and sends every frame to the
browser over WebSocket. The UI draws the Python camera feed and feeds the
landmarks into its existing gesture engine, so parts, labels and gestures keep
working.

Start the bridge from the repository root:

```bash
npm run hand-bridge
```

This uses `python/.venv/bin/python` when it exists, otherwise your system
`python3`. Set `HOLO_PYTHON` to point at a specific interpreter. Then open the
UI, choose **Python hand tracking**, and allow the bridge a moment to connect.

| Bridge option | Default | Description |
|---|---|---|
| `--host` / `--port` | `127.0.0.1` / `8790` | WebSocket bind address |
| `--camera` | `0` | Webcam index |
| `--width` / `--height` | `1280` / `720` | Capture size |
| `--fps` | `20` | Target stream rate |
| `--jpeg-quality` | `70` | Preview JPEG quality |
| `--no-video` | off | Send landmarks only, keep the UI background dark |
| `--max-hands` | `2` | Detect one or two hands |
| `--swap-hands` | off | Swap Left/Right if your camera is reversed |

The browser connects to `ws://127.0.0.1:8790/ws` by default. Override it with
`?bridge=ws://host:port/ws` or `localStorage.setItem('holo.bridgeUrl', ...)`.

Each WebSocket message is JSON:

```json
{
  "type": "hands",
  "t": 1234,
  "width": 1280,
  "height": 720,
  "hands": [
    { "label": "Left", "score": 0.98, "landmarks": [{ "x": 0.5, "y": 0.4, "z": -0.01 }] }
  ],
  "frame": "data:image/jpeg;base64,..."
}
```

`frame` is optional and `landmarks` always contains 21 points in raw, unmirrored
camera coordinates. The browser mirrors both the preview and the landmarks.

## Tests

```bash
cd python
python -m unittest discover -s tests -v
```
