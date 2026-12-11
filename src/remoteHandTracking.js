import { BRIDGE_DEFAULT_URL, normaliseHandMessage } from './handBridge/protocol.js';

const CONNECT_TIMEOUT_MS = 6000;

function dataUrlToBlob(dataUrl) {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return null;
  const header = dataUrl.slice(0, comma);
  const mime = /^data:([^;]+)/.exec(header)?.[1] || 'image/jpeg';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/**
 * Hand tracker backed by the Python bridge. It exposes the same `ready`,
 * `info` and `consume()` surface the UI needs while leaving camera capture to
 * Python.
 */
export class RemoteHandTracker {
  constructor({ url = BRIDGE_DEFAULT_URL, onFrame = null, onStatus = null } = {}) {
    this.url = url;
    this.onFrame = onFrame;
    this.onStatus = onStatus;
    this.ready = false;
    this.info = '';
    this.packet = null;
    this.received = 0;
    this.ws = null;
    this.closedByUser = false;
    this._packetId = 0;
    this._consumedId = 0;
    this._frameBusy = false;
    this._settle = null;
  }

  async init(timeoutMs = CONNECT_TIMEOUT_MS) {
    if (this.ready) return this;
    if (typeof WebSocket === 'undefined') {
      throw new Error('WebSocket is not available in this browser');
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this._settle = null;
        if (error) reject(error);
        else resolve(this);
      };
      const timer = setTimeout(() => {
        try { this.ws?.close(); } catch { /* already closed */ }
        finish(new Error(`Python hand bridge did not answer at ${this.url}`));
      }, timeoutMs);

      this._settle = finish;
      this.closedByUser = false;
      this.onStatus?.('connecting');
      const socket = new WebSocket(this.url);
      this.ws = socket;

      socket.onopen = () => {
        this.ready = true;
        this.info = 'PYTHON';
        this.onStatus?.('open');
        finish();
      };

      socket.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        let packet = null;
        try {
          packet = normaliseHandMessage(JSON.parse(event.data));
        } catch {
          return;
        }
        if (!packet) return;
        this.packet = packet;
        this.received += 1;
        this._packetId += 1;
        this.onStatus?.('packet', packet);
        this._decodeFrame(packet.frame);
      };

      socket.onerror = () => {
        this.onStatus?.('error');
        finish(new Error(`Could not connect to the Python hand bridge at ${this.url}`));
      };

      socket.onclose = () => {
        this.ready = false;
        this.ws = null;
        this.onStatus?.('closed', { intentional: this.closedByUser });
        if (!this.closedByUser) {
          finish(new Error(`Python hand bridge disconnected from ${this.url}`));
        }
      };
    });
  }

  /** Returns the newest packet once, or null when no new frame arrived. */
  consume() {
    if (!this.packet || this._packetId === this._consumedId) return null;
    this._consumedId = this._packetId;
    return this.packet;
  }

  close() {
    this.closedByUser = true;
    this.ready = false;
    this.packet = null;
    if (this.ws) {
      try { this.ws.close(); } catch { /* already closed */ }
      this.ws = null;
    }
    this._settle?.(new Error('Python hand bridge closed'));
  }

  async _decodeFrame(frame) {
    if (!frame || !this.onFrame || this._frameBusy) return;
    const blob = dataUrlToBlob(frame);
    if (!blob || typeof createImageBitmap !== 'function') return;

    this._frameBusy = true;
    try {
      const bitmap = await createImageBitmap(blob);
      try {
        this.onFrame(bitmap);
      } finally {
        bitmap.close?.();
      }
    } catch {
      // A dropped preview frame should not interrupt hand tracking.
    } finally {
      this._frameBusy = false;
    }
  }
}
