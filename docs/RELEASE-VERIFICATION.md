# Verification — v0.2.0

Validated on 2026-12-22:

- Clean locked dependency install and TypeScript build passed.
- Five automated tests passed, including a real MCP stdio client connected to a controlled CDP fixture, same-origin restrictions, syntax analysis, query redaction and session revocation.
- A real headless Chromium session against the disposable local lab passed: discovered `/app.js`, recovered the exported `start` and internal `helper` functions, verified the syntactic call edge, and matched the script to the passive resource map.

## Reproduce

```sh
npm ci
npm test
```

To reproduce the live lab, set `SPECTRA_CHROMIUM_PATH` to your local Chromium executable and run `node examples/live-chromium.mjs` after building. The lab starts its own local web server and disposable browser profile; it does not inspect your normal browser.

These tests do not establish compatibility with every Chromium version or real-world application.
