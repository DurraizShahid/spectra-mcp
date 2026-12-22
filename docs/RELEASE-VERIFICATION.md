# Verification

Version 0.2 adds a purpose-built browser reverse-engineering interface: script inventory, static source analysis, loaded-script analysis and passive resource mapping. The prior 0.1 release was a runtime inspection foundation.

Reproduce via `npm ci` and `npm test`. The tests exercise local CDP fixtures and a real MCP stdio client, static JavaScript analysis, authorization boundaries, exact-target session revocation and resource query redaction. Fixture tests do not establish compatibility with every Chromium version or real-world application.
