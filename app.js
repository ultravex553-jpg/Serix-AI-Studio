/* ============================================================
   Serix AI Studio — client
   Static, bring-your-own-key agent workspace.
   Keys live in localStorage and go only to the endpoint you set.
   ============================================================ */

const STORE_KEY = "serix.studio.v1";

const DEFAULT_CONFIG = {
  base: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  key: "",
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const els = {
  thread: $("#thread"),
  input: $("#input"),
  composer: $("#composer"),
  sendBtn: $("#sendBtn"),
  sessionList: $("#sessionList"),
  threadTitle: $("#threadTitle"),
  modelChip: $("#modelChip"),
  keyState: $("#keyState"),
  keyStateText: $("#keyStateText"),
  settings: $("#settings"),
  consoleLog: $("#consoleLog"),
};

let state = load();
let streaming = false;
let abortRef = null;

/* ── persistence ───────────────────────────────────────── */
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (raw && Array.isArray(raw.sessions)) {
      return {
        config: { ...DEFAULT_CONFIG, ...(raw.config || {}) },
        sessions: raw.sessions,
        activeId: raw.activeId || raw.sessions[0]?.id || null,
      };
    }
  } catch (_) { /* fall through to fresh state */ }
  const fresh = newSession("first light");
  return { config: { ...DEFAULT_CONFIG }, sessions: [fresh], activeId: fresh.id };
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (_) { /* storage full or blocked — keep running in memory */ }
}

function newSession(title = "untitled session") {
  return {
    id: `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    title,
    messages: [],
    createdAt: Date.now(),
  };
}

const activeSession = () => state.sessions.find((s) => s.id === state.activeId) || state.sessions[0];

/* ── rendering ─────────────────────────────────────────── */
function renderSessions() {
  els.sessionList.innerHTML = "";
  state.sessions.forEach((s) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `session-item${s.id === state.activeId ? " is-active" : ""}`;
    btn.innerHTML = `<span class="s-dot"></span><span class="s-name"></span>`;
    $(".s-name", btn).textContent = s.title || "untitled";
    btn.addEventListener("click", () => {
      state.activeId = s.id;
      save();
      renderAll();
      $("#rail")?.classList.remove("is-open");
    });
    li.appendChild(btn);
    els.sessionList.appendChild(li);
  });
}

function renderAll() {
  renderSessions();
  renderThread();
  syncChrome();
}

function syncChrome() {
  const s = activeSession();
  els.threadTitle.textContent = s?.title || "untitled session";
  const live = Boolean(state.config.key);
  els.keyState.dataset.state = live ? "live" : "demo";
  els.keyStateText.textContent = live ? "Key connected" : "Demo mode";
  els.modelChip.textContent = live ? state.config.model : "demo / serix-core";
}

function renderThread() {
  const s = activeSession();
  els.thread.innerHTML = "";
  if (!s || s.messages.length === 0) {
    els.thread.appendChild(emptyState());
    return;
  }
  s.messages.forEach((m) => els.thread.appendChild(messageNode(m)));
  scrollBottom();
}

function emptyState() {
  const wrap = document.createElement("div");
  wrap.className = "empty";
  wrap.innerHTML = `
    <p class="empty-kicker">serix / agent workspace</p>
    <h2>Build in the open.<br /><em>Ship in the terminal.</em></h2>
    <p class="lede">Serix AI Studio is a self-hosted agent console. Bring your own model key,
      keep every byte in your browser, and hand it real work.</p>
    <div class="prompt-grid"></div>`;

  const prompts = [
    ["Scaffold", "Scaffold a static site with a dark hero and a pricing table."],
    ["Debug", "Explain why my fetch stream stops after the first chunk."],
    ["Refactor", "Refactor this function into pure helpers with tests."],
    ["Ship", "Write a GitHub Actions workflow that deploys to Pages."],
  ];
  const grid = $(".prompt-grid", wrap);
  prompts.forEach(([tag, text], i) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "prompt-card";
    card.style.animationDelay = `${0.12 + i * 0.06}s`;
    card.innerHTML = `<b></b><span></span>`;
    $("b", card).textContent = tag;
    $("span", card).textContent = text;
    card.addEventListener("click", () => {
      els.input.value = text;
      autoGrow();
      els.input.focus();
    });
    grid.appendChild(card);
  });
  return wrap;
}

function messageNode(m) {
  const node = document.createElement("article");
  node.className = `msg ${m.role}`;
  const label = m.role === "user" ? "you" : "serix";
  node.innerHTML = `
    <div class="msg-head"><span class="who"></span><span class="rule"></span><span class="stamp"></span></div>
    <div class="msg-body"></div>`;
  $(".who", node).textContent = label;
  $(".stamp", node).textContent = m.at ? timeOf(m.at) : "";
  $(".msg-body", node).innerHTML = renderMarkdown(m.content);
  return node;
}

function timeOf(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/* ── markdown-lite ─────────────────────────────────────── */
const escapeHTML = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function renderMarkdown(src = "") {
  const blocks = [];
  let text = escapeHTML(src).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const id = `@@CODE${blocks.length}@@`;
    blocks.push({ lang: lang || "text", code });
    return id;
  });

  text = text
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>");

  const html = text
    .split(/\n{2,}/)
    .map((chunk) => {
      const trimmed = chunk.trim();
      if (!trimmed) return "";
      if (/^@@CODE\d+@@$/.test(trimmed)) return trimmed;
      if (/^([-*])\s+/m.test(trimmed) && trimmed.split("\n").every((l) => /^([-*])\s+/.test(l.trim()))) {
        return `<ul>${trimmed.split("\n").map((l) => `<li>${l.replace(/^([-*])\s+/, "").trim()}</li>`).join("")}</ul>`;
      }
      if (/^\d+\.\s+/m.test(trimmed) && trimmed.split("\n").every((l) => /^\d+\.\s+/.test(l.trim()))) {
        return `<ol>${trimmed.split("\n").map((l) => `<li>${l.replace(/^\d+\.\s+/, "").trim()}</li>`).join("")}</ol>`;
      }
      return `<p>${trimmed.replace(/\n/g, "<br />")}</p>`;
    })
    .join("");

  return html.replace(/@@CODE(\d+)@@/g, (_, i) => {
    const { lang, code } = blocks[Number(i)];
    const label = lang === "text" ? "code" : lang;
    return `<div class="code-block">
      <div class="code-head"><span>${label}</span><button class="copy-btn" type="button" data-code="${i}">copy</button></div>
      <pre><code>${code.replace(/\n$/, "")}</code></pre>
    </div>`;
  });
}

/* ── console log ───────────────────────────────────────── */
function logLine(message, kind = "ok") {
  const li = document.createElement("li");
  li.innerHTML = `<span class="c-time"></span><span class="${kind === "err" ? "c-err" : "c-ok"}"></span>`;
  $(".c-time", li).textContent = timeOf(Date.now());
  $(".c-ok, .c-err", li).textContent = message;
  els.consoleLog.prepend(li);
  while (els.consoleLog.children.length > 40) els.consoleLog.lastElementChild.remove();
}

/* ── composer ──────────────────────────────────────────── */
function autoGrow() {
  els.input.style.height = "auto";
  els.input.style.height = `${Math.min(els.input.scrollHeight, 200)}px`;
}

function scrollBottom() {
  els.thread.scrollTop = els.thread.scrollHeight;
}

async function submit(text) {
  const content = text.trim();
  if (!content || streaming) return;

  const s = activeSession();
  s.messages.push({ role: "user", content, at: Date.now() });
  if (s.messages.filter((m) => m.role === "user").length === 1) {
    s.title = content.slice(0, 42) + (content.length > 42 ? "…" : "");
  }
  els.input.value = "";
  autoGrow();
  save();

  if (s.messages.length === 1) renderThread();
  else {
    els.thread.querySelector(".empty")?.remove();
    els.thread.appendChild(messageNode({ role: "user", content, at: Date.now() }));
  }
  scrollBottom();

  const assistant = { role: "assistant", content: "", at: Date.now() };
  s.messages.push(assistant);
  const node = messageNode(assistant);
  els.thread.appendChild(node);
  const body = $(".msg-body", node);
  body.innerHTML = `<span class="caret"></span>`;
  scrollBottom();

  setStreaming(true);
  try {
    if (state.config.key) {
      await streamCompletion(s, assistant, body);
    } else {
      await demoReply(content, assistant, body);
    }
  } catch (err) {
    const msg = err?.message || String(err);
    assistant.content = `**Request failed.** ${msg}\n\nCheck the base URL, model name, and key in Settings.`;
    body.innerHTML = renderMarkdown(assistant.content);
    logLine(`error: ${msg}`, "err");
  } finally {
    setStreaming(false);
    save();
    renderSessions();
    syncChrome();
    scrollBottom();
  }
}

function setStreaming(on) {
  streaming = on;
  els.sendBtn.disabled = on;
  els.sendBtn.innerHTML = on ? `<span>Working</span><span class="caret"></span>` : `<span>Send</span><span>↵</span>`;
}

async function streamCompletion(session, assistant, body) {
  const { base, model, key } = state.config;
  const url = `${base.replace(/\/+$/, "")}/chat/completions`;
  abortRef = new AbortController();
  logLine(`POST ${url}`);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      stream: true,
      messages: session.messages
        .filter((m) => m.content)
        .map(({ role, content }) => ({ role, content })),
    }),
    signal: abortRef.signal,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}${detail ? ` — ${detail.slice(0, 240)}` : ""}`);
  }

  if (!res.body) {
    const data = await res.json();
    assistant.content = data.choices?.[0]?.message?.content || "";
    body.innerHTML = renderMarkdown(assistant.content);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let rendered = 0;

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") continue;
      try {
        const json = JSON.parse(payload);
        const delta = json.choices?.[0]?.delta?.content || "";
        if (delta) assistant.content += delta;
      } catch (_) { /* partial frame — wait for more */ }
    }

    if (assistant.content.length !== rendered) {
      rendered = assistant.content.length;
      body.innerHTML = renderMarkdown(assistant.content) + `<span class="caret"></span>`;
      scrollBottom();
    }
  }

  body.innerHTML = renderMarkdown(assistant.content || "_Empty response._");
  logLine("stream complete");
}

function demoReply(prompt, assistant, body) {
  const reply = `**Demo mode.** No key is connected, so this is a scripted reply. Open
*Settings* and paste a key for any OpenAI-compatible endpoint to talk to a real model.

You asked:

> ${prompt.slice(0, 180)}

Here is the shape of a real answer — a streamed response rendered as markdown,
with syntax-tinted code blocks and a copy control:

\`\`\`js
// Serix AI Studio — minimal streaming client
const res = await fetch(\`\${base}/chat/completions\`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: \`Bearer \${key}\`,
  },
  body: JSON.stringify({ model, stream: true, messages }),
});

for await (const chunk of res.body) {
  // parse SSE frames, append deltas
}
\`\`\`

- Keys never leave this browser
- The studio is a static build — host it anywhere
- Swap models by editing one field`;

  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      i = Math.min(reply.length, i + 14);
      assistant.content = reply.slice(0, i);
      body.innerHTML = renderMarkdown(assistant.content) + (i < reply.length ? `<span class="caret"></span>` : "");
      scrollBottom();
      if (i < reply.length) setTimeout(step, 12);
      else resolve();
    };
    step();
  });
}

/* ── settings ──────────────────────────────────────────── */
function openSettings() {
  $("#cfgBase").value = state.config.base;
  $("#cfgModel").value = state.config.model;
  $("#cfgKey").value = state.config.key;
  els.settings.showModal();
}

function saveSettings(event) {
  event.preventDefault();
  state.config.base = $("#cfgBase").value.trim() || DEFAULT_CONFIG.base;
  state.config.model = $("#cfgModel").value.trim() || DEFAULT_CONFIG.model;
  state.config.key = $("#cfgKey").value.trim();
  save();
  syncChrome();
  logLine(state.config.key ? "key saved" : "demo mode");
  els.settings.close();
}

/* ── wiring ────────────────────────────────────────────── */
els.composer.addEventListener("submit", (e) => {
  e.preventDefault();
  submit(els.input.value);
});

els.input.addEventListener("input", autoGrow);
els.input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    submit(els.input.value);
  }
});

$("#newSession").addEventListener("click", () => {
  const s = newSession();
  state.sessions.unshift(s);
  state.activeId = s.id;
  save();
  renderAll();
  els.input.focus();
});

$("#clearThread").addEventListener("click", () => {
  const s = activeSession();
  if (!s) return;
  s.messages = [];
  s.title = "untitled session";
  save();
  renderAll();
  logLine("thread cleared");
});

$("#openSettings").addEventListener("click", openSettings);
$("#openSettings2").addEventListener("click", openSettings);
$("#cancelSettings").addEventListener("click", () => els.settings.close());
$("#settingsForm").addEventListener("submit", saveSettings);
$("#forgetKey").addEventListener("click", () => {
  state.config.key = "";
  $("#cfgKey").value = "";
  save();
  syncChrome();
  logLine("key forgotten");
});

$("#settings").addEventListener("click", (e) => {
  if (e.target === els.settings) els.settings.close();
});

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".copy-btn");
  if (!btn) return;
  const block = btn.closest(".code-block");
  const code = $("pre code", block)?.textContent || "";
  navigator.clipboard?.writeText(code).then(() => {
    btn.textContent = "copied";
    setTimeout(() => (btn.textContent = "copy"), 1400);
  });
});

$$(".wb-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    $$(".wb-tab").forEach((t) => {
      const on = t === tab;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
    });
    $$(".wb-panel").forEach((p) => p.classList.toggle("is-active", p.dataset.panel === tab.dataset.panel));
  });
});

const menuBtn = $("#menuBtn");
const rail = $(".rail");
rail.id = "rail";
menuBtn?.addEventListener("click", () => rail.classList.toggle("is-open"));

logLine("studio ready");
renderAll();
autoGrow();
