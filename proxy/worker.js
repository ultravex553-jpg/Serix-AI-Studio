// Serix AI Studio — shared-key proxy (Cloudflare Worker)
// The model key lives here, server-side. The static site never sees it.

const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
});

export default {
  async fetch(request, env) {
    const cors = corsHeaders(env.ALLOWED_ORIGIN || "*");

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "POST") {
      return fail("method not allowed", 405, cors);
    }

    const { pathname } = new URL(request.url);
    if (!pathname.endsWith("/chat/completions")) {
      return fail("not found", 404, cors);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return fail("invalid json", 400, cors);
    }

    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (!messages.length) return fail("messages required", 400, cors);
    if (messages.length > 40) return fail("too many messages", 413, cors);

    const chars = messages.reduce((n, m) => n + String(m?.content ?? "").length, 0);
    if (chars > 40000) return fail("prompt too large", 413, cors);

    const cap = Number(env.MAX_TOKENS) || 800;
    const upstream = (env.UPSTREAM_BASE || "https://api.openai.com/v1").replace(/\/$/, "");

    const res = await fetch(`${upstream}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.API_KEY}`,
      },
      body: JSON.stringify({
        model: env.MODEL || "gpt-4o-mini",
        messages,
        stream: Boolean(body.stream),
        max_tokens: Math.min(Number(body.max_tokens) || cap, cap),
      }),
    });

    const headers = new Headers(cors);
    headers.set("Content-Type", res.headers.get("Content-Type") || "application/json");
    headers.set("Cache-Control", "no-store");
    return new Response(res.body, { status: res.status, headers });
  },
};

function fail(message, status, cors) {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
