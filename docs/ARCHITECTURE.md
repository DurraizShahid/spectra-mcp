# Technical architecture

```text
MCP client (stdio)
  -> fixed inspection tool
  -> authorized origin and explicit page ID
  -> local CDP target discovery
  -> exact WebSocket endpoint validation
  -> dedicated JSON-RPC channel with command correlation
  -> fixed runtime metadata and viewport queries
  -> document identity recheck
  -> bounded structured result
```

## Runtime analysis

The original project's exact-page transport is retained: command IDs correlate responses, pending calls are bounded, timeouts close affected channels, and generation changes revoke leases. Reusable sessions have an explicit command-family constraint; the MCP-facing inspection path uses a dedicated connection and does not expose arbitrary CDP commands.

Viewport analysis reads device pixel ratio, viewport size, scroll and visual viewport geometry. The original mapping function validates image proportions and rejects unsupported transforms. Native geometry calibration and semantic tracking are retained as library utilities, not live desktop control.

## Testing and provenance

The original exact-page pooling/revocation and native geometry test fixtures are included. Additional fixtures test bounded discovery and origin filtering. The public release is a curated source snapshot, with private infrastructure and historical branches deliberately excluded. Tests are local protocol fixtures, not a claim of live browser or all-platform certification.
