// 与本地 host 通信：优先 Native Messaging，回退到本机 HTTP。
const HOST_NAME = 'com.localmarkdown.host';
const HTTP_PORT = 8787;

let mode = 'http';
let port = null;
let seq = 0;
const pending = new Map();
const chunkParts = new Map();

export function transportMode() {
  return mode;
}

export function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64(bytes) {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  }
  return btoa(bin);
}

function settle(msg) {
  const item = pending.get(msg.id);
  if (!item) return;
  pending.delete(msg.id);
  if (msg.ok) item.resolve(msg.result);
  else item.reject(Object.assign(new Error(msg.error || 'rpc error'), { result: msg.result }));
}

function onChunk(msg) {
  const c = msg.__chunk;
  let entry = chunkParts.get(c.id);
  if (!entry) {
    entry = { parts: new Array(c.total), n: 0 };
    chunkParts.set(c.id, entry);
  }
  entry.parts[c.seq] = msg.d;
  entry.n += 1;
  if (entry.n < c.total) return;
  chunkParts.delete(c.id);
  const text = new TextDecoder().decode(b64ToBytes(entry.parts.join('')));
  settle(JSON.parse(text));
}

function handleMessage(msg) {
  if (!msg) return;
  if (msg.__chunk) onChunk(msg);
  else settle(msg);
}

function nativeRpc(method, params) {
  return new Promise((resolve, reject) => {
    if (!port) {
      reject(new Error('native host 未连接'));
      return;
    }
    const id = ++seq;
    pending.set(id, { resolve, reject });
    try {
      port.postMessage({ id, method, params });
    } catch (e) {
      pending.delete(id);
      reject(e);
    }
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error('请求超时: ' + method));
      }
    }, 180000);
  });
}

async function httpRpc(method, params) {
  const id = ++seq;
  const base = location.protocol.startsWith('http') ? '' : `http://127.0.0.1:${HTTP_PORT}`;
  const res = await fetch(base + '/api/rpc', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, method, params }),
  });
  if (!res.ok) throw new Error('host HTTP ' + res.status);
  const msg = await res.json();
  if (!msg.ok) throw Object.assign(new Error(msg.error || 'rpc error'), { result: msg.result });
  return msg.result;
}

export function rpc(method, params = {}) {
  return mode === 'native' ? nativeRpc(method, params) : httpRpc(method, params);
}

export async function initTransport() {
  if (globalThis.chrome && chrome.runtime && chrome.runtime.connectNative) {
    try {
      await new Promise((resolve, reject) => {
        const p = chrome.runtime.connectNative(HOST_NAME);
        let settled = false;
        p.onMessage.addListener(handleMessage);
        p.onDisconnect.addListener(() => {
          const err = chrome.runtime.lastError;
          port = null;
          if (!settled) {
            settled = true;
            reject(new Error((err && err.message) || 'native host 不可用'));
          }
          for (const [, item] of pending) item.reject(new Error('native host 已断开'));
          pending.clear();
        });
        port = p;
        nativeRpc('ping', {})
          .then(() => {
            settled = true;
            mode = 'native';
            resolve();
          })
          .catch(reject);
      });
      return mode;
    } catch (e) {
      console.warn('[transport] native 不可用，回退到 HTTP：', e.message);
      port = null;
    }
  }
  mode = 'http';
  return mode;
}

export async function readBytes(target, root, path) {
  const parts = [];
  let offset = 0;
  let size = 0;
  let mtimeMs = 0;
  for (;;) {
    const r = await rpc('read', { target, root, path, offset, limit: 262144 });
    const bin = b64ToBytes(r.data);
    if (bin.length === 0) {
      size = r.size;
      mtimeMs = r.mtimeMs;
      break;
    }
    parts.push(bin);
    offset += bin.length;
    size = r.size;
    mtimeMs = r.mtimeMs;
    if (r.eof) break;
  }
  let total = 0;
  for (const p of parts) total += p.length;
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    bytes.set(p, at);
    at += p.length;
  }
  return { bytes, size, mtimeMs };
}

export async function writeBytes(target, root, path, bytes, baseHash) {
  return rpc('write', { target, root, path, data: bytesToB64(bytes), baseHash });
}

export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
