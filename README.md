# AirCAD

> **Zero-hardware 3D CAD workspace combining computer vision hand tracking with real-time holographic graphics.**

AirCAD turns your 3D part designs into interactive holograms. Import a CAD part, see it as a
translucent glass surface or a glowing point cloud, then grab it, spin it, drag it, link it to
other parts, recolor it and detach it again — with your bare hands in front of a webcam or with
a normal mouse and keyboard. No headset, controller or special hardware required.

Hand tracking, gesture recognition and holographic rendering run in the browser with MediaPipe
and Three.js/WebGL. An optional local Node.js backend validates and simplifies STL uploads, and
an optional Python bridge can capture the webcam and stream hand landmarks into the same UI.

## What makes AirCAD different

- **Zero hardware.** A webcam is enough. Mouse control works with no camera at all.
- **Your CAD, not a demo scene.** Import STL, OBJ, PLY, glTF, GLB, FBX, 3MF and FCStd meshes.
- **Holographic assembly.** Translucent glass surfaces, glowing edges, labels and link lines.
- **Hands as the controller.** Point, pinch, twist, fist, rock sign and two-hand zoom.
- **Two tracking engines.** Browser MediaPipe by default, or the Python bridge when you want
  the camera and model running outside the browser.
- **Local-first.** Models, processing and saved files stay on your machine.

## At a glance

| Area | Technology |
|---|---|
| UI and 3D rendering | Three.js, WebGL, Vite |
| Hand tracking | MediaPipe Hand Landmarker (browser) or MediaPipe Hands (Python) |
| Optional Python bridge | OpenCV + MediaPipe + WebSocket |
| Optional backend | Dependency-free Node.js HTTP server |
| Supported imports | `.stl`, `.obj`, `.ply`, `.gltf`, `.glb`, `.fbx`, `.3mf`, `.fcstd` |
| Saved model format | Server-generated binary glTF (`.glb`) |
| Tests | Node `node:test` + Python `unittest` |

## Quick start

### Prerequisites

- **Node.js 18 or newer** and npm.
- A modern browser with WebGL 2: Chrome, Edge or Firefox.
- A webcam for hand gestures. Mouse control needs no camera.
- Optional: **Python 3.10–3.12** for the Python hand bridge. MediaPipe wheels are not
  available for every newer Python release.

Linux users may also need the usual webcam and OpenGL drivers for their camera and GPU.

### Install

```bash
git clone https://github.com/MohammedAH10/Holo-Interparts.git aircad
cd aircad
npm install
```

`npm install` downloads the MediaPipe hand model and copies the WASM runtime into `public/`.
If that download is blocked, AirCAD falls back to fetching both from a CDN at runtime.

### Run with browser hand tracking

```bash
npm run dev
```

Open the URL Vite prints — normally <http://localhost:5173> — and choose **Start camera**.
Camera access only works on `http://localhost` or HTTPS. Choose **Try demo designs** if you
want to explore the UI without a webcam.

### Run with the STL backend

The backend is optional. It adds server-side STL validation, mesh simplification, and the
**Saved models** library. Start it in a second terminal:

```bash
npm run server
```

Or start Vite and the backend together:

```bash
npm run dev:all
```

Vite proxies `/api` to `http://localhost:8787`. Saved models live in `server/data/` and are
ignored by git. If the backend is offline, STL files still import locally in the browser, just
without server-side processing or the saved library.

### Production build

```bash
npm run build
npm start
```

Open <http://localhost:8787>. The Node server serves the built `dist/` output and the API from
one process.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8787` | Backend HTTP port |
| `HOST` | `0.0.0.0` | Backend bind address |
| `HOLO_MAX_UPLOAD` | `62914560` (60 MB) | Maximum STL upload size |
| `HOLO_MAX_TRIANGLES` | `250000` | Triangle budget passed to the simplifier |
| `HOLO_API_TARGET` | `http://localhost:8787` | Vite proxy target during development |
| `HOLO_PYTHON` | auto-detected | Python interpreter used by the bridge launcher |

## Python hand tracking bridge

The default mode runs MediaPipe inside the browser. The Python bridge is for setups where you
want Python to own the webcam. It streams JPEG preview frames, 21 landmarks per hand and
resolved **Left** / **Right** labels to the UI over WebSocket. The browser then feeds those
landmarks into the same gesture engine and scene as the browser tracker.

### Setup

```bash
cd python
uv venv --python 3.12
source .venv/bin/activate
uv pip install -r requirements.txt
cd ..
```

Without `uv`, use `python3.12 -m venv .venv` and `pip install -r requirements.txt`.

### Run

```bash
npm run hand-bridge
```

Leave `npm run dev` (or `npm run dev:all`) running in another terminal, open the UI and choose
**Python hand tracking**. The bridge listens on `ws://127.0.0.1:8790/ws`. Override the address
with `?bridge=ws://host:port/ws` in the page URL, or with
`localStorage.setItem('holo.bridgeUrl', 'ws://host:port/ws')`.

The Python process owns the webcam while it runs, so stop the browser camera first. Use
`npm run hand-bridge -- --camera 1` to pick a different device. Add `--no-video` to stream
landmarks only. The full CLI and message reference is in [`python/README.md`](python/README.md).
