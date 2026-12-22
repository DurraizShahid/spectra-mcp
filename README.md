# Spectra MCP

A local-first, extensible, AI-assisted reverse-engineering workbench for authorized web applications and supplied artifacts.

Spectra combines CDP runtime instrumentation, JavaScript static analysis, protocol-trace inspection and non-executing binary metadata analysis. It originated from a privately developed instrumentation engine; the open-source edition deliberately excludes its private infrastructure and account automation.

## Analysis engines (14 MCP tools)

| Engine | Tool | Output |
| --- | --- | --- |
| Discovery | `spectra_list_targets` | Exact-origin page IDs |
| Runtime | `spectra_inventory_scripts` | Loaded script metadata and source-map presence |
| Runtime | `spectra_analyze_script` | Selected loaded JS artifact SHA-256 and AST metadata |
| JavaScript | `spectra_analyze_source` | Symbols, imports, exports, syntactic call edges |
| JavaScript | `spectra_normalize_js` | Pretty-printed code and literal-only constant folding |
| JavaScript | `spectra_control_flow` | Approximate structured CFG and function regions |
| Source maps | `spectra_decode_source_map` | Version-3 VLQ mapping and original location lookup |
| WebAssembly | `spectra_inspect_wasm` | Validated sections, imports, exports, SHA-256 |
| Native artifacts | `spectra_inspect_binary` | ELF, PE and thin Mach-O headers and entropy |
| Resources | `spectra_map_resources` | Passive same-origin resource timing |
| HTTP | `spectra_analyze_har` | Supplied HAR operation/response metadata |
| Protocol | `spectra_analyze_protocol` | Supplied JSON-RPC request/response correlation |
| Runtime debugger | `spectra_capture_breakpoint` | Bounded same-origin breakpoint stack and optional step-over |
| Semantic analysis | `spectra_semantic_diff` | Original engine's semantic element change tracker |

The offline [Analysis Workbench](dashboard/index.html) renders JSON analysis reports, call/control-flow relationships, and filterable artifact tables. It runs locally without network access.

## Getting started

Node.js 22+.

```sh
npm ci
npm test
npm run build
```

For browser analysis, start an isolated Chromium debugging session on loopback and open an application you own or have permission to inspect. Configure the MCP client with `node /absolute/path/to/spectra-mcp/dist/index.js`, `SPECTRA_ORIGIN` set to one exact origin, and `SPECTRA_CDP_PORT` set to the local debugging port (default 9222).

Offline analyzers accept caller-provided source, source map, trace or base64 artifact text; they do not execute the artifact. Open `dashboard/index.html` locally and import a tool's JSON result to visualize it.

## Workflows and technical documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Tool reference and example inputs](docs/TOOL-REFERENCE.md)
- [Reverse-engineering lab and validation](docs/RELEASE-VERIFICATION.md)
- [Security](SECURITY.md)

## Limits

This release implements bounded practical analysis, not full decompilation, generalized JavaScript deobfuscation, dynamic instrumentation of native binaries, arbitrary CDP execution, network interception, or anti-bot bypass. Source maps are supplied explicitly; mappings can be decoded but original source is not fetched. CFG and AST call edges are approximate. Binary inspection is header/metadata analysis, not disassembly. Breakpoint capture temporarily changes debugger state and always attempts to resume and remove its breakpoint.

MIT license for original project code; dependencies retain their own licenses.
