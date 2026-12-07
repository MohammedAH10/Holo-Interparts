import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SolidPartLayer } from '../src/scene/solidParts.js';

function triangle() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0,
    1, 0, 0,
    0, 1, 0,
  ], 3));
  return geometry;
}

test('sets and changes solid part colours', () => {
  const layer = new SolidPartLayer(new THREE.Group());
  layer.setParts([{
    name: 'Bracket',
    color: '#336699',
    center: [0, 0, 0],
    surface: triangle(),
  }]);

  assert.equal(layer.count, 1);
  const entry = layer.entries[0];
  assert.equal(entry.material.color.getHexString(), '336699');

  assert.equal(layer.setPartColor(0, '#ff3300'), true);
  assert.equal(entry.material.color.getHexString(), 'ff3300');
  assert.equal(entry.edges.material.color.getHexString(), 'ff3300');

  assert.equal(layer.setPartColor(4, '#ffffff'), false);
});

test('clears solid parts', () => {
  const layer = new SolidPartLayer(new THREE.Group());
  layer.setParts([{ name: 'Part', color: '#ffffff', surface: triangle() }]);
  layer.clear();

  assert.equal(layer.count, 0);
  assert.equal(layer.group.visible, false);
});
