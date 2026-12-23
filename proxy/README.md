# Serix proxy (shared key, server-side)

A Cloudflare Worker that holds the model key on the server and answers
`POST /chat/completions` for the static studio. The browser never receives the key.

## Deploy (free, no card)

1. Open <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Worker**.
2. Name it `serix-proxy` → **Deploy**.
3. **Edit code** → select everything → paste `worker.js` → **Deploy**.
4. **Settings** → **Variables and Secrets** → add:

| Name | Type | Value |
|---|---|---|
| `API_KEY` | Secret | your provider key |
| `UPSTREAM_BASE` | Text | `https://api.openai.com/v1` |
| `MODEL` | Text | `gpt-4o-mini` |
| `MAX_TOKENS` | Text | `800` |
| `ALLOWED_ORIGIN` | Text | `https://ultravex553-jpg.github.io` |

5. Copy the worker URL, e.g. `https://serix-proxy.you.workers.dev`.

## Point the studio at it

Settings → **API base URL** = the worker URL (no `/chat/completions` suffix),
**Model** = the same model as `MODEL`, **API key** = any placeholder text.

## Before you share the URL

The proxy is public: anyone with the URL can spend your credits.

- Set a hard spend limit on the provider dashboard (OpenAI → Limits → monthly budget).
- `MAX_TOKENS` caps every reply, which caps the cost per request.
- Rotate `API_KEY` if the URL leaks; the site keeps working with the new key.

## What it enforces

- Forces `MODEL` from the environment, ignoring the client's model.
- Caps `max_tokens` at `MAX_TOKENS`.
- Rejects more than 40 messages or 40k characters of prompt.
- Forwards the upstream stream unchanged, with CORS for the configured origin.
