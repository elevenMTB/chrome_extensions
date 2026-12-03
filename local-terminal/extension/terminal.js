const HOST_NAME = "com.bytedance.term_agent";
const ACK_THRESHOLD = 64 * 1024;

const els = {
  sessionList: document.getElementById("sessionList"),
  panes: document.getElementById("panes"),
  empty: document.getElementById("empty"),
  statusText: document.getElementById("statusText"),
  statusDot: document.getElementById("statusDot"),
  newLocal: document.getElementById("newLocal"),
  newSsh: document.getElementById("newSsh"),
  emptyNew: document.getElementById("emptyNew"),
  sshDialog: document.getElementById("sshDialog"),
  sshAlias: document.getElementById("sshAlias"),
  sshHosts: document.getElementById("sshHosts"),
  sshCancel: document.getElementById("sshCancel"),
  toast: document.getElementById("toast"),
};

const TERM_THEME = {
  background: "#101014",
  foreground: "#e7e7ea",
  cursor: "#32f08c",
  cursorAccent: "#101014",
  selectionBackground: "rgba(50, 240, 140, 0.26)",
  black: "#1b1b22",
  red: "#ff6b6b",
  green: "#32f08c",
  yellow: "#f0c674",
  blue: "#80b7ff",
  magenta: "#c792ea",
  cyan: "#4fd6be",
  white: "#e7e7ea",
  brightBlack: "#62626e",
  brightRed: "#ff8787",
  brightGreen: "#5cf5a8",
  brightYellow: "#ffd479",
  brightBlue: "#a3caff",
  brightMagenta: "#d8a8ff",
  brightCyan: "#7ce8d5",
  brightWhite: "#ffffff",
};

const encoder = new TextEncoder();
const sessions = new Map();

let port = null;
let activeSid = null;
let autoCreated = false;
let reconnectTimer = null;
let toastTimer = null;

function connect() {
  if (port) return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  setStatus("", "正在连接本地服务…");
  try {
    port = chrome.runtime.connectNative(HOST_NAME);
  } catch (err) {
    port = null;
    setStatus("error", "无法启动本地服务");
    scheduleReconnect();
    return;
  }

  port.onMessage.addListener(onMessage);
  port.onDisconnect.addListener(() => {
    const message = chrome.runtime.lastError?.message || "本地服务已断开";
    port = null;
    setStatus("error", message);
    scheduleReconnect();
  });

  setStatus("ok", "已连接");
  post({ type: "list" });
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, 1500);
}

function post(message) {
  if (!port) return false;
  try {
    port.postMessage(message);
    return true;
  } catch (err) {
    return false;
  }
}

function onMessage(message) {
  switch (message.type) {
    case "sessions":
      onSessions(message.sessions || []);
      break;
    case "created":
      onCreated(message);
      break;
    case "hosts":
      renderHosts(message.hosts || []);
      break;
    case "data":
      onData(message);
      break;
    case "exit":
      onExit(message);
      break;
    case "error":
      showToast(message.error || "本地服务返回错误");
      break;
  }
}

function onSessions(list) {
  const seen = new Set(list.map((item) => item.sid));

  for (const [sid, view] of sessions) {
    if (!seen.has(sid) && !view.dead) {
      removeView(view, false);
    }
  }

  for (const info of list) {
    let view = sessions.get(info.sid);
    if (!view) {
      view = {
        sid: info.sid,
        kind: info.kind,
        title: info.title,
        alive: info.alive,
        dead: !info.alive,
        loaded: false,
        pane: null,
        term: null,
        fit: null,
        lastCols: 0,
        lastRows: 0,
        pendingAck: 0,
      };
      sessions.set(info.sid, view);
    } else {
      view.title = info.title;
      view.kind = info.kind;
      if (!info.alive) {
        view.dead = true;
        view.alive = false;
      }
    }
  }

  renderList();
  updateEmpty();

  if (list.length > 0) {
    autoCreated = false;
  }

  if (!activeSid && list.length > 0) {
    activate(list[0].sid);
  } else if (activeSid) {
    const view = sessions.get(activeSid);
    if (view) {
      ensureView(view, true);
      attachSession(view);
    }
  }

  if (sessions.size === 0 && !autoCreated) {
    autoCreated = true;
    createSession({ kind: "local" });
  }
}

function onCreated(message) {
  let view = sessions.get(message.sid);
  if (!view) {
    view = {
      sid: message.sid,
      kind: message.kind || "local",
      title: message.title || "终端",
      alive: true,
      dead: false,
      loaded: false,
      pane: null,
      term: null,
      fit: null,
      lastCols: 0,
      lastRows: 0,
      pendingAck: 0,
    };
    sessions.set(message.sid, view);
  }
  renderList();
  updateEmpty();
  activate(message.sid);
}

function onData(message) {
  const view = sessions.get(message.sid);
  if (!view) return;
  ensureView(view, false);

  let bytes;
  try {
    bytes = b64ToBytes(message.b64 || "");
  } catch (err) {
    return;
  }
  if (bytes.length === 0) return;

  view.term.write(bytes, () => {
    view.pendingAck += bytes.length;
    if (view.pendingAck >= ACK_THRESHOLD) {
      post({ type: "ack", sid: view.sid, bytes: view.pendingAck });
      view.pendingAck = 0;
    }
  });
}

function onExit(message) {
  const view = sessions.get(message.sid);
  if (!view) return;

  view.alive = false;
  view.dead = true;

  if (view.term) {
    const code = typeof message.code === "number" ? message.code : 0;
    view.term.write(`\r\n\x1b[38;5;244m[进程已退出，code=${code}]\x1b[0m\r\n`);
    view.term.options.disableStdin = true;
  }
  renderList();

  if (!activeSid) {
    const [first] = sessions.values();
    if (first && !first.dead) activate(first.sid);
  }
}

function ensureView(view, makeActive) {
  if (view.term) {
    if (makeActive) view.pane.classList.add("active");
    return;
  }

  const pane = document.createElement("div");
  pane.className = "pane" + (makeActive ? " active" : "");
  pane.dataset.sid = view.sid;

  const mount = document.createElement("div");
  mount.className = "term-mount";
  pane.appendChild(mount);
  els.panes.appendChild(pane);

  const term = new Terminal({
    fontFamily: '"SF Mono", Menlo, Monaco, "JetBrains Mono", monospace',
    fontSize: 13,
    lineHeight: 1.25,
    cursorBlink: true,
    cursorStyle: "bar",
    scrollback: 5000,
    macOptionIsMeta: true,
    allowProposedApi: false,
    theme: TERM_THEME,
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.open(mount);

  // GPU rendering when available; on failure xterm keeps its DOM renderer.
  if (window.WebglAddon) {
    try {
      const webgl = new WebglAddon.WebglAddon();
      webgl.onContextLoss(() => {
        try {
          webgl.dispose();
        } catch (err) {
          // ignore
        }
      });
      term.loadAddon(webgl);
    } catch (err) {
      // ignore
    }
  }

  term.onData((data) => {
    if (view.sid !== activeSid || !port) return;
    sendInput(view.sid, data);
  });

  view.pane = pane;
  view.term = term;
  view.fit = fit;
}

function activate(sid) {
  const view = sessions.get(sid);
  if (!view) return;
  if (sid === activeSid) {
    view.term?.focus();
    return;
  }

  if (activeSid) {
    const previous = sessions.get(activeSid);
    if (previous) {
      post({ type: "detach", sid: previous.sid });
      previous.pane?.classList.remove("active");
    }
  }

  activeSid = sid;
  ensureView(view, true);
  view.pane.classList.add("active");
  renderList();
  updateEmpty();
  attachSession(view);

  requestAnimationFrame(() => {
    fitSession(view);
    view.term.focus();
  });
}

function attachSession(view) {
  const replay = !view.loaded;
  if (post({ type: "attach", sid: view.sid, replay })) {
    view.loaded = true;
  }
}

function fitSession(view) {
  if (!view.term || !view.pane || !view.pane.classList.contains("active")) return;
  try {
    view.fit.fit();
  } catch (err) {
    return;
  }
  const { cols, rows } = view.term;
  if (cols === view.lastCols && rows === view.lastRows) return;
  view.lastCols = cols;
  view.lastRows = rows;
  post({ type: "resize", sid: view.sid, cols, rows });
}

function createSession(payload) {
  if (!port) {
    showToast("本地服务未连接，请稍后再试");
    return;
  }
  post({ type: "create", cols: 120, rows: 30, ...payload });
}

function sendInput(sid, data) {
  const bytes = encoder.encode(data);
  const step = 16 * 1024;
  for (let i = 0; i < bytes.length; i += step) {
    post({
      type: "input",
      sid,
      b64: bytesToB64(bytes.subarray(i, i + step)),
    });
  }
}

function closeView(view) {
  if (!view.dead) {
    post({ type: "close", sid: view.sid });
  }
  removeView(view, true);
}

function removeView(view, activateNext) {
  if (view.sid === activeSid) {
    activeSid = null;
  }
  if (view.term) {
    try {
      view.term.dispose();
    } catch (err) {
      // ignore
    }
  }
  view.pane?.remove();
  sessions.delete(view.sid);
  renderList();
  updateEmpty();

  if (activateNext && !activeSid) {
    const [first] = sessions.values();
    if (first && !first.dead) activate(first.sid);
  }
}

function renderList() {
  els.sessionList.replaceChildren();
  for (const view of sessions.values()) {
    const item = document.createElement("div");
    item.className =
      "session" +
      (view.sid === activeSid ? " active" : "") +
      (view.dead ? " dead" : "");
    item.dataset.sid = view.sid;

    const main = document.createElement("div");
    main.className = "session-main";

    const title = document.createElement("span");
    title.className = "session-title";
    title.textContent = view.title;

    const kind = document.createElement("span");
    kind.className = "session-kind";
    kind.textContent = view.dead ? "exit" : view.kind;

    main.append(title, kind);

    const close = document.createElement("button");
    close.type = "button";
    close.className = "session-close";
    close.title = "关闭会话";
    close.textContent = "×";

    item.append(main, close);
    els.sessionList.appendChild(item);
  }
}

function updateEmpty() {
  els.empty.hidden = sessions.size > 0;
}

function setStatus(state, text) {
  els.statusDot.className = "dot" + (state ? " " + state : "");
  els.statusText.textContent = text;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 4000);
}

function renderHosts(hosts) {
  els.sshHosts.replaceChildren();

  if (hosts.length === 0) {
    const empty = document.createElement("p");
    empty.className = "host-empty";
    empty.textContent = "没有找到 Host 条目，可在下方手动输入";
    els.sshHosts.appendChild(empty);
    return;
  }

  for (const host of hosts) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "host-item";
    item.title = host.target ? host.alias + " → " + host.target : host.alias;

    const alias = document.createElement("span");
    alias.className = "host-alias";
    alias.textContent = host.alias;

    const target = document.createElement("span");
    target.className = "host-target";
    target.textContent = host.target || "";

    item.append(alias, target);
    item.addEventListener("click", () => {
      els.sshDialog.close("picked");
      createSession({ kind: "ssh", alias: host.alias });
    });
    els.sshHosts.appendChild(item);
  }
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function bytesToB64(bytes) {
  let bin = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    bin += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(bin);
}

let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const view = sessions.get(activeSid);
    if (view) fitSession(view);
  }, 120);
});

els.newLocal.addEventListener("click", () => createSession({ kind: "local" }));
els.emptyNew.addEventListener("click", () => createSession({ kind: "local" }));
els.newSsh.addEventListener("click", () => {
  els.sshAlias.value = "";
  els.sshHosts.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "host-empty";
  loading.textContent = port ? "正在读取 ~/.ssh/config…" : "本地服务未连接";
  els.sshHosts.appendChild(loading);
  els.sshDialog.showModal();
  els.sshAlias.focus();
  if (port) post({ type: "hosts" });
});

els.sshCancel.addEventListener("click", () => {
  els.sshDialog.close("cancel");
});

els.sshDialog.addEventListener("close", () => {
  if (els.sshDialog.returnValue !== "ok") return;
  const alias = els.sshAlias.value.trim();
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$/.test(alias)) {
    showToast("别名需以字母、数字或下划线开头，且只包含字母、数字、点、下划线和短横线");
    return;
  }
  createSession({ kind: "ssh", alias });
});

els.sessionList.addEventListener("click", (event) => {
  const item = event.target.closest(".session");
  if (!item) return;
  const view = sessions.get(item.dataset.sid);
  if (!view) return;
  if (event.target.closest(".session-close")) {
    closeView(view);
  } else {
    activate(view.sid);
  }
});

connect();
