# Python hand tracking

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

## Tests

```bash
cd python
python -m unittest discover -s tests -v
```
