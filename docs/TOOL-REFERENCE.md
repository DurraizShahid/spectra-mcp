# Tool reference

All requests are JSON MCP tool arguments. Browser tools require an exact target ID returned by `spectra_list_targets`. Analyze only authorized local artifacts.

## JavaScript

`spectra_analyze_source`
```json
{"source":"export function start(){return helper();} function helper(){return 42;}"}
```
Produces a hash, module symbols and syntactic edges, not execution traces.

`spectra_normalize_js`
```json
{"source":"const label='hello'+' world';const answer=40+2;"}
```
Returns normalized source and a count of literal addition folds. It intentionally does not execute custom decoders.

`spectra_control_flow`
```json
{"source":"function f(x){while(x){if(x>1)break;x--;}return x;}"}
```
Returns graph nodes and labeled edges. Loops, conditional branches, returns, breaks and continues are modeled; complex exceptions, switches and labeled flow are flagged as approximate.

## Source maps

`spectra_decode_source_map`
```json
{"sourceMap":"{\"version\":3,\"sources\":[\"original.js\"],\"names\":[],\"mappings\":\"AAAA;AACA\"}","line":1,"column":0}
```
Decodes version-3 flat source maps, computes per-source segment counts and resolves a closest preceding generated segment with zero-based coordinates. No source-map fetching.

## Binary formats

`spectra_inspect_wasm`
```json
{"base64":"AGFzbQEAAAA="}
```
Validates a minimal WebAssembly module; never instantiates it. Reports sections and import/export symbols.

`spectra_inspect_binary` accepts canonical base64 (up to 1 MiB decoded). Identifies ELF, PE and thin Mach-O headers, hashes the artifact, calculates entropy and returns format-specific metadata. Not a disassembler.

## Browser debugging

Start with `spectra_list_targets`, then `spectra_inventory_scripts` with `targetId`. Use `spectra_analyze_script` on an unambiguous path.

`spectra_capture_breakpoint` parameters: exact targetId, path from script inventory, zero-based line, and optional mode (`capture` or `step-over`). Trigger the function manually in an authorized disposable browser. The capture waits up to five seconds for a breakpoint event, records same-origin stack metadata, optionally steps once, and attempts resume/removal on exit. No scope values or caller code execution.

## Network and protocol metadata

`spectra_map_resources` summarizes Resource Timing observations. `spectra_analyze_har` accepts `har` (JSON string) and aggregates exact-origin operation metadata, excluding query strings, bodies and headers. `spectra_analyze_protocol` accepts `messages` (JSON array string) for JSON-RPC request/response correlation; no payloads are returned.

## Semantic differences

`spectra_semantic_diff` compares two arrays (`before`, `after`) of role, label, x and y. Ambiguous labels are not matched, and moved/appeared/disappeared elements are returned. This is the original instrumentation project's semantic tracking utility.

## Extension boundary

The analysis engine registry in `src/analysis/registry.ts` explicitly declares capability schemas and local handlers. Add an analyzer with bounded validation, a test fixture and documentation; arbitrary dynamic plugin execution is deliberately not part of the MCP interface.
