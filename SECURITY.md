# Security

Use only on applications and browser sessions you own or are explicitly authorized to inspect.

- Bind the browser debugging endpoint to loopback and use a disposable profile.
- Configure exactly one origin; use explicit page IDs. Do not point Spectra at someone else's browser session.
- The MCP interface only exposes fixed metadata reads. It does not read cookies, token storage, passwords, page text, or invoke arbitrary commands.
- Low-level library code is not a security sandbox; CDP itself is privileged. Keep the debugging endpoint private.
- Navigation can race debugging commands, so the code checks origin and document identity before and after inspection and discards inconsistent results. Do not use Spectra as a multi-tenant authorization boundary.
- Report suspected vulnerabilities privately to the repository maintainer; do not submit secrets or private browser captures in issues.
