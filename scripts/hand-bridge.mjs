import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENV_PYTHON = process.platform === 'win32'
  ? path.join(ROOT, 'python', '.venv', 'Scripts', 'python.exe')
  : path.join(ROOT, 'python', '.venv', 'bin', 'python');
const python = process.env.HOLO_PYTHON
  || (existsSync(VENV_PYTHON) ? VENV_PYTHON : (process.platform === 'win32' ? 'python' : 'python3'));
const script = path.join(ROOT, 'python', 'hand_stream.py');

const child = spawn(python, [script, ...process.argv.slice(2)], {
  cwd: ROOT,
  stdio: 'inherit',
});

child.on('error', (error) => {
  console.error(`[hand-bridge] could not start ${python}: ${error.message}`);
  console.error('[hand-bridge] create python/.venv and install python/requirements.txt first.');
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
