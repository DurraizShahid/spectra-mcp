# Security

Only inspect applications and artifacts you own or are expressly authorized to analyze.

- Use an isolated, disposable Chromium profile and a loopback debugging endpoint with one explicitly configured origin. CDP is privileged, and origin checks are not a multi-tenant security boundary.
- The debugger tool temporarily sets a breakpoint and may pause the target. It attempts to resume, remove breakpoints and disable the debugger when done; do not attach to production or other people's browser sessions. It never inspects scope values.
- Offline JavaScript tools parse code without executing it; normalization may return supplied source, so treat it as potentially sensitive.
- Wasm is validated and compiled for metadata but never instantiated. Native artifacts are not executed.
- HTTP and JSON-RPC tools consume provided captures, not live traffic interception. Headers, payloads, and query parameters are excluded from summaries, but paths/identifiers may still be sensitive.
- The dashboard is local-only and renders structured report fields as text. Review reports before sharing.
- Report vulnerabilities privately; do not post credentials or private captures in issues.
