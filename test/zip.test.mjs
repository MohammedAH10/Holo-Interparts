import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';
import { readZip } from '../src/import/zip.js';

test('reads text and binary entries from a zip archive', () => {
  const archive = zipSync({
    'Document.xml': strToU8('<Document/>'),
    './3D/3dmodel.model': strToU8('<model/>'),
    'MeshKernel.bms': new Uint8Array([1, 2, 3, 4]),
  });
  const zip = readZip(archive);

  assert.equal(zip.text('Document.xml'), '<Document/>');
  assert.equal(zip.text('./3D/3dmodel.model'), '<model/>');
  assert.deepEqual([...zip.get('MeshKernel.bms')], [1, 2, 3, 4]);
  assert.equal(zip.has('document.xml'), true);
  assert.equal(zip.find(/\.model$/), '3D/3dmodel.model');
  assert.equal(zip.get('missing.txt'), null);
});

test('normalizes backslashes and rejects missing archives', () => {
  const archive = zipSync({ 'folder\\part.txt': strToU8('part') });
  const zip = readZip(new Uint8Array(archive));

  assert.equal(zip.text('folder/part.txt'), 'part');
  assert.throws(() => readZip(null), /No archive data/);
});
