# Security Policy

## Supported Versions

Security fixes are applied to the current `0.x` line until a stable `1.0.0` release policy is published.

## Reporting A Vulnerability

Do not open public issues for vulnerabilities. Email security reports to `hello@thalovant.com` with:

- affected version or commit
- reproduction steps
- impact
- suggested fix, if available

## Operational Notes

- Use `MCP_HTTP_AUTH_MODE=jwt` or `MCP_HTTP_AUTH_MODE=introspection` for multi-user remote deployments.
- Use per-principal Thalovant credentials through `THALOVANT_PRINCIPAL_CREDENTIALS_FILE` or `THALOVANT_PRINCIPAL_CREDENTIALS_DIR`.
- Keep `THALOVANT_ALLOW_SHARED_CREDENTIALS=false` for multi-user deployments.
- Set exact `MCP_HTTP_ALLOWED_HOSTS` and `MCP_HTTP_ALLOWED_ORIGINS`.
- Send audit logs to your log pipeline with `MCP_AUDIT_LOG=stderr` or `MCP_AUDIT_LOG_FILE`.


Every control-plane request is bound to the configured control-plane origin
(a principal's `control.apiUrl`, `THALOVANT_API_URL`, or the default), and so
are server-managed Thalovant tokens and password login. Tool-provided `apiUrl`
overrides with a different origin are rejected before any request is sent,
with or without a credential: the tools that need no sign-in
(`thalovant_list_public_hubs`, `thalovant_get_public_hub`) cannot be pointed at
another host either. Configure a custom API origin in the server's
environment; per-principal credentials follow the same rule.

OAuth token introspection never follows a redirect: the request body is the
caller's bearer token, and the operator named one endpoint for it.

Control-plane credentials require HTTPS, with an explicit loopback HTTP exception
for local development (`localhost`, `127.0.0.1`, `[::1]`). API redirects are rejected,
including redirects that would preserve password-login request bodies.

A hub's access key is never sent over an unencrypted link to another machine.
Since 0.11.1 a `ws://` hub address is refused before any connection unless the
host is `localhost`, `127.0.0.0/8` or `::1`; an MQTT broker without TLS and an
`http://` hub were refused already. No setting turns these off.
