# Spectra MCP

A local-first MCP server for authorized browser runtime inspection and protocol diagnostics. Spectra is a curated open-source edition of privately developed application-instrumentation code.

## What it does

- Discovers local Chrome DevTools Protocol targets and filters them to one explicitly configured origin.
- Validates exact page IDs, origin and loopback WebSocket endpoints before opening a debugging session.
- Correlates command receipts, applies timeouts, and invalidates disconnected sessions without replay.
- Reads document structure counts and measured viewport geometry using fixed inspection expressions.
- Includes reusable semantic element-change detection, screen coordinate calibration and isolated-session pooling code.

The public edition does not include remote computer control, fleet management, account automation, arbitrary MCP script execution, credential access, anti-bot bypasses, or a production scraping service.

## Quick start

Node.js 22+ and a dedicated local Chromium debugging session are required.

```sh
npm install
npm test
npm run build
```

Start a browser with an isolated, disposable profile and a loopback-only debugging endpoint. Open a test application you own or have permission to inspect. Do not attach to a personal browser profile. Set `SPECTRA_ORIGIN` to the exact origin (for example `http://localhost:3000`) and optionally `SPECTRA_CDP_PORT` (default 9222), then run `npm start` as a stdio MCP server.

Example client configuration (adapt the absolute path and environment to your machine):

```json
{
  "mcpServers": {
    "spectra": {
      "command": "node",
      "args": ["/absolute/path/to/spectra-mcp/dist/index.js"],
      "env": {
        "SPECTRA_ORIGIN": "http://localhost:3000",
        "SPECTRA_CDP_PORT": "9222"
      }
    }
  }
}
```

Tools: `spectra_list_targets` and `spectra_inspect_runtime`. The latter takes an exact `targetId` returned by the former.

## Technical notes

See [architecture](docs/ARCHITECTURE.md), [security](SECURITY.md), and the fixture tests. This is dynamic inspection and instrumentation, not a claim of binary decompilation, obfuscation removal or bot-protection evasion.

License: MIT for this project's original code. Dependencies retain their own licenses.
