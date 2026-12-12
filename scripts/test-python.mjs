import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENV_PYTHON = process.platform === 'win32'
  ? path.join(ROOT, 'python', '.venv', 'Scripts', 'python.exe')
  : path.join(ROOT, 'python', '.venv', 'bin', 'python');
const python = process.env.HOLO_PYTHON
  || (existsSync(VENV_PYTHON) ? VENV_PYTHON : (process.platform === 'win32' ? 'python' : 'python3'));

const result = spawnSync(
  python,
  ['-m', 'unittest', 'discover', '-s', 'python/tests', '-v'],
  { cwd: ROOT, stdio: 'inherit' },
);

process.exit(result.status ?? 1);
