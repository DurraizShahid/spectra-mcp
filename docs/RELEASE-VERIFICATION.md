# Verification — v0.3.0

Validated on 2026-12-22:

- TypeScript compilation succeeded.
- All 12 automated tests passed, including the real MCP stdio client and local WebSocket protocol fixtures, script discovery, static source analysis, source-map VLQ decoding, native header inspection, WebAssembly validation, structured control flow, protocol/HAR summaries, semantic tracker and breakpoint cleanup.
- Real isolated headless Chromium lab passed: script discovery, actual source analysis, resource timing correlation, real breakpoint hit in the local application, same-origin stack capture and step-over from zero-based line 1 to line 2.
- Offline viewer live Chromium smoke passed: loading sample report rendered seven artifact rows, two metrics and a nonempty graph canvas.

## Reproduce

```sh
npm ci
npm test
```

Set `SPECTRA_CHROMIUM_PATH` to a local Chromium executable and run the following after the build:

```sh
node examples/live-chromium.mjs
node examples/live-breakpoint.mjs
node examples/dashboard-smoke.mjs
```

Each browser lab starts its own loopback server and disposable browser profile. No existing browser profile is required. The original v0.2 fixture and live script inspection are retained.

The suite verifies the implemented analysis subset, not full decompilation, unrestricted debugger behavior, full opcode decoding, advanced obfuscation recovery, cross-browser compatibility, or every executable format.
