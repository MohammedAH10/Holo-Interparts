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

## How AirCAD works

1. **Open the workspace.** The webcam feed becomes the background; a hand skeleton and gesture
   ring appear over it.
2. **Bring in geometry.** Import one CAD file as a part, several files as an assembly, or load a
   built-in demo. Meshes become translucent glass surfaces with glowing edges and labels.
3. **Assemble with gestures.** Pinch to grab and move a part, twist your wrist to spin it, use
   the rock sign to link it to a neighbour, and make a fist to detach it again.
4. **Keep the result.** Recolor parts, rename them, switch between glass and point-cloud views,
   or upload an STL through the backend to keep it in the saved library.

The browser path uses MediaPipe Hand Landmarker + Three.js. The Python path replaces only the
hand source: OpenCV captures the webcam, MediaPipe extracts 21 landmarks per hand, and a
WebSocket carries them to the same gesture engine.

## Contents

- [Quick start](#quick-start)
- [Python hand tracking bridge](#python-hand-tracking-bridge)
- [Input modes](#input-modes)
- [Importing CAD parts](#importing-cad-parts)
- [Assembly gestures](#assembly-gestures)
- [Mouse and keyboard](#mouse-and-keyboard)
- [STL backend](#stl-backend)
- [Demo designs](#demo-designs)
- [Tips](#tips)
- [Troubleshooting](#troubleshooting)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Tests](#tests)
- [License](#license)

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

## Input modes

| Mode | How to start | Camera used by |
|---|---|---|
| Browser hand tracking | **Start camera** | Browser MediaPipe |
| Python hand tracking | **Python hand tracking** | Python bridge (`npm run hand-bridge`) |
| Mouse / demos | **Use mouse instead** or **Try demo designs** | No camera |

You can switch at any time with **Switch to hand gestures / Switch to mouse control**. Switching
to mouse stops the active camera track and turns the camera light off. Mouse drag, zoom and click
also keep working while hand gestures are on.

## Importing CAD parts

- **Import CAD** accepts one or more `.stl`, `.obj`, `.ply`, `.gltf`, `.glb`, `.fbx`, `.3mf`
  or `.fcstd` files.
- One file opens as a single part. Several files become a scattered assembly of independent parts.
- **Add parts** appends more independent parts to the current model, up to the shader limit of
  24 parts.
- Drag files onto the workspace: one file opens it, several build an assembly.
- New parts never inherit another part's group, so you can pinch and spin each one on its own.
- A single `.stl` import uses the backend when available and appears in **Saved models**.
  Multi-file imports and non-STL formats are processed locally in the browser.
- `.3mf` archives are read in the browser, including components, build-item transforms and base
  material colors.
- `.fcstd` files are read when FreeCAD saved embedded mesh data (Mesh workbench objects or STL
  imports converted to meshes). B-rep-only documents must be re-exported from FreeCAD as STL,
  3MF or another mesh format.
- Select a part to edit its title, recolor its point cloud, glass surface and label, or detach it
  from its group. Colors and transforms are kept while you drag, link and switch models.

## Assembly gestures

Pinch a part to grab it. It stays where you release it. Twist your wrist to spin a single part
or linked group. Drag it near another part, then show the rock sign to lock the two groups
together. Locked parts move and spin as one and are joined by a glowing link. Make a fist while
a linked part is selected to detach it again.

| Gesture | Effect |
|---|---|
| Open hand / move | Rotate and tilt the assembly |
| Rock sign (index + pinky) | Lock the touched or selected part to its nearest neighbour |
| Fist | Detach the touched or selected part from its group |
| Point (index finger) | Highlight the part under your fingertip; hold still to select it |
| Pinch while over a part | Grab and drag it; twist your wrist to spin it |
| Two hands | Move them apart or together to zoom |
| Peace sign (hold ~0.3 s) | Jump to the next model |

## Mouse and keyboard

- Drag = rotate · scroll = zoom · click a part = inspect it.
- `D` = detach selected part · `U` = unlink all parts · `R` = reset view.
- `←` / `→` or `1`–`4` = switch model · `H` = show or hide the controls.
- The top-right toolbar toggles the camera background, hand skeleton, labels, glass surface and
  fullscreen.

The left panel and toolbar cover part of the model. Click the small tab on the left edge or
press `H` to retract them for a full view. The choice is remembered between visits.

## STL backend

The backend is dependency-free Node.js and only accepts `.stl` uploads. Every other import
format is parsed entirely in the browser and does not need the server:

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Health check and processing limits |
| `GET /api/models` | List saved models |
| `POST /api/models` | Multipart upload in the `file` field |
| `GET /api/models/:id` | Model metadata |
| `GET /api/models/:id/model.glb` | Processed GLB served to WebGL |
| `GET /api/models/:id/source.stl` | Original STL |
| `DELETE /api/models/:id` | Remove a saved model |

On upload the server detects binary or ASCII STL, rejects invalid or non-finite geometry, welds
vertices, removes degenerate and duplicate triangles, rebuilds normals, simplifies dense meshes,
computes bounds and writes a self-contained GLB. Defaults are a 60 MB upload limit and 250,000
triangles, configurable with `HOLO_MAX_UPLOAD` and `HOLO_MAX_TRIANGLES`.

## Demo designs

Four point-cloud designs ship with AirCAD: **Turbofan Jet Engine**, **Radial Aircraft Engine**,
**Sports Car** and **Human Brain**. Choose **Try demo designs** on the start screen (mouse
controls, no camera required) or use the **Try a demo design** list in the left panel. Import your
own CAD to work with solid, linkable parts.

| Demo | Parts |
|---|---|
| Turbofan Jet Engine | Fan, guide vanes, compressors, combustor, turbines, shaft, nozzle |
| Radial Aircraft Engine | Crankcase, 9 cylinders, pistons, rods, crankshaft, exhaust ring, supercharger |
| Sports Car | Body panels, chassis, engine, drivetrain, seats, wheels, brakes |
| Human Brain | Lobes, cerebellum, brainstem, corpus callosum, thalamus, hippocampus, amygdala, hypothalamus |

## Tips

- Use even light and a plain background. Keep your hand 40–80 cm from the camera, palm facing it.
- Pinch, drag close to another part, then show the rock sign to lock them.
- Twist your wrist while pinching to spin the grabbed part or linked group.
- The peace sign needs a short hold so it does not trigger by accident.
- If labels overlap, press `H` to retract the controls and use the full width.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Camera permission denied | Allow camera access in the address bar, then reload. Use `http://localhost` or HTTPS. |
| “Hand model failed to load” | Allow the one-time MediaPipe download, or check access to the CDN. Mouse mode still works. |
| Python bridge will not connect | Start `npm run hand-bridge`, keep the UI open, and check that port `8790` is free. |
| Python bridge is using the wrong camera | Run `npm run hand-bridge -- --camera 1` (or another index). |
| Camera is busy | Only one process can own the webcam at a time. Stop the browser camera before starting the Python bridge. |
| Backend dot stays offline | Start `npm run server`; STL files still import locally without it. |
| Import is rejected | Check the file extension and geometry. B-rep-only FCStd documents must be re-exported as a mesh format. |
| Slow or choppy rendering | Close heavy tabs, lower the camera resolution with `--width`/`--height`, or use `--no-video` on the Python bridge. |

## Project structure

```text
src/main.js                  app loop, overlays, gesture -> action, UI, imports
src/handTracking.js          browser MediaPipe Hand Landmarker wrapper
src/remoteHandTracking.js    WebSocket client for the Python bridge
src/handBridge/protocol.js   bridge packet validation and URL resolution
src/gestureEngine.js         landmarks -> stable per-hand gesture state
src/scene.js                 Three.js renderer, picking, dragging, part groups
src/scene/solidParts.js      translucent CAD meshes and glowing edge overlays
src/assembly/groups.js       pure part-link group helpers
src/import/                  format loaders, zip, 3MF, FCStd and model factories
src/editing/addPart.js       load a CAD file and align it to the current pack
src/models/                  built-in demo designs and point sampling
src/api/models.js            backend health, upload, saved list and GLB loading
server/                      dependency-free Node HTTP API, STL, mesh and GLB pipeline
python/hand_stream.py        webcam -> MediaPipe -> WebSocket bridge
python/hand_tracking/        labels, wire protocol, capture thread and demo overlay
scripts/                     setup, dev launcher, Python bridge and Python test runners
test/                        Node parser, mesh, GLB, API, import, assembly and bridge tests
```

The deeper design documents remain useful:

- [`CAD_IMPORT_BUILD_GUIDE.md`](CAD_IMPORT_BUILD_GUIDE.md) — import pipeline and build map.
- [`SYSTEM_ARCHITECTURE_AND_FLOWCHARTS.md`](SYSTEM_ARCHITECTURE_AND_FLOWCHARTS.md) —
  architecture, frame loop, gesture state machine and data flow.
- [`python/README.md`](python/README.md) — standalone Python demo, bridge CLI and wire protocol.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Vite with hot reload |
| `npm run dev:all` | Start Vite and the Node backend together |
| `npm run server` | Start only the STL backend on port 8787 |
| `npm run dev:server` | Start the backend with file watching |
| `npm run build` | Build the production bundle into `dist/` |
| `npm start` | Serve the production bundle and API |
| `npm run hand-bridge` | Start the Python hand tracking bridge |
| `npm test` | Run Node tests |
| `npm run test:python` | Run Python unit tests |

## Tests

```bash
npm test
npm run test:python
```

The suite includes tests for STL parsing, mesh repair and simplification, GLB writing, the HTTP
API, 3MF and FCStd parsing, ZIP reading, assembly groups, solid parts and both sides of the
Python bridge protocol. Run `npm run build` before shipping to check that the production bundle
compiles.

## License

AirCAD is released under the [MIT License](LICENSE).
