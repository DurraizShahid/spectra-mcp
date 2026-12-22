# Security

Use only on applications and browser sessions you own or are explicitly authorized to inspect. Bind browser debugging to loopback and use an isolated disposable profile. Configure exactly one origin. CDP is privileged; this is not a multi-tenant authorization system.

- The MCP-facing tools use fixed inspection commands and reject unknown tool arguments. No browser input, arbitrary caller evaluation, credential storage reads, network replay or account automation.
- Script discovery filters to the selected origin; full paths without query strings are returned. Because paths themselves may contain identifiers, inspect disposable test applications and review output before sharing.
- Script content is parsed locally without execution. No raw script is returned, but identifiers and module specifiers may be proprietary. Do not analyze or share code without authorization.
- Source input is bounded to 512 KiB; discovery and AST traversal are bounded. Ambiguous paths, mismatched CDP endpoints and changing documents fail closed where detectable.
- Timing observations are passive, not network interception. Do not expose the remote debugging port to the network.

Report vulnerabilities privately and avoid submitting secrets in issues.
