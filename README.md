# Serix AI Studio

A self-hosted AI agent workspace for the browser. Static files, no build step, no backend.
**Bring your own key** — connect any OpenAI-compatible endpoint.

![stack](https://img.shields.io/badge/stack-html%20%2B%20css%20%2B%20js-c6f24e?style=flat-square)
![build](https://img.shields.io/badge/build-none-000000?style=flat-square)
![license](https://img.shields.io/badge/license-MIT-000000?style=flat-square)

## What this is

Serix AI Studio is an original interface for working with a language model in a
studio layout: a session rail, a streaming chat stage, and a workbench panel for
files, diffs, and console output.

It is inspired by the general *shape* of modern agent consoles. It does not copy
the source, assets, or branding of `app.all-hands.dev`. OpenHands itself is open
source and worth reading if you want the real thing — this is a small, original
studio you own end to end.

## Bring your own key (important)

This project **cannot ship an API key**, free or otherwise. Model access is billed
by the provider you choose, and no static site can hand out unlimited free
inference. What it does instead:

1. You open **Settings** and paste a key from a provider you control.
2. The key is stored in your browser's `localStorage`.
3. Requests go straight from your browser to the endpoint you set. There is no
   proxy, no middle server, and nothing is logged anywhere but your own console panel.

Leave the key blank to run in **demo mode** with scripted replies, so the UI is
fully explorable without spending anything.

> Anyone with access to the browser profile can read `localStorage`. Use a scoped
> key with a spend limit, and never commit a key to this repository.

### Compatible endpoints

Anything that speaks the OpenAI `POST /v1/chat/completions` streaming API, for example:

- OpenAI — `https://api.openai.com/v1`
- Groq — `https://api.groq.com/openai/v1`
- Together — `https://api.together.xyz/v1`
- OpenRouter — `https://openrouter.ai/api/v1`
- A local runtime — `http://localhost:11434/v1` (Ollama), `http://localhost:1234/v1` (LM Studio)

Set the base URL without the trailing `/chat/completions`; the app appends it.

## Run locally

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

Any static server works. Opening `index.html` from `file://` also works, though
some browsers restrict `fetch` from that origin.

## Deploy

### GitHub Pages

1. Push this repository to GitHub.
2. Settings → Pages → Source: **Deploy from a branch** → `main` / `root`.
3. The site appears at `https://<user>.github.io/Serix-AI-Studio/`.

The `.nojekyll` file keeps GitHub from running Jekyll over the assets.

### Anywhere else

Upload the folder to Netlify, Cloudflare Pages, Vercel, S3, or a USB stick. It is
four static files.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Markup: rail, stage, workbench, settings dialog |
| `styles.css` | Design system — acid lime on charcoal, grain, grid |
| `app.js` | Sessions, streaming client, markdown renderer, settings |
| `LICENSE` | MIT |

## Features

- Streaming responses over server-sent events
- Markdown rendering with copyable code blocks
- Multiple sessions, persisted locally
- Demo mode when no key is configured
- Responsive down to phone width
- No dependencies, no telemetry, no tracking

## License

MIT — see [LICENSE](./LICENSE).
