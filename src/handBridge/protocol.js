import { clamp } from '../utils.js';

export const BRIDGE_DEFAULT_URL = 'ws://127.0.0.1:8790/ws';
export const BRIDGE_MAX_HANDS = 2;
export const LANDMARK_COUNT = 21;

const SIDES = new Set(['Left', 'Right']);

export function bridgeUrl(search = '', stored = null) {
  const fromQuery = new URLSearchParams(search).get('bridge');
  if (fromQuery) return fromQuery;
  return typeof stored === 'string' && stored.startsWith('ws') ? stored : BRIDGE_DEFAULT_URL;
}

function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function side(value, index) {
  const normalised = typeof value === 'string' ? value.trim() : '';
  if (SIDES.has(normalised)) return normalised;
  return index === 0 ? 'Left' : 'Right';
}

function landmarks(points) {
  if (!Array.isArray(points) || points.length < LANDMARK_COUNT) return null;
  const out = [];
  for (let i = 0; i < LANDMARK_COUNT; i++) {
    const point = points[i];
    if (!point || typeof point !== 'object') return null;
    const x = Number(point.x);
    const y = Number(point.y);
    const z = Number(point.z);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    out.push({ x, y, z });
  }
  return out;
}

/** Validate one bridge packet received from the Python hand streamer. */
export function normaliseHandMessage(raw) {
  if (!raw || typeof raw !== 'object' || raw.type !== 'hands') return null;

  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }

  const incoming = Array.isArray(raw.hands) ? raw.hands.slice(0, BRIDGE_MAX_HANDS) : [];
  const hands = [];
  for (let i = 0; i < incoming.length; i++) {
    const hand = incoming[i];
    if (!hand || typeof hand !== 'object') continue;
    const points = landmarks(hand.landmarks);
    if (!points) continue;
    hands.push({
      landmarks: points,
      score: clamp(number(hand.score, 0), 0, 1),
      label: side(hand.label, hands.length),
    });
  }

  return {
    type: 'hands',
    t: number(raw.t, 0),
    width,
    height,
    hands,
    frame: typeof raw.frame === 'string' && raw.frame.startsWith('data:image/') ? raw.frame : null,
  };
}
