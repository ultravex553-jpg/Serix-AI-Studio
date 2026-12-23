# AGENTS.md

## Project
Serix AI Studio — a static, bring-your-own-key AI agent workspace (HTML/CSS/JS, no build step).

## Layout
- `index.html` — rail, chat stage, workbench, settings dialog
- `styles.css` — design system (acid lime on charcoal, grain + grid atmosphere)
- `app.js` — session store, SSE streaming client, markdown-lite renderer, settings

## Conventions
- No dependencies and no build tooling; keep it that way.
- Persist state under the single `localStorage` key `serix.studio.v1`.
- Never add a hardcoded API key, proxy, or telemetry. Keys are user-supplied and go
  only to the configured OpenAI-compatible endpoint.

## Verify
```bash
python3 -m http.server 8080
node --check app.js
```

## Known environment limits
- The provided `GITHUB_TOKEN` is an app token without repo-creation rights, so a new
  repository must be created by the user before the first push.
