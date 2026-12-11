import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGE_DEFAULT_URL,
  bridgeUrl,
  normaliseHandMessage,
} from '../src/handBridge/protocol.js';

function points(count = 21) {
  return Array.from({ length: count }, (_, i) => ({
    x: i / 100,
    y: i / 50,
    z: -i / 1000,
  }));
}

function packet(overrides = {}) {
  return {
    type: 'hands',
    t: 1234,
    width: 1280,
    height: 720,
    hands: [
      { label: 'Left', score: 0.98, landmarks: points() },
      { label: 'Right', score: 0.4, landmarks: points() },
    ],
    ...overrides,
  };
}

test('accepts a valid two-hand bridge packet', () => {
  const result = normaliseHandMessage(packet());
  assert.equal(result.type, 'hands');
  assert.equal(result.t, 1234);
  assert.equal(result.width, 1280);
  assert.equal(result.height, 720);
  assert.equal(result.hands.length, 2);
  assert.equal(result.hands[0].label, 'Left');
  assert.equal(result.hands[0].landmarks.length, 21);
  assert.equal(result.frame, null);
});

test('limits incoming hands to two and clamps scores', () => {
  const result = normaliseHandMessage(packet({
    hands: [
      { label: 'Left', score: 4, landmarks: points() },
      { label: 'Right', score: -1, landmarks: points() },
      { label: 'Left', score: 0.5, landmarks: points() },
    ],
  }));
  assert.equal(result.hands.length, 2);
  assert.equal(result.hands[0].score, 1);
  assert.equal(result.hands[1].score, 0);
});

test('falls back to a side when the label is missing or invalid', () => {
  const result = normaliseHandMessage(packet({
    hands: [
      { label: 'nope', score: 0.9, landmarks: points() },
      { score: 0.8, landmarks: points() },
    ],
  }));
  assert.deepEqual(result.hands.map((hand) => hand.label), ['Left', 'Right']);
});

test('rejects packets without usable dimensions', () => {
  assert.equal(normaliseHandMessage(packet({ width: 0 })), null);
  assert.equal(normaliseHandMessage(packet({ height: -1 })), null);
  assert.equal(normaliseHandMessage(packet({ width: 'wide' })), null);
});

test('drops hands with invalid landmark lists', () => {
  const short = normaliseHandMessage(packet({
    hands: [{ label: 'Left', score: 1, landmarks: points(20) }],
  }));
  assert.equal(short.hands.length, 0);

  const broken = points();
  broken[3] = { x: 'nope', y: 0, z: 0 };
  const invalid = normaliseHandMessage(packet({
    hands: [{ label: 'Left', score: 1, landmarks: broken }],
  }));
  assert.equal(invalid.hands.length, 0);
});

test('keeps only image data urls for the preview frame', () => {
  const frame = 'data:image/jpeg;base64,YWJj';
  assert.equal(normaliseHandMessage(packet({ frame })).frame, frame);
  assert.equal(normaliseHandMessage(packet({ frame: 'https://example.com/a.jpg' })).frame, null);
});

test('rejects non-hand messages', () => {
  assert.equal(normaliseHandMessage(null), null);
  assert.equal(normaliseHandMessage({ type: 'status' }), null);
  assert.equal(normaliseHandMessage('hands'), null);
});

test('resolves the bridge url from a query, storage, or default', () => {
  assert.equal(bridgeUrl('?bridge=ws://localhost:9000/ws'), 'ws://localhost:9000/ws');
  assert.equal(bridgeUrl('', 'ws://localhost:9001/ws'), 'ws://localhost:9001/ws');
  assert.equal(bridgeUrl('', 'http://not-a-socket'), BRIDGE_DEFAULT_URL);
  assert.equal(bridgeUrl('', null), BRIDGE_DEFAULT_URL);
});
