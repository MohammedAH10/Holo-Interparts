import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';
import { parseFCStd, parseFreeCADMesh } from '../src/import/fcstd.js';

const MAGIC = 0xa0b0c0d0;
const VERSION = 0x00010000;

function meshBytes(points, facets) {
  const buffer = new ArrayBuffer(272 + (points.length / 3) * 12 + (facets.length / 3) * 24 + 24);
  const view = new DataView(buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, VERSION, true);
  view.setUint32(264, points.length / 3, true);
  view.setUint32(268, facets.length / 3, true);
  points.forEach((value, index) => view.setFloat32(272 + index * 4, value, true));
  let offset = 272 + (points.length / 3) * 12;
  for (let i = 0; i < facets.length; i += 3) {
    view.setUint32(offset, facets[i], true);
    view.setUint32(offset + 4, facets[i + 1], true);
    view.setUint32(offset + 8, facets[i + 2], true);
    offset += 24;
  }
  return new Uint8Array(buffer);
}

function documentXml(meshTag, placement = '') {
  return `<?xml version="1.0" encoding="utf-8"?>
<Document SchemaVersion="4" FileVersion="1" ProgramVersion="0.21">
  <Objects Count="1">
    <Object type="Mesh::Feature" name="Widget" />
  </Objects>
  <ObjectData Count="1">
    <Object name="Widget">
      <Properties Count="3">
        <Property name="Label" type="App::PropertyString"><String value="Widget" /></Property>
        <Property name="Mesh" type="Mesh::PropertyMeshKernel">${meshTag}</Property>
        ${placement}
      </Properties>
    </Object>
  </ObjectData>
</Document>`;
}

function archive(files) {
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, data]) => [
    name,
    typeof data === 'string' ? strToU8(data) : data,
  ])));
}

test('reads FreeCAD mesh point and facet kernels', () => {
  const mesh = parseFreeCADMesh(meshBytes(
    [0, 0, 0, 1, 0, 0, 0, 1, 0],
    [0, 1, 2],
  ));

  assert.equal(mesh.pointCount, 3);
  assert.equal(mesh.facetCount, 1);
  assert.deepEqual([...mesh.positions], [0, 0, 0, 1, 0, 0, 0, 1, 0]);
  assert.deepEqual([...mesh.indices], [0, 1, 2]);
  assert.equal(parseFreeCADMesh(new Uint8Array([1, 2, 3])), null);
});

test('parses an FCStd document with an embedded mesh and placement', () => {
  const root = parseFCStd(archive({
    'Document.xml': documentXml(
      '<Mesh file="MeshKernel.bms" />',
      '<Property name="Placement" type="App::PropertyPlacement"><PropertyPlacement Px="4" Py="1" Pz="0" Q0="0" Q1="0" Q2="0" Q3="1" /></Property>',
    ),
    'MeshKernel.bms': meshBytes([0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 2]),
  }));

  assert.equal(root.children.length, 1);
  const mesh = root.children[0];
  assert.equal(mesh.name, 'Widget');
  assert.equal(mesh.geometry.getAttribute('position').count, 3);
  assert.deepEqual([...mesh.geometry.index.array], [0, 1, 2]);
  mesh.geometry.computeBoundingBox();
  assert.equal(mesh.geometry.boundingBox.min.x, 4);
  assert.equal(mesh.geometry.boundingBox.min.y, 1);
  assert.equal(mesh.geometry.boundingBox.max.x, 5);
  assert.equal(mesh.geometry.boundingBox.max.y, 2);
});

test('explains BREP-only FCStd documents', () => {
  const xml = documentXml('<Part file="Shape.brp" />');
  assert.throws(
    () => parseFCStd(archive({ 'Document.xml': xml, 'Shape.brp': 'CASCADE Topology' })),
    /B-rep shapes.*STL or 3MF/,
  );
});

test('rejects files that are not FCStd archives', () => {
  assert.throws(() => parseFCStd(archive({ 'readme.txt': 'nope' })), /not a FreeCAD FCStd/);
});
