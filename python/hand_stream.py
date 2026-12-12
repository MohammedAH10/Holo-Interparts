#!/usr/bin/env python3
"""Stream webcam hand landmarks and labels to the browser over WebSocket."""

from __future__ import annotations

import argparse
import asyncio
import sys

from websockets.exceptions import ConnectionClosed
from websockets.server import serve as ws_serve

from hand_tracking.protocol import (
    DEFAULT_HOST,
    DEFAULT_PATH,
    DEFAULT_PORT,
    encode_message,
)
from hand_tracking.streamer import HandStreamer


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Stream MediaPipe hand landmarks and Left/Right labels to the HoloHand UI."
    )
    parser.add_argument("--host", default=DEFAULT_HOST, help=f"bind host (default: {DEFAULT_HOST})")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help=f"bind port (default: {DEFAULT_PORT})")
    parser.add_argument("--camera", type=int, default=0, help="webcam index (default: 0)")
    parser.add_argument("--width", type=int, default=1280, help="capture width")
    parser.add_argument("--height", type=int, default=720, help="capture height")
    parser.add_argument("--fps", type=float, default=20.0, help="target stream rate")
    parser.add_argument("--jpeg-quality", type=int, default=70, help="camera preview JPEG quality")
    parser.add_argument("--no-video", action="store_true", help="send landmarks only, no camera frames")
    parser.add_argument("--max-hands", type=int, default=2, choices=(1, 2), help="maximum hands")
    parser.add_argument(
        "--min-detection-confidence",
        type=float,
        default=0.6,
        help="minimum MediaPipe detection confidence",
    )
    parser.add_argument(
        "--min-tracking-confidence",
        type=float,
        default=0.5,
        help="minimum MediaPipe tracking confidence",
    )
    parser.add_argument(
        "--swap-hands",
        action="store_true",
        help="swap Left/Right if your camera reports the opposite side",
    )
    return parser.parse_args(argv)


async def stream_client(websocket, streamer: HandStreamer, fps: float) -> None:
    last_sequence = -1
    interval = 1.0 / max(10.0, fps)
    try:
        while True:
            sequence, message = streamer.latest()
            if streamer.error:
                await websocket.close(code=1011, reason=streamer.error[:120])
                return
            if message is not None and sequence != last_sequence:
                await websocket.send(encode_message(message))
                last_sequence = sequence
            await asyncio.sleep(interval)
    except ConnectionClosed:
        return


async def run_server(args: argparse.Namespace) -> int:
    streamer = HandStreamer(
        camera=args.camera,
        width=args.width,
        height=args.height,
        max_hands=args.max_hands,
        min_detection_confidence=args.min_detection_confidence,
        min_tracking_confidence=args.min_tracking_confidence,
        swap_hands=args.swap_hands,
        target_fps=args.fps,
        jpeg_quality=args.jpeg_quality,
        video=not args.no_video,
    )
    streamer.start()

    for _ in range(120):
        if streamer.error:
            print(f"error: {streamer.error}", file=sys.stderr)
            streamer.stop()
            return 1
        if streamer.sequence:
            break
        await asyncio.sleep(0.05)

    if streamer.error:
        print(f"error: {streamer.error}", file=sys.stderr)
        streamer.stop()
        return 1

    async def handle_client(websocket, *_):
        await stream_client(websocket, streamer, args.fps)

    async with ws_serve(
        handle_client,
        args.host,
        args.port,
        max_size=None,
        ping_interval=20,
        ping_timeout=20,
    ):
        print(f"[hand-bridge] camera {args.camera}: {args.width}x{args.height} @ {args.fps:g} fps")
        print(f"[hand-bridge] listening on ws://{args.host}:{args.port}{DEFAULT_PATH}")
        print("[hand-bridge] open the HoloHand UI and choose Python hand tracking")
        try:
            await asyncio.Future()
        finally:
            streamer.stop()
    return 0


def main(argv=None) -> int:
    try:
        return asyncio.run(run_server(parse_args(argv)))
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
