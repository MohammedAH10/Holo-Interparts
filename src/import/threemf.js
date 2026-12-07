import * as THREE from 'three';
import { readZip } from './zip.js';

const TAG = '(?:[\\w.-]+:)?';

function decodeEntities(value) {
  return String(value || '')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function attributes(source) {
  const out = {};
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = re.exec(source))) {
    out[match[1]] = decodeEntities(match[2] ?? match[3] ?? '');
  }
  return out;
}

function block(xml, tag) {
  const re = new RegExp(`<${TAG}${tag}\\b[^>]*>([\\s\\S]*?)<\\/${TAG}${tag}>`, 'i');
  const match = re.exec(xml);
  return match ? match[1] : '';
}

function parseTransform(value) {
  const matrix = new THREE.Matrix4();
  if (!value) return matrix;
  const values = value.trim().split(/\s+/).map(Number);
  if (values.length !== 12 || values.some((n) => !Number.isFinite(n))) return matrix;
  matrix.set(
    values[0], values[3], values[6], values[9],
    values[1], values[4], values[7], values[10],
    values[2], values[5], values[8], values[11],
    0, 0, 0, 1,
  );
  return matrix;
}

function parseMesh(source) {
  const vertices = [];
  const vertexRe = new RegExp(`<${TAG}vertex\\b([^>]*?)\\/?>`, 'gi');
  let match;
  while ((match = vertexRe.exec(source))) {
    const attrs = attributes(match[1]);
    const x = Number(attrs.x);
    const y = Number(attrs.y);
    const z = Number(attrs.z);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) vertices.push(x, y, z);
  }

  const triangles = [];
  const triangleRe = new RegExp(`<${TAG}triangle\\b([^>]*?)\\/?>`, 'gi');
  while ((match = triangleRe.exec(source))) {
    const attrs = attributes(match[1]);
    const a = Number(attrs.v1);
    const b = Number(attrs.v2);
    const c = Number(attrs.v3);
    if (Number.isInteger(a) && Number.isInteger(b) && Number.isInteger(c)) triangles.push(a, b, c);
  }

  return { vertices, triangles };
}

function parseMaterials(xml) {
  const materials = new Map();
  const re = new RegExp(`<${TAG}basematerials\\b([^>]*)>([\\s\\S]*?)<\\/${TAG}basematerials>`, 'gi');
  let match;
  while ((match = re.exec(xml))) {
    const attrs = attributes(match[1]);
    const colors = [];
    const baseRe = new RegExp(`<${TAG}base\\b([^>]*?)\\/?>`, 'gi');
    let base;
    while ((base = baseRe.exec(match[2]))) {
      const data = attributes(base[1]);
      colors.push(data.displaycolor || null);
    }
    if (attrs.id) materials.set(String(attrs.id), colors);
  }
  return materials;
}

function colorForObject(object, materials) {
  const palette = object.pid ? materials.get(String(object.pid)) : null;
  const raw = palette && palette[0] ? palette[0] : null;
  if (raw) {
    const color = new THREE.Color();
    try {
      color.set(raw.length >= 7 ? raw.slice(0, 7) : raw);
      return color;
    } catch {
      /* fall through to a generated colour */
    }
  }
  let hash = 0;
  const seed = object.name || object.id || 'part';
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  const hue = ((hash % 360) + 360) % 360;
  return new THREE.Color().setHSL(hue / 360, 0.62, 0.62);
}

function parseObjects(xml, materials) {
  const objects = new Map();
  const re = new RegExp(`<${TAG}object\\b([^>]*)>([\\s\\S]*?)<\\/${TAG}object>`, 'gi');
  let match;
  while ((match = re.exec(xml))) {
    const attrs = attributes(match[1]);
    if (!attrs.id) continue;
    const body = match[2];
    const meshBlock = block(body, 'mesh');
    const components = [];
    if (meshBlock) {
      const mesh = parseMesh(meshBlock);
      if (mesh.vertices.length && mesh.triangles.length) {
        objects.set(attrs.id, {
          id: attrs.id,
          name: attrs.name || `Object ${attrs.id}`,
          pid: attrs.pid || '',
          mesh,
          materials,
        });
        continue;
      }
    }
    const componentBlock = block(body, 'components');
    if (componentBlock) {
      const componentRe = new RegExp(`<${TAG}component\\b([^>]*?)\\/?>`, 'gi');
      let component;
      while ((component = componentRe.exec(componentBlock))) {
        const data = attributes(component[1]);
        if (!data.objectid) continue;
        components.push({
          objectid: data.objectid,
          transform: data.transform || '',
        });
      }
    }
    objects.set(attrs.id, {
      id: attrs.id,
      name: attrs.name || `Object ${attrs.id}`,
      pid: attrs.pid || '',
      components,
      materials,
    });
  }
  return objects;
}

function parseBuild(xml) {
  const items = [];
  const buildBlock = block(xml, 'build');
  if (buildBlock) {
    const itemRe = new RegExp(`<${TAG}item\\b([^>]*?)\\/?>`, 'gi');
    let match;
    while ((match = itemRe.exec(buildBlock))) {
      const attrs = attributes(match[1]);
      if (!attrs.objectid) continue;
      items.push({
        objectid: attrs.objectid,
        transform: attrs.transform || '',
      });
    }
  }
  return items;
}

function meshGeometry(vertices, triangles) {
  const positions = new Float32Array(vertices);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const valid = [];
  const count = vertices.length / 3;
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i];
    const b = triangles[i + 1];
    const c = triangles[i + 2];
    if (a < count && b < count && c < count) valid.push(a, b, c);
  }
  geometry.setIndex(valid);
  geometry.computeVertexNormals();
  return geometry;
}

function addObject(objects, id, matrix, root, stack) {
  const object = objects.get(id);
  if (!object || stack.has(id)) return;
  if (object.mesh) {
    const geometry = meshGeometry(object.mesh.vertices, object.mesh.triangles);
    geometry.applyMatrix4(matrix);
    const material = new THREE.MeshStandardMaterial({
      color: colorForObject(object, object.materials),
      metalness: 0.08,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = object.name;
    root.add(mesh);
  }
  if (object.components?.length) {
    const next = new Set(stack);
    next.add(id);
    for (const component of object.components) {
      const childMatrix = matrix.clone().multiply(parseTransform(component.transform));
      addObject(objects, component.objectid, childMatrix, root, next);
    }
  }
}

export function parse3MF(input) {
  const zip = readZip(input);
  let modelName = zip.find(/^3D\/.*\.model$/i);
  if (!modelName) {
    const rels = zip.text('_rels/.rels');
    if (rels) {
      const relRe = /<Relationship\b[^>]*\/?>/gi;
      let match;
      while ((match = relRe.exec(rels))) {
        const attrs = attributes(match[0]);
        if (/3dmodel/i.test(attrs.Type || '') && attrs.Target) {
          const target = attrs.Target.replace(/^\/+/, '');
          if (zip.has(target)) {
            modelName = target;
            break;
          }
        }
      }
    }
  }
  if (!modelName) modelName = zip.find(/\.model$/i);
  if (!modelName) throw new Error('This 3MF archive does not contain a model file');

  const xml = zip.text(modelName);
  if (!xml) throw new Error('The 3MF model file is empty');

  const materials = parseMaterials(xml);
  const objects = parseObjects(xml, materials);
  if (!objects.size) throw new Error('This 3MF file contains no mesh objects');

  const root = new THREE.Group();
  const build = parseBuild(xml);
  if (build.length) {
    for (const item of build) {
      addObject(objects, item.objectid, parseTransform(item.transform), root, new Set());
    }
  } else {
    const referenced = new Set();
    for (const object of objects.values()) {
      for (const component of object.components || []) referenced.add(component.objectid);
    }
    for (const object of objects.values()) {
      if (!referenced.has(object.id)) addObject(objects, object.id, new THREE.Matrix4(), root, new Set());
    }
  }

  if (!root.children.length) throw new Error('No mesh geometry could be read from this 3MF file');
  return root;
}
