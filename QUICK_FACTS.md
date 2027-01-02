# Quick Facts

| Fact | Value |
| --- | --- |
| Package | `@thalovant/mcp-server` (npm), `ghcr.io/thalovant/thalovant-mcp` (OCI), `io.github.thalovant/thalovant-mcp` (MCP Registry) |
| Version | 0.11.1 (prepared; publishing is a separate, tag-driven step, see [RELEASING.md](RELEASING.md)) |
| Entry point | `thalovant-mcp` bin, `dist/index.js`: stdio by default, Streamable HTTP with `--http` |
| Thalovant SDK | `@thalovant/sdk` ^0.13.19 (`browserLogin()`, `interactiveLogin()`, chat app methods, `ThalovantApiError.fields`, `ThalovantCleartextRefusedError`) |
| Tools | 55 by default, 30 with `THALOVANT_MCP_READONLY`, 68 with `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS`; `THALOVANT_ENABLE_INTERCOM_ANNOUNCE` adds 1 |
| Validation | `npm ci`, `npm run typecheck`, `npm run build`, `npm test`, `npm run test:smoke`, `npm run test:http` |
| Refusal hints by code (409) | `skill_unavailable_licensing`, `skill_unavailable_unpublished` (0.7.2), any other `skill_unavailable_*`, `memory_limit`, `skill_version_already_installed` (generic), in `controlPlaneErrorHint` (`src/index.ts`) |

## Security boundaries (0.11.0)

Breaking: nine tools that were always registered now need `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS` (default off, name unchanged).

| Boundary | Rule | Code | Tests |
| --- | --- | --- | --- |
| API origin | Every control-plane request goes to the configured origin (a principal's `control.apiUrl`, else `THALOVANT_API_URL`, else `https://api.thalovant.com`). The `apiUrl` tool argument may only repeat it; another origin or a non-http URL is refused before any request, with or without a credential. | `controlApiUrlFor`, `createControlPlane`, `signInControlPlane` (`src/index.ts`) | `test/security-hardening.test.ts` |
| Destructive switch | A tool annotated `destructiveHint: true` is registered only with `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS`. | `gatedByDestructiveSwitch`, `DESTRUCTIVE_TOOLS`, `registerThalovantTool` (`src/index.ts`) | `test/destructive-switch.test.ts` |
| Token introspection | `redirect: "error"`: the request is never redirected. | `verifyIntrospectionToken` (`src/index.ts`) | `test/http.test.ts` |
| Hub address (0.11.1) | `ws://` to a host other than `localhost`, `127.0.0.0/8` or `::1` is refused before any connection: the access key is in the URL. The tool error names the host only. No setting allows it. | `@thalovant/sdk` 0.13.19 (`ThalovantCleartextRefusedError`); `explainCleartextRefusal` (`src/cleartext-refusal.ts`), `withRuntimeClient` (`src/index.ts`) | `test/cleartext-refusal.test.ts` |
| Other people's text | Marked as data ahead of the text; advice to the model, not a boundary. | `src/outside-text.ts`, `chatName` and `CHAT_NAMES_NOTE` (`src/chat-apps-output.ts`) | `test/outside-text.test.ts`, `test/chat-apps-output.test.ts`, `test/runtime-noise.test.ts` |

| Behind the switch (13) | Since |
| --- | --- |
| `thalovant_delete_hub`, `thalovant_delete_runtime_group`, `thalovant_delete_client`, `thalovant_delete_bridge` | before 0.11.0 |
| `thalovant_delete_memory_item`, `thalovant_release_hub`, `thalovant_release_runtime_group`, `thalovant_update_runtime_group_config`, `thalovant_install_runtime_group_skill`, `thalovant_uninstall_runtime_group_skill`, `thalovant_install_hub_skill`, `thalovant_update_hub_skill`, `thalovant_remove_hub_skill` | 0.11.0 |

- Annotated destructive and outside the switch: `thalovant_revoke_device_login` (sign-out, always registered), `thalovant_intercom_announce` (its own switch).
- Not behind the switch: `thalovant_update_bridge`, which can add a chat to `allowed` ([AUDIT.md](AUDIT.md), open).
- Data notes: `content_note` on `thalovant_list_public_hubs`, `thalovant_get_public_hub`, `thalovant_list_marketplace_skills`, `thalovant_list_runtime_group_marketplace`, `thalovant_ask`, `thalovant_query`, `thalovant_wait_for_event`; `names_note` on `thalovant_list_bridge_chats` and every bridge view.

## Connector connections (0.10.0)

| Fact | Value |
| --- | --- |
| Depends on | thalovant-api #521 (not deployed when written); safe against the API without it |
| Input | `thalovant_create_client_identity`: `connectionType: "connector"`, `connectors` (sent as `spec.connectors`) |
| Output | `serves` (`devices`, `count`, `warning`), `replayed`; a replay returns no identity (`replayedCreateOutput`, `src/connection-output.ts`) |
| Hints by code | `connectionProblemHint` (`src/index.ts`): `connection_type_unavailable`, `connection_type_unknown`, `connection_type_ambiguous`, `connectors_invalid`, `device_owner_only_beside_home_link`, `setup_session_owner_only_beside_home_link`, `device_identity_owner_only_beside_home_link`, `hub_scale_out_breaks_links`, `idempotency_key_spent`, `skill_config_private_hub_only` |
| Tests | `test/connector-connections.test.ts` |

## Browser sign-in (0.8.0)

| Fact | Value |
| --- | --- |
| Tools | `thalovant_begin_browser_login`, `thalovant_poll_browser_login` (not in read-only mode) |
| Grant | Authorization code with PKCE (S256) on `http://127.0.0.1:<port>/callback` (RFC 8252), through `interactiveLogin()` of `@thalovant/sdk` |
| Methods | `auto` (default), `browser`, `device` |
| stdio | `auto`: the browser when `canOpenBrowser()` and `GET /v1/auth/native/config` is usable, else a device login |
| Streamable HTTP | `browser` refused; `auto`/`device` = `beginDeviceLogin()`, polled with `thalovant_poll_device_login` |
| Defaults | `deviceName` `thalovant-mcp on <hostname>` (an empty string sends none); `timeoutMs` 300000 (browser), 900000 (device) |
| Prompt | SDK's `console.log` goes to stderr on stdio (`keepStdoutForProtocol()`); URL or code in the tool answer |
| Opener | `open` / `xdg-open` / `rundll32 url.dll,FileProtocolHandler` (`browserCommand()` in `src/browser-login.ts`) |
| Token | Kept server-side per principal in `DeviceLogins`; revoked with `thalovant_revoke_device_login` |
| `thalovant_config_status` | `transport`, `browserLoginAvailable`, `deviceLoginSignedIn` (either sign-in) |
| Parity | capability `browser-login`, required; vectors `test/browser-login-vectors.json` (119 cases, from Python 39e31d8) |
| Reference digests | current `57c7e71f6456`, final candidate `6dfb3bb31ac7` |

## Intercom tools (0.9.0)

| Tool | Route | Scope | Kind |
| --- | --- | --- | --- |
| `thalovant_intercom_list_speakers` | `GET /v1/hubs/{hub_id}/intercom/speakers` | `intercom:read` | read-only |
| `thalovant_intercom_get_announcement` | `GET /v1/hubs/{hub_id}/intercom/announcements/{id}` | `intercom:read` | read-only |
| `thalovant_intercom_cancel_announcement` | `POST /v1/hubs/{hub_id}/intercom/announcements/{id}/cancel` | `intercom:send` | write, idempotent (`destructiveHint: false`); registered unless read-only mode, with or without the announce opt-in |
| `thalovant_intercom_announce` | `POST /v1/hubs/{hub_id}/intercom/announce` | `intercom:send` | write, `destructiveHint: true`; registered only with `THALOVANT_ENABLE_INTERCOM_ANNOUNCE=1` |

| Setting | Value |
| --- | --- |
| `THALOVANT_ENABLE_INTERCOM_ANNOUNCE` | registers the announce tool (default off) |
| `THALOVANT_INTERCOM_ALLOWED_HUBS` | comma-separated hub UUIDs for all four tools; unset = any hub the token reaches; no valid UUID = nothing allowed |
| `THALOVANT_INTERCOM_RATE_NORMAL_PER_MINUTE` / `THALOVANT_INTERCOM_RATE_URGENT_PER_HOUR` | per-principal caps on announce, defaults 20 and 5 (each a whole positive integer: `200oops`, `2.5` or a value below 1 keeps the default; 10 000 ceiling; a refused attempt still counts) |
| `THALOVANT_INTERCOM_AUDIT_HMAC_KEY` | key of the audit digest `textSha256` (HMAC-SHA256); unset = random per process |

- Not a certified safety system. Off by default at every level (hub feature, each speaker's `receive`, this tool).
- Text: the API's rule (NFC, trimmed, 1-280 characters, no `<` `>`, control, text-direction or other format characters, lone surrogates, private use or separators; the two joiners allowed); `lang` a language tag; urgent needs the scope `intercom:urgent` as well as `intercom:send` (refused before the prompt when a sign-in's granted scopes are known and lack it, else by the API's `403 urgent_scope_required`); explicit targets (`speakers` | `rooms` | `groups`, or `allowAll: true`); `repeatIntervalSeconds` needs `repeatTimes`.
- **Confirmation:** urgent and `allowAll` need the person's confirmation through MCP elicitation (`src/intercom-policy.ts` `requireConfirmation`), showing hub, targets, priority and text; refused when the client has no elicitation, the person declines, the client errors, or HTTP runs in JSON-response mode. `confirmUrgent: true` and `allowAll: true` remain as extra checks (the model's own assertions).
- **Hard block:** `thalovant_emit_event`, `thalovant_send_action`, `thalovant_ask`, `thalovant_query` (and `thalovant_send_code`) refuse message types starting `thalovant.intercom.` and `speak` / `ovos.utterance.speak` (`src/bus-guard.ts`), whatever `MCP_TOOL_DENYLIST` says. `thalovant_config_status`: `intercomAnnounceEnabled`, `intercomGuardrails` (no more `intercomGateNote`).
- **Idempotency:** a fresh UUID per call (a caller-supplied key must be a UUID); a replay never speaks again, but only while the API remembers the key (24 h); never retried; a 2xx with no `id`/`status` or a body that is not a JSON object is an uncertain delivery (key shown); after a 502 `hub_unreachable` the error carries `announcement_id` (none: no stored announcement is known): read it before any resend.
- Speakers: `kind`, `can_play` (false = listed, never spoken to), `policy_synced` and `unavailable_reason` (`platform`...) on the list; deliveries carry `detail`; `delivered` is not heard (`delivery_note`); `replayed: true` = the stored answer for the key. Errors with hints: `urgent_scope_required`, `intercom_urgent_busy`, `skill_not_installed`, `not_a_speaker`, `too_many_targets`, `hub_locked`, `impersonation_not_allowed`, `intercom_unavailable`, `intercom_disabled_platform`, `intercom_not_configured`, `managed_client`, `reserved_name`, `not_cancellable` (current status), `hub_unreachable`.
- Output: labels (names, rooms, groups, `acked_by`) cleaned and cut at 80 characters, with a note that they are data (`cleanLabel` in `src/intercom-output.ts`); whitelist; no text.
- Audit (`MCP_AUDIT_LOG`, off by default): `mcp.intercom.announce` (`textLen`, `textSha256` HMAC, `targets`, `priority`, outcome or `refused` + `reason`) and `mcp.intercom.cancel`; never the text, and a write that fails is reported on stderr (`mcp.audit_failed`) without replacing the answer. The confirmation prompt is never written to the `MCP_EVENT_STORE_FILE`. The MCP client that sent it may keep it in its own history, which this server cannot control.
- Dependency: `src/intercom-sdk.ts` calls the routes directly until `@thalovant/sdk` publishes its intercom methods.
- Parity: capability `intercom`, required, against the Python reference digest `69badc4fb072` (`contracts/sdk-parity.json`).

## Chat apps tools (0.7.0)

| Tool | Route | Kind |
| --- | --- | --- |
| `thalovant_list_chat_app_connectors` | `GET /v1/bridges/connectors` | read-only |
| `thalovant_get_bridge_networks` | `GET /v1/bridges/networks` | read-only |
| `thalovant_list_bridges` | `GET /v1/bridges` | read-only |
| `thalovant_get_bridge` | `GET /v1/bridges/{id}` | read-only |
| `thalovant_list_bridge_chats` | `GET /v1/bridges/{id}/chats` | read-only, but `hubs:write` and a paid plan; not in read-only mode |
| `thalovant_pause_bridge` | `PATCH /v1/bridges/{id}` `paused: true` | write |
| `thalovant_resume_bridge` | `PATCH /v1/bridges/{id}` `paused: false` | write |
| `thalovant_update_bridge` | `PATCH /v1/bridges/{id}` | write |
| `thalovant_send_bridge_test_message` | `POST /v1/bridges/{id}/test` | write |
| `thalovant_delete_bridge` | `DELETE /v1/bridges/{id}` | destructive, opt-in |

- No tool creates a bridge or replaces its token or secrets: those take a credential, which no tool accepts. The console does it.
- Status words: `status.summary`, built by `bridgeStatusSummary()` in `src/chat-apps-output.ts` from `status.reason`, `hold` and `status.applied`.
- Never output: `status.message`, `status.operator_reason`, token or secret values.
- Scopes: reads `hubs:read`, except `thalovant_list_bridge_chats` (`hubs:write` and a paid plan: it asks the network); writes `hubs:write` and a paid plan, except pausing and deleting.
- Parity: capability `chat-apps`, required, in `contracts/sdk-parity.json`.

## 0.6.6 dependency patch (published 2026-10-26)

- Runtime dependency fixes: body-parser 2.4.0, Zod 4.6.7, fast-uri 3.1.9. Schema differences and evidence: [AUDIT.md](AUDIT.md).

**Managed hub recovery.** Omit `timeoutMs` on `thalovant_ask` for the usual 30-second wait plus up to 45 seconds once, only if the hub confirms this question is queued. For a strict deadline, pass `timeoutMs` explicitly. No command is resubmitted.
