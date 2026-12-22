# Spectra MCP

A focused browser reverse-engineering toolkit for authorized JavaScript and web application analysis. Spectra combines runtime artifact discovery with static syntax analysis over a local Chrome DevTools Protocol (CDP) session. Originally extracted from a privately developed instrumentation project.

## Reverse-engineering workflow

| Tool | Purpose |
| --- | --- |
| `spectra_list_targets` | Discover exact pages at the configured origin. |
| `spectra_inventory_scripts` | Inventory loaded JavaScript paths, sizes, CDP hashes, module flags and source-map presence. |
| `spectra_analyze_script` | Inspect a selected same-origin script: SHA-256, imports, exports, functions, classes and syntactic call edges. |
| `spectra_analyze_source` | Analyze supplied JavaScript offline without evaluating it. |
| `spectra_map_resources` | Map observed same-origin resources and timing from the browser's Resource Timing buffer. |

The toolkit neither executes supplied source nor issues application requests. It does not expose computer automation, credential access, request replay or arbitrary CDP commands. Query strings and cross-origin resource paths are excluded from the returned inventory. CDP is privileged: use a dedicated throwaway browser profile and only inspect apps you own or are authorized to analyze.

## Setup

Node.js 22+ and a local Chromium debugging session.

```sh
npm ci
npm test
npm run build
```

Configure the MCP client to invoke `node /absolute/path/to/spectra-mcp/dist/index.js` with `SPECTRA_ORIGIN` set to one exact origin (e.g. `http://localhost:3000`) and `SPECTRA_CDP_PORT` set to the loopback debugging port (default 9222).

Call list targets → inventory scripts → analyze a selected script path → correlate with the passive resource map. The offline analyzer accepts caller-supplied JavaScript text and returns bounded structural metadata, not raw source.

## Analysis limits

- Source maps are detected, not downloaded or reconstructed.
- AST call edges are syntactic; they do not resolve dynamic dispatch, aliases, imports, or minified names.
- Runtime inventory is bounded and script paths with ambiguous matches are rejected. CDP script metadata is not proof of source provenance.
- Resource timing is not a packet capture: no HTTP methods, bodies, headers, or replay.
- No binary disassembly or anti-bot bypass capability.

See [architecture](docs/ARCHITECTURE.md), [test results and live Chromium lab](docs/RELEASE-VERIFICATION.md), and [security](SECURITY.md). MIT license for original project code; dependencies retain their own licenses.
