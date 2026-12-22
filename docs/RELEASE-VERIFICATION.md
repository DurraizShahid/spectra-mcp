# Release validation

Initial curated release, 2026-12-22.

- TypeScript compilation succeeded.
- Seven local tests passed, including a real stdio MCP client talking to the server and a controlled CDP WebSocket fixture, exact-target lease revocation, origin filtering, viewport geometry, and semantic tracking.
- The npm production dependency audit reported zero known vulnerabilities at the time of the run.
- The lockfile contained 100 dependency entries, with declared licenses limited to MIT, ISC, BSD-2-Clause, BSD-3-Clause and Apache-2.0. The release does not vendor external dependency source.
- Targeted review of the curated source and tracked-file scan found no matching original infrastructure domains, local user paths or common token/private-key patterns. The public repository was constructed with new history; private project history was not inherited.

These checks are not a comprehensive security certification, live Chromium end-to-end test, or binary reverse-engineering demonstration. To reproduce the fixture suite, use Node.js 22+ and run `npm ci` then `npm test`.

The release contains source code for authorized dynamic runtime inspection and instrumentation, derived from the maintainer's privately developed project.
