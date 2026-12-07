import * as THREE from 'three';
import { readZip } from './zip.js';

const MESH_MAGIC = 0xa0b0c0d0;
const MESH_VERSION = 0x00010000;

function attributes(source) {
  const out = {};
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = re.exec(source))) {
    out[match[1]] = (match[2] ?? match[3] ?? '')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }
  return out;
}

function block(xml, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = re.exec(xml);
  return match ? match[1] : '';
}

function propertyString(body, name) {
  const re = new RegExp(`<Property\\b[^>]*name="${name}"[^>]*>([\\s\\S]*?)<\\/Property>`, 'i');
  const match = re.exec(body);
  if (!match) return '';
  const value = /<String\b[^>]*value="([^"]*)"/i.exec(match[1]);
  return value ? value[1] : '';
}

function meshFile(body) {
  const tag = /<Mesh\b([^>]*?)\/?>/i.exec(body);
  if (!tag) return '';
  const attrs = attributes(tag[1]);
  return attrs.file || attrs.File || '';
}

function placementMatrix(body) {
  const tag = /<PropertyPlacement\b([^>]*?)\/?>/i.exec(body);
  if (!tag) return null;
  const attrs = attributes(tag[1]);
  const px = Number(attrs.Px || 0);
  const py = Number(attrs.Py || 0);
  const pz = Number(attrs.Pz || 0);
  const position = new THREE.Vector3(
    Number.isFinite(px) ? px : 0,
    Number.isFinite(py) ? py : 0,
    Number.isFinite(pz) ? pz : 0,
  );

  const quaternion = new THREE.Quaternion();
  if (attrs.A !== undefined || attrs.Ox !== undefined || attrs.Oy !== undefined || attrs.Oz !== undefined) {
    const angle = Number(attrs.A || 0);
    const axis = new THREE.Vector3(Number(attrs.Ox || 0), Number(attrs.Oy || 0), Number(attrs.Oz || 1));
    if (axis.lengthSq() > 1e-12) axis.normalize();
    else axis.set(0, 0, 1);
    if (Number.isFinite(angle)) quaternion.setFromAxisAngle(axis, angle);
  } else {
    const x = Number(attrs.Q0 || 0);
    const y = Number(attrs.Q1 || 0);
    const z = Number(attrs.Q2 || 0);
    const w = attrs.Q3 === undefined ? 1 : Number(attrs.Q3);
    if ([x, y, z, w].every(Number.isFinite) && x * x + y * y + z * z + w * w > 1e-12) {
      quaternion.set(x, y, z, w).normalize();
    }
  }

  return new THREE.Matrix4().compose(position, quaternion, new THREE.Vector3(1, 1, 1));
}

export function parseDocument(xml) {
  let declarationsBlock = block(xml, 'Objects');
  let tag = 'Object';
  if (!declarationsBlock) {
    declarationsBlock = block(xml, 'Features');
    tag = 'Feature';
  }
  const declarations = new Map();
  if (declarationsBlock) {
    const re = new RegExp(`<${tag}\\b([^>]*?)\\/?>`, 'g');
    let match;
    while ((match = re.exec(declarationsBlock))) {
      const attrs = attributes(match[1]);
      if (attrs.name) declarations.set(attrs.name, attrs);
    }
  }

  let dataBlock = block(xml, 'ObjectData');
  let recordTag = 'Object';
  if (!dataBlock) {
    dataBlock = block(xml, 'FeatureData');
    recordTag = 'Feature';
  }
  const objects = [];
  if (!dataBlock) return objects;

  const re = new RegExp(`<${recordTag}\\b([^>]*)>([\\s\\S]*?)<\\/${recordTag}>`, 'g');
  let match;
  while ((match = re.exec(dataBlock))) {
    const attrs = attributes(match[1]);
    if (!attrs.name) continue;
    const body = match[2];
    const declaration = declarations.get(attrs.name) || {};
    objects.push({
      name: attrs.name,
      type: declaration.type || '',
      label: propertyString(body, 'Label') || attrs.name,
      meshFile: meshFile(body),
      placement: placementMatrix(body),
      hasPart: /<Part\b[^>]*(?:file|File)="[^"]+"/i.test(body),
    });
  }
  return objects;
}

export function parseFreeCADMesh(input) {
  if (!input) return null;
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < 272) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let little = null;
  for (const candidate of [true, false]) {
    if (view.getUint32(0, candidate) === MESH_MAGIC && view.getUint32(4, candidate) === MESH_VERSION) {
      little = candidate;
      break;
    }
  }
  if (little === null) return null;

  const pointCount = view.getUint32(264, little);
  const facetCount = view.getUint32(268, little);
  const pointsStart = 272;
  const facetsStart = pointsStart + pointCount * 12;
  const dataEnd = facetsStart + facetCount * 24;
  if (dataEnd > bytes.byteLength) throw new Error('FCStd mesh data is truncated');

  const positions = new Float32Array(pointCount * 3);
  for (let i = 0; i < positions.length; i++) {
    positions[i] = view.getFloat32(pointsStart + i * 4, little);
  }

  const indices = new Uint32Array(facetCount * 3);
  let k = 0;
  for (let facet = 0; facet < facetCount; facet++) {
    const offset = facetsStart + facet * 24;
    for (let corner = 0; corner < 3; corner++) {
      const index = view.getUint32(offset + corner * 4, little);
      if (index >= pointCount) throw new Error('FCStd mesh contains an out-of-range point index');
      indices[k++] = index;
    }
  }

  return { positions, indices, pointCount, facetCount };
}

function geometryFromMesh(mesh) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

function colorForName(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  const hue = ((hash % 360) + 360) % 360;
  return new THREE.Color().setHSL(hue / 360, 0.62, 0.62);
}

export function parseFCStd(input) {
  const zip = readZip(input);
  let documentName = zip.find(/^Document\.xml$/i);
  if (!documentName) documentName = zip.find(/(^|\/)Document\.xml$/i);
  if (!documentName) throw new Error('This file is not a FreeCAD FCStd document');
  const xml = zip.text(documentName);
  if (!xml) throw new Error('The FCStd document is empty');

  const objects = parseDocument(xml);
  const root = new THREE.Group();
  let meshes = 0;
  for (const object of objects) {
    if (!object.meshFile) continue;
    const data = zip.get(object.meshFile);
    if (!data) continue;
    let meshData;
    try {
      meshData = parseFreeCADMesh(data);
    } catch (error) {
      console.warn(`Could not read FCStd mesh ${object.meshFile}`, error);
      continue;
    }
    if (!meshData) continue;
    const geometry = geometryFromMesh(meshData);
    if (object.placement) geometry.applyMatrix4(object.placement);
    const material = new THREE.MeshStandardMaterial({
      color: colorForName(object.label),
      metalness: 0.08,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = object.label || object.name;
    root.add(mesh);
    meshes++;
  }

  if (!meshes) {
    const brep = objects.some((object) => object.hasPart) || zip.names.some((name) => /\.brp$/i.test(name));
    if (brep) {
      throw new Error('This FCStd stores only B-rep shapes. Re-export it from FreeCAD as STL or 3MF to view it here.');
    }
    throw new Error('No embedded mesh geometry was found in this FCStd file');
  }
  return root;
}
