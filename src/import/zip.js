import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js';

const decoder = new TextDecoder('utf-8');

function normalizeName(name) {
  return String(name || '')
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '');
}

/**
 * Read a ZIP container used by CAD formats such as 3MF and FCStd.
 * Accepts an ArrayBuffer, Uint8Array or Node Buffer.
 */
export function readZip(input) {
  if (!input) throw new Error('No archive data was provided');
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const raw = unzipSync(bytes);
  const entries = new Map();
  for (const [name, data] of Object.entries(raw)) {
    entries.set(normalizeName(name), data);
  }
  const aliases = new Map();
  for (const name of entries.keys()) {
    const key = name.toLowerCase();
    if (!aliases.has(key)) aliases.set(key, name);
  }

  const get = (name) => {
    const key = normalizeName(name);
    if (entries.has(key)) return entries.get(key);
    const alias = aliases.get(key.toLowerCase());
    return alias ? entries.get(alias) : null;
  };

  return {
    names: [...entries.keys()],
    has: (name) => get(name) !== null,
    get,
    text(name) {
      const data = get(name);
      return data ? decoder.decode(data) : null;
    },
    find(pattern) {
      return [...entries.keys()].find((name) => pattern.test(name)) || null;
    },
  };
}
