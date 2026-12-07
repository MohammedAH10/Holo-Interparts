import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';
import { parse3MF } from '../src/import/threemf.js';

const MODEL = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <resources>
    <basematerials id="10">
      <base name="Ruby" displaycolor="#FF3355FF" />
    </basematerials>
    <object id="1" type="model" pid="10">
      <mesh>
        <vertices>
          <vertex x="0" y="0" z="0" />
          <vertex x="2" y="0" z="0" />
          <vertex x="0" y="2" z="0" />
        </vertices>
        <triangles>
          <triangle v1="0" v2="1" v3="2" />
        </triangles>
      </mesh>
    </object>
    <object id="2" type="model">
      <components>
        <component objectid="1" transform="1 0 0 0 1 0 0 0 1 5 0 0" />
      </components>
    </object>
  </resources>
  <build>
    <item objectid="2" transform="1 0 0 0 1 0 0 0 1 0 3 0" />
  </build>
</model>`;

function archive(files) {
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])));
}

test('parses 3MF meshes, components and build transforms', () => {
  const root = parse3MF(archive({
    '_rels/.rels': '<Relationships><Relationship Target="/3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Id="rel0" /></Relationships>',
    '3D/3dmodel.model': MODEL,
  }));

  assert.equal(root.children.length, 1);
  const mesh = root.children[0];
  assert.equal(mesh.geometry.getAttribute('position').count, 3);
  assert.deepEqual([...mesh.geometry.index.array], [0, 1, 2]);
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox;
  assert.equal(box.min.x, 5);
  assert.equal(box.min.y, 3);
  assert.equal(box.max.x, 7);
  assert.equal(box.max.y, 5);
  assert.equal(mesh.material.color.getHexString(), 'ff3355');
});

test('falls back to model files without a relationship entry', () => {
  const model = MODEL
    .replace('<object id="2" type="model">', '<object id="2" type="model">')
    .replace(/<build>[\s\S]*<\/build>/, '');
  const root = parse3MF(archive({ '3D/custom.model': model }));

  assert.equal(root.children.length, 1);
  assert.equal(root.children[0].name, 'Object 1');
});

test('rejects archives without a 3MF model', () => {
  assert.throws(() => parse3MF(archive({ 'readme.txt': 'nothing here' })), /model file/);
});
