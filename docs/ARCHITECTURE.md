# Architecture

```text
MCP stdio server
  ├─ exact-origin CDP transport
  │    ├─ script metadata and artifact reads
  │    ├─ passive resource timing
  │    └─ bounded breakpoint and stack capture
  └─ explicit offline analyzer registry
       ├─ TypeScript JS AST / normalization / structured CFG
       ├─ source-map VLQ decoder
       ├─ Wasm validation / binary header parser
       ├─ HAR & JSON-RPC metadata correlation
       └─ semantic snapshot differ
                 ↓
           structured JSON
                 ↓
          offline viewer
```

The original transport correlates command receipts, bounds pending calls, validates exact page origin and loopback endpoint, revokes leases, and closes channels on failure. Breakpoint capture is explicitly annotated as state-changing; it uses dedicated sessions, an unambiguous loaded script, finite wait times and best-effort cleanup. No raw debugging session or caller-supplied CDP command is exposed.

Offline engines accept bounded input and never execute JavaScript, instantiate Wasm or load executables. The TypeScript syntax tree provides structural rather than runtime-complete call and CFG relationships. Flat source-map VLQ decoding is self-contained and resolves generated-to-original locations without fetching code. The binary engine identifies headers and measures byte entropy; it does not infer intent or disassemble instructions.

The explicit registry makes additional analyzers straightforward to implement while avoiding arbitrary dynamic plug-in loading. The offline viewer processes tool JSON via local DOM rendering, never transmits artifacts, and does not execute report content.
