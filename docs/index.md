# MCP Documentation

- [README](../README.md): installation, configuration, tools and runtime compatibility.
- [Browser Sign-In](../README.md#browser-sign-in): signing a person in through the browser on their own computer over stdio, and why a hosted server uses a device login.
- [Chat Apps](../README.md#chat-apps): the chat app tools, what each bridge's status means, and why tokens stay in the console.
- [Intercom](../README.md#intercom): the speaker, announcement and cancel tools (kind, can_play, policy_synced, replayed, the intercom:urgent scope and the API's problem codes), the opt-in, the person's confirmation for urgent and every-speaker announcements, the hub allowlist and rate cap, the message types the generic runtime tools refuse, and the not-a-safety-system notice.
- [Security policy](../SECURITY.md): reporting vulnerabilities.
- [Changelog](../CHANGELOG.md): release changes.
- [Quick facts](../QUICK_FACTS.md) and [FAQ](../FAQ.md): package facts, tool counts, chat apps and the dependency patch.
- [Audit](../AUDIT.md), [maintenance report](../MAINTENANCE_REPORT.md) and [follow-up](../SUGGESTIONS.md): evidence, boundaries and remaining publication gates.

## Security boundaries (0.11.0)

Caveat first: the two data notes are advice to the model; only the first four rows are enforced, the hub address row by `@thalovant/sdk`. Details and what stays open: [AUDIT.md](../AUDIT.md); what a user notices: [CHANGELOG.md](../CHANGELOG.md), [README "Destructive Tools"](../README.md#destructive-tools) and [README "Text From Other People"](../README.md#text-from-other-people).

| Boundary | Where | What it does |
| --- | --- | --- |
| API origin | `controlApiUrlFor()`, called by `createControlPlane()` and `signInControlPlane()` in `src/index.ts` | Holds every control-plane call, with or without a credential, to the configured origin; refuses an `apiUrl` argument on another origin or scheme before any request. The requests themselves are `ThalovantControlPlane`'s ([thalovant-node-sdk: README]), which never follows a redirect. |
| Destructive switch | `gatedByDestructiveSwitch()`, `DESTRUCTIVE_TOOLS` and `DESTRUCTIVE_SWITCH_EXEMPT`, applied in `registerThalovantTool()` in `src/index.ts` | Registers a tool annotated `destructiveHint: true` only with `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS`: 13 tools. |
| Token introspection | `verifyIntrospectionToken()` in `src/index.ts` | Posts the caller's token with `redirect: "error"`. |
| Hub address (0.11.1) | `ThalovantCleartextRefusedError` of `@thalovant/sdk` 0.13.19 ([thalovant-node-sdk: `src/transport-core.ts`, `authorizedUrl()`]); `explainCleartextRefusal()` in `src/cleartext-refusal.ts`, applied by `withRuntimeClient()` in `src/index.ts` | Refuses `ws://` to a hub that is not on the server's own computer before the access key is put in the URL, and answers with a tool error that names the host and says to use `wss://`. No setting allows it. |
| Data notes | `outsideListing()`, `withContentNote()` and `cleanOutsideText()` in `src/outside-text.ts`; `chatName()` and `CHAT_NAMES_NOTE` in `src/chat-apps-output.ts` | Put `content_note` or `names_note` ahead of text other people wrote and remove invisible characters from listings and names. |

Tests: `test/security-hardening.test.ts`, `test/destructive-switch.test.ts`, `test/outside-text.test.ts`, `test/chat-apps-output.test.ts`, `test/http.test.ts`, `test/cleartext-refusal.test.ts`.

## Browser sign-in tools (0.8.0)

`src/index.ts` registers both tools; `src/browser-login.ts` holds what runs
between them. Over stdio they call `ThalovantControlPlane.interactiveLogin()` of
`@thalovant/sdk` 0.11.0 ([thalovant-node-sdk: README "Sign in"]); over
Streamable HTTP, `beginDeviceLogin()`, exactly as `thalovant_begin_device_login`.

| Tool | stdio | Streamable HTTP |
| --- | --- | --- |
| `thalovant_begin_browser_login` | `interactiveLogin({ method, scopes, deviceName, timeoutMs, signal, openUrl })`, answered once the consent URL or a device code is known | `method: "browser"` refused; `auto` and `device`: `beginDeviceLogin({ scopes, clientName })` |
| `thalovant_poll_browser_login` | reads the sign-in's outcome (no API request) | none to read: HTTP sign-ins are polled with `thalovant_poll_device_login` |

In `src/browser-login.ts`:

- `SignInWatch` learns what the person is shown: the consent URL through the
  SDK's `openUrl` (then opened with `openInBrowser()`), or a device login's code
  through the control plane's `fetch` (`DeviceAuthorization.fromGrant()`); that
  page is not opened.
- `BrowserLogins` keeps each sign-in behind an opaque `loginId` bound to the
  principal (four per principal, 256 per server), hands an approved token to
  the device-login store (`DeviceLogins.approve()` in `src/device-login.ts`)
  at once, and forgets an outcome nobody polled once the wait plus five minutes
  are over.
- `browserCommand()` and `openInBrowser()` open a URL with `open`, `xdg-open`
  or `rundll32 url.dll,FileProtocolHandler`, as one argument, with no stdio.
- `defaultDeviceName()` is `thalovant-mcp on <hostname>`, cut to 120 code points.

`keepStdoutForProtocol()` in `src/index.ts` sends every console method to stderr
on the stdio entry point, since the SDK prints its prompt with `console.log`.
The shared vectors (`test/browser-login-vectors.json`) run in
`test/browser-login-vectors.test.ts`; see the Python reference's porting brief
[thalovant-python-sdk: docs/browser-login-porting.md].

## Chat apps tools (0.7.0)

Each tool calls one `ThalovantControlPlane` method of `@thalovant/sdk` 0.10.0 and
shapes the answer in `src/chat-apps-output.ts`.

| Tool | SDK method | Route | Kind |
| --- | --- | --- | --- |
| `thalovant_list_chat_app_connectors` | `listChatAppConnectors()` | `GET /v1/bridges/connectors` | read-only |
| `thalovant_get_bridge_networks` | `getBridgeNetworks({ hubId })` | `GET /v1/bridges/networks` | read-only |
| `thalovant_list_bridges` | `listBridges({ hubId, ownerId, limit })` | `GET /v1/bridges` | read-only |
| `thalovant_get_bridge` | `getBridge(id)` | `GET /v1/bridges/{id}` | read-only |
| `thalovant_list_bridge_chats` | `listBridgeChats(id)` | `GET /v1/bridges/{id}/chats` | read-only, needs `hubs:write` and a paid plan; not in read-only mode |
| `thalovant_pause_bridge` | `updateBridge(id, { paused: true }, { etag })` | `PATCH /v1/bridges/{id}` | write |
| `thalovant_resume_bridge` | `updateBridge(id, { paused: false }, { etag })` | `PATCH /v1/bridges/{id}` | write |
| `thalovant_update_bridge` | `updateBridge(id, { allowed, requireMention, sessionScope, settings }, { etag })` | `PATCH /v1/bridges/{id}` | write |
| `thalovant_send_bridge_test_message` | `sendBridgeTestMessage(id, chatId)` | `POST /v1/bridges/{id}/test` | write |
| `thalovant_delete_bridge` | `deleteBridge(id)` | `DELETE /v1/bridges/{id}` | destructive, opt-in |

Not exposed, on purpose: `createBridge()`, `replaceBridgeToken()` and
`replaceBridgeSecrets()` take a credential, and no tool of this server takes
one; the person uses the console. `getBridgeAvatar()` answers image bytes a
model has no use for.

In `src/chat-apps-output.ts`:

- `bridgeView()` builds a bridge from the members the API documents, without
  `status.message` and `status.operator_reason`.
- `bridgeStatusSummary()` words `status.reason`, `hold` and `status.applied`.
- `connectorsOutput()`, `networksOutput()` and `chatsOutput()` shape the other
  answers.
- `bridgeErrorHint()` adds a hint by refusal code, naming
  `ThalovantApiError.fields`.
- `secretLookingSettings()` finds settings whose names look like a credential.
  `src/index.ts` registers the tools and refuses those settings before any
  request.
