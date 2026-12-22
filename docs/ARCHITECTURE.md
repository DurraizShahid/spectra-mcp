# Reverse-engineering architecture

```text
MCP stdio -> exact local page / origin
         -> CDP Debugger.scriptParsed inventory
         -> selected Debugger.getScriptSource
         -> SHA-256 + TypeScript JavaScript AST
         -> symbols, module references, syntactic call edges

MCP stdio -> fixed Resource Timing query
         -> same-origin path aggregation (query-free)
```

The original exact-page transport correlates request IDs, bounds pending calls, rejects concurrent pooled leases and invalidates revoked sessions. The public analysis path uses dedicated connections and a restricted method allowlist.

The source analyzer visits a bounded syntax tree without executing JavaScript. Function or method declarations establish caller context, and call expressions yield syntactic edges. It does not infer aliasing, dynamic dispatch, control flow or call reachability. Artifact hashing is separate from AST interpretation.

Script inventory uses Debugger events, does not set breakpoints, and disables its session afterward. The exact selected origin and document time origin are checked before and after an analysis. Resource discovery is restricted to the existing Resource Timing buffer rather than replaying or intercepting requests.

All analysis is intended for authorized browser test environments.
