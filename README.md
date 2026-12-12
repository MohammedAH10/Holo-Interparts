# Holo-Interparts-3D
## Dev / Creator = MohammedAH10

Import CAD parts, assemble them with your bare hands, and lock them together. Your webcam is the background,
a hand skeleton and a gold ring follow your hand, and imported parts render as translucent glass CAD meshes with
glowing edges. Every new part starts independent, labels stay visible while you work, and every part title can be
edited in the part card.

Hand tracking and rendering run in the browser with MediaPipe Hand Landmarker + Three.js/WebGL.
An optional local Node backend processes STL uploads, validates and simplifies the mesh, and
serves it back as a compact GLB that the browser draws as a translucent CAD surface.

## Run

Needs Node.js 18+ and Chrome or Edge.

```bash
cd holo-interparts-3d
npm install
npm run dev
```

Open the URL Vite prints (normally http://localhost:5173) and click **Start camera**. Camera only works on `http://localhost` or `https`.
`npm install` copies the MediaPipe WASM and downloads the hand model into `public/`. If that download is blocked, the app fetches both from a CDN at runtime.

For STL uploads, saved models and backend processing, run the Node server in a second terminal:

```bash
npm run server
```

Or start both Vite and the backend together:

```bash
npm run dev:all
```

Vite proxies `/api` to `http://localhost:8787`. For a single production process:

```bash
npm run build
npm start
```

Then open http://localhost:8787. Runtime models are stored in `server/data/` and are ignored by git.

## Python hand tracking

The UI normally runs MediaPipe in the browser. It can instead use the Python
bridge, which captures the webcam with OpenCV and streams landmarks, Left/Right
labels and camera frames to the page over WebSocket:

```bash
cd python
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cd ..
npm run hand-bridge
```

Then open the UI and choose **Python hand tracking** on the start screen. The
bridge listens on `ws://127.0.0.1:8790/ws`; override it with
`?bridge=ws://host:port/ws`. The Python process owns the webcam while it runs,
so stop the browser camera first. See `python/README.md` for bridge options and
the message format.

## Importing parts

- **Import CAD** accepts one or more `.stl`, `.obj`, `.ply`, `.gltf`, `.glb`, `.fbx`, `.3mf` or `.fcstd` files.
- One file opens as a single part. Several files become a scattered assembly of independent parts.
- **Add parts** appends one or more independent parts to the current model, up to the shader limit of 24 parts.
- New parts never inherit another part's group. Pinch one to move or spin it on its own.
- Drag files onto the workspace too: one file opens it, several build an assembly.
- A single `.stl` import still uses the backend and appears in **Saved models**. Multi-file imports and
  non-STL files are processed locally in the browser.
- `.3mf` archives are read in the browser, including component transforms, build items and base material colors.
- `.fcstd` documents are read in the browser when FreeCAD saved embedded mesh data (Mesh workbench objects or
  STL imports converted to meshes). B-rep-only documents must be re-exported from FreeCAD as STL, 3MF or another mesh format.
- Glass models show their labels immediately. Select a part and edit its title directly in the part card.
- Select a part and use the color swatches or the color button in the part card to recolor that part's point cloud,
  glass surface and label. Colors are kept while you drag, link and switch parts.
- Part positions and spins are kept when you add more parts or switch models.
- Use **Detach selected part** (or `D`) to separate one part from an assembly.
- Use the cube button in the top-right toolbar to switch between the glass surface and the point cloud.

## Assembly gestures

Pinch a part to grab it. It stays where you release it. With your wrist, twist a single part or a linked group
to spin it. Drag it near another part, then show the rock sign to lock the two groups together. Locked parts move
and spin as one and are joined by a glowing link. Make a fist while a linked part is selected to detach it again.
Use **Unlink parts** or press `U` to release every group.

| Gesture | Effect |
|---|---|
| Open hand / move | Rotate and tilt the assembly |
| Rock sign (index + pinky) | Lock the touched or selected part to its nearest neighbour |
| Fist | Detach the touched or selected part from its group |
| Point (index finger) | Highlight the part under your fingertip; hold still to select it |
| Pinch while over a part | Grab and drag it; twist your wrist to spin it |
| Two hands | Move them apart or together to zoom |
| Peace sign (hold ~0.3 s) | Jump to the next model |

## STL backend

The backend is dependency-free Node.js and only accepts `.stl` files. 3MF, FCStd, OBJ, PLY, glTF, GLB and FBX
imports are parsed entirely in the browser and do not need the backend:

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Health check and processing limits |
| `GET /api/models` | List saved models |
| `POST /api/models` | Multipart upload in the `file` field |
| `GET /api/models/:id` | Model metadata |
| `GET /api/models/:id/model.glb` | Processed GLB served to WebGL |
| `GET /api/models/:id/source.stl` | Original STL |
| `DELETE /api/models/:id` | Remove a saved model |

On upload the server detects binary or ASCII STL, rejects invalid/non-finite geometry, welds
vertices, removes degenerate and duplicate triangles, rebuilds normals, simplifies dense
meshes, computes bounds/centre and writes a self-contained GLB. Defaults: 60 MB upload and
250,000 triangles; override with `HOLO_MAX_UPLOAD` and `HOLO_MAX_TRIANGLES`.

If the backend is offline, STL files still import locally in the browser, just without
server-side validation, simplification or the saved library.

## Demo designs

Four point-cloud designs are hardcoded and ship with the app: **Turbofan Jet Engine**, **Radial Aircraft Engine**,
**Sports Car** and **Human Brain**. Click **Try demo designs** on the start screen (no camera needed — mouse
controls are enabled) or use the **Try a demo design** list in the left panel. Import your own CAD to work with
solid, linkable parts.

## Models

Turbofan Jet Engine (fan, guide vanes, compressors, combustor, turbines, shaft, nozzle) ·
Radial Aircraft Engine (crankcase, 9 cylinders, pistons, rods, crankshaft, exhaust ring, supercharger) ·
Sports Car (body panels, chassis, engine, drivetrain, seats, wheels, brakes) ·
Human Brain (4 lobes, cerebellum, brainstem, corpus callosum, thalamus, hippocampus, amygdala, hypothalamus)

## Hand control or mouse control

You are never locked into one input. Use **Start camera** for hand gestures or **Use mouse instead** / **Try demo designs**
for mouse control, and switch whenever you like with the **Switch to hand gestures / Switch to mouse control** button in
the left panel. Switching to mouse stops the webcam track (the camera light turns off); switching back asks for the camera
again. Mouse drag/zoom/click keep working while hand gestures are on.

## Mouse and keyboard

Drag = rotate · scroll = zoom · click a part = inspect it · `D` = detach selected part · `U` = unlink all parts ·
`←` `→` or `1`–`4` = switch model · `R` = reset view. The top-right buttons toggle camera background, hand skeleton,
labels, glass surface and fullscreen.

## Full view (retractable controls)

The left panel and the top-right toolbar cover part of the model. Click the small tab on the left edge or press
`H` to retract them; the model recenters, labels use the full width, and only a slim handle stays on screen.
Click the tab again (or press `H`) to bring the controls back. The choice is remembered between visits.

## Tips

- Even light and a plain background help. Keep your hand 40–80 cm from the camera, palm facing it.
- Pinch, drag close to another part, then show the rock sign to lock them.
- Twist your wrist while pinching to spin the grabbed part or linked group.
- The peace sign needs a short hold so it does not trigger by accident.

## Files

```
src/main.js               app loop, hand overlay, gesture -> action, labels, UI, backend import
src/handTracking.js       MediaPipe wrapper (2 hands, local files then CDN, GPU then CPU)
src/remoteHandTracking.js WebSocket client for the Python hand bridge
src/handBridge/protocol.js bridge packet validation and URL resolution
src/gestureEngine.js      landmarks -> gesture, openness, smoothed palm / fingertip / pinch, wrist roll
src/scene.js              Three.js renderer: solid parts, point clouds, picking, dragging, part groups
src/scene/solidParts.js   translucent CAD meshes with glowing edge overlays, pivots and hover highlights
src/assembly/groups.js    pure part-link group helpers
src/import/modelFactory.js CAD object -> point cloud + solid surface model definition
src/import/assemblyModel.js multi-file CAD imports -> assembly model definition
src/import/zip.js         ZIP container reader used by 3MF and FCStd
src/import/threemf.js     3MF meshes, components, transforms and base materials
src/import/fcstd.js       FCStd document reader and embedded Mesh kernel parser
src/editing/addPart.js    load a CAD file, align it to a pack, return a part + cloud + surface
src/api/models.js         backend health, upload progress, saved list and GLB loading
src/models/               shapes.js (point sampling) + jet / radial / car / brain definitions
server/index.mjs          Node HTTP server entry point
server/app.mjs            REST routes and upload handling
server/stl.mjs            binary / ASCII STL parser
server/mesh.mjs           weld, repair, simplify and centre meshes
server/glb.mjs            dependency-free GLB writer
server/store.mjs          saved model storage under server/data/
scripts/hand-bridge.mjs   npm launcher for the Python bridge
python/hand_stream.py     webcam -> MediaPipe -> WebSocket bridge
python/hand_tracking/     labels, protocol, streamer and OpenCV demo overlay
test/                     node:test parser, mesh, GLB, API, import, assembly and bridge tests
```

To add a demo: write a `build()` returning parts (`P(name, description, color, [I(cloud)])`) and register it in
`src/models/index.js`. Imported CAD is the recommended path for real assemblies.
