import * as THREE from 'three';

export async function loadModelFile(file) {
  const name = file.name.toLowerCase();
  const ext = name.slice(name.lastIndexOf('.'));
  const url = URL.createObjectURL(file);
  try {
    if (ext === '.stl') {
      const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js');
      const loader = new STLLoader();
      return await new Promise((resolve, reject) => {
        loader.load(url, (geom) => {
          const mat = new THREE.MeshNormalMaterial();
          resolve(new THREE.Mesh(geom, mat));
        }, undefined, reject);
      });
    } else if (ext === '.obj') {
      const { OBJLoader } = await import('three/examples/jsm/loaders/OBJLoader.js');
      const loader = new OBJLoader();
      return await new Promise((resolve, reject) => {
        loader.load(url, (obj) => resolve(obj), undefined, reject);
      });
    } else if (ext === '.gltf' || ext === '.glb') {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const loader = new GLTFLoader();
      return await new Promise((resolve, reject) => {
        loader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
      });
    } else if (ext === '.fbx') {
      const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
      const loader = new FBXLoader();
      return await new Promise((resolve, reject) => {
        loader.load(url, (obj) => resolve(obj), undefined, reject);
      });
    } else if (ext === '.ply') {
      const { PLYLoader } = await import('three/examples/jsm/loaders/PLYLoader.js');
      const loader = new PLYLoader();
      return await new Promise((resolve, reject) => {
        loader.load(url, (geom) => {
          const mat = new THREE.MeshNormalMaterial();
          resolve(new THREE.Mesh(geom, mat));
        }, undefined, reject);
      });
    } else if (ext === '.3mf') {
      const { parse3MF } = await import('./threemf.js');
      return parse3MF(await file.arrayBuffer());
    } else if (ext === '.fcstd') {
      const { parseFCStd } = await import('./fcstd.js');
      return parseFCStd(await file.arrayBuffer());
    }
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error(`Unsupported format: ${ext}`);
}
