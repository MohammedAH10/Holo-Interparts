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
