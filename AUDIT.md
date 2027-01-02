# Audit

## 2027-01-01 - Fixed in 0.11.1: the hub access key could cross the network unencrypted

The WebSocket transport of `@thalovant/sdk` puts the access key in the URL's query. With a `ws://` hub address on another machine it was sent in the clear, and 0.11.0 allowed the SDK that did so (`^0.13.15`; 0.13.15 in the lock file and the image).

Open, first:

- **`thalovant_identity_status` does not warn.** It opens no connection (`src/index.ts`, `withRuntimeClient` without `connect`), so an identity with such an address reads as usable until the first tool that connects. See [SUGGESTIONS.md](SUGGESTIONS.md).
- **The check reads the address, not the route.** `isLoopbackHost` of the SDK (`dist/src/transport-core.js`) accepts `localhost`, `127.0.0.0/8` and `[::1]` and nothing else. A server in a container reaches a hub on its host by another address, which is refused; that is the intended answer, and the only way forward there is `wss://`.
- **0.11.0 stays on npm and GHCR.** `npx @thalovant/mcp-server@0.11.0` resolves the newest 0.13.x and so gets the refusal, with the SDK's own wording; the 0.11.0 image keeps 0.13.15 and still sends the key. Nothing here deprecates it.
- **Not run against a real hub.** The tests use addresses that are never dialled (`.invalid`) and the local Noise hub of the existing suites.

Fixed:

1. **The SDK that sent the key is no longer accepted.** `package.json` requires `@thalovant/sdk` `^0.13.19` and `package-lock.json` holds 0.13.19 (`integrity` as the registry gives it, and as `sha512` of the downloaded tarball gives it). Its `authorizedUrl` (`dist/src/transport-core.js:1337`) throws `ThalovantCleartextRefusedError` before the key is added, from the host name alone.
2. **The refusal says what to do here.** The SDK's message ends with `allowCleartext: true`, an option of a program that uses the SDK. This server passes none (`withRuntimeClient`, `src/index.ts:1634`, the only place a `ThalovantClient` is made) and has no setting for it, so `explainCleartextRefusal` (`src/cleartext-refusal.ts`) answers `Refusing ws:// to <host>: the access key would travel unencrypted.` and then: use a `wss://` address in the identity. The host comes from the error's `host`; the key, port, path, query and `user:password@` are never in it. Tests: `test/cleartext-refusal.test.ts`, 15 cases: the eight tools that connect, over stdio, compared with the whole expected text; the address as `default_master` and as the WSS endpoint; an IPv6 host; `thalovant_identity_status`; the wording; other errors untouched; and the resolved SDK refusing by itself.

No switch, on purpose: the server has none for the other two transports either. The SDK refuses an MQTT broker without TLS (`dist/src/transport-mqtt.js`, "Refusing to connect to an MQTT broker without TLS") and an `http://` hub (`dist/src/transport-core.js:287`), and nothing in `src/` or the environment turns either off.

Checked in the published 0.13.19 tarball (`dist/`), 2027-01-01: `send()` in `dist/src/control.js` is still the one place a control-plane request is made, with the origin check and `redirect: "error"`; `dist/src/question.js` and `dist/src/client.js` still hold the deadline rules of 0.13.15; the dependency list equals 0.13.15's.

## 2027-01-01 - Fixed in 0.11.0: a request sent where a tool argument pointed, destructive tools always on, other people's text unmarked

Open, first:

- **`thalovant_update_bridge` is not behind the destructive switch** (`src/index.ts:4246`). `allowed` replaces the list of chats a bot answers in, so a steered model can add a stranger's chat, and that chat can then talk to the hub. Kept on purpose: choosing chats is what the chat app tools are for, and the switch would take it away by default. What stands in the way is `names_note`, the API's own checks (the hub's owner or a workspace manager, 1 to 50 chats) and the client's approval of the call. See [SUGGESTIONS.md](SUGGESTIONS.md) for a confirmation by the person.
- **`names_note` and `content_note` rely on the client.** They are sentences a model reads, not a boundary: a model may still follow an instruction in a hub's reply or a chat's name. What bounds the damage is which tools are registered.
- **The JWKS fetch trusts the operator's URL** (`getJwks`, `src/index.ts:1894`). `createRemoteJWKSet` of `jose` fetches `MCP_OAUTH_JWKS_URL` as configured, with that library's own redirect handling; it carries no secret, and no tool argument reaches it. Not changed, not tested here.
- **Not marked as data:** the person's own hubs, runtime groups, memory items, analytics, operations, hub skill rows (`changelog` is a publisher's text) and the fields of an API refusal.
- **`THALOVANT_API_URL` and a remote principal.** `configuredControlApiUrl` (`src/index.ts`) reads it for a remote principal only with `THALOVANT_ALLOW_SHARED_CREDENTIALS`; otherwise that principal's API is its `control.apiUrl` or the default. That was so before; the per-call `apiUrl` used to hide it for the public hub tools.

Fixed:

1. **Request forgery from the server.** `createControlPlane` compared the `apiUrl` argument with the configured origin only `if (accessToken || (email && password))`, so `thalovant_list_public_hubs` and `thalovant_get_public_hub` issued `GET <apiUrl>/v1/public/hubs...` to any host and returned a 2xx JSON answer, or the body of a refusal through the error's `fields:`. Now `controlApiUrlFor` (`src/index.ts:1407`) runs on every call, from `createControlPlane` (`src/index.ts:1420`) and `signInControlPlane` (`src/index.ts:1483`): the argument may only repeat the configured origin, and `httpOriginOf` (`src/index.ts:1375`) refuses anything that is not http or https, because two `file:` URLs share the opaque origin `"null"`. Tests: `test/security-hardening.test.ts`, "control-plane API origin without a credential (request forgery)", 17 cases (another loopback server, `169.254.169.254`, an IPv6 metadata address, a look-alike host, userinfo, another scheme or port, `file:`, a redirect); 13 of them fail on 0.10.10, where the refused hosts were really contacted.
2. **The destructive switch covered 4 of 13 destructive tools.** `DESTRUCTIVE_TOOLS` listed the four deletes, and nine tools annotated or behaving as destructive were always registered. `registerThalovantTool` (`src/index.ts:1273`) now leaves out every tool for which `gatedByDestructiveSwitch` (`src/index.ts:342`) is true: a name on `DESTRUCTIVE_TOOLS` (`src/index.ts:258`), or `destructiveHint: true` and not in `DESTRUCTIVE_SWITCH_EXEMPT` (`src/index.ts:286`: the sign-out and the Intercom announce tool, each with its reason). `thalovant_install_hub_skill` and `thalovant_update_hub_skill` are annotated destructive from now on. Tests: `test/destructive-switch.test.ts`, 18 cases: the list in `thalovant_config_status`, the annotations and `tools/list` agree; a call to each of the 13 reaches no API while the switch is off; the switch's accepted values; read-only mode and the tool policy still apply; README, QUICK_FACTS and CHANGELOG quote the counts a real `tools/list` gives (55 and 68).
3. **Text from other tenants, publishers, hubs and chat networks reached the model as plain fields.** `src/outside-text.ts` (`outsideListing`, `withContentNote`, `cleanOutsideText`) puts a `content_note` ahead of public hub listings, marketplace lists, hub replies and hub events, and cleans the listings with `stripUnsafeText` (`src/intercom-output.ts`). `chatName` and `CHAT_NAMES_NOTE` (`src/chat-apps-output.ts:177`) do the same for chat, server and bot names in `bridgeView` and `chatsOutput`, without cutting, since an allowed row's title goes back to the API. Tests: `test/outside-text.test.ts` (6 cases, two over stdio against a loopback API), `test/chat-apps-output.test.ts` ("marks chat, server and bot names as data..."), `test/runtime-noise.test.ts` (a real `thalovant_ask` reply carries the note first).
4. **Token introspection followed redirects.** `verifyIntrospectionToken` (`src/index.ts:1975`) posts the caller's bearer token; `fetch` re-sends a body on 307 and 308. It now passes `redirect: "error"`. Test: `test/http.test.ts`, "does not follow an introspection redirect...", which fails without the change (the second server received the token).

Checked and sound: every control-plane request of `@thalovant/sdk` goes through one `fetch` with `redirect: "error"` and an origin check (`send()` in `dist/src/control.js`; checked on 0.13.15, and read again in the published 0.13.19 for 0.11.1), `src/intercom-sdk.ts` does the same, and a remote principal cannot pass identity file paths (`createRuntimeIdentity`, `src/index.ts`).

## 2027-01-01 - Fixed in 0.10.10: a refused address change had no way forward

The API refuses a new server address for a bridge with stored credentials unless the credentials come with it (422 `bridge_address_needs_secrets`). `thalovant_update_bridge` sends `settings` and never a credential ([src/index.ts](src/index.ts), `secretLookingSettings`), so the call could only fail, and `bridgeErrorHint` ([src/chat-apps-output.ts](src/chat-apps-output.ts)) had no case for the code. It has one now, tested in [test/chat-apps-output.test.ts](test/chat-apps-output.test.ts).

Open, kept on purpose: the address cannot be changed through this server. Taking the credentials here to make it possible would break the rule that no tool takes a secret.

## 2026-12-25 - Fixed in 0.10.9: the credential scan could block the process

`redactUrlCredentials` (`src/url-credentials.ts`) runs on every string of a tool result. Its pattern was tried from each letter of a word, so its time grew with the square of the word's length: 100 strings of 4,095 letters and an `@` took 0.99 s on the laptop, and the event loop did nothing else meanwhile. It now reads the text once (0.4 ms for the same strings). `file:///user@example.com` is a path and is left alone, unless `http:`, `https:`, `ws:`, `wss:`, `ftp:` or `file:` is written in it before the `@`: that may be a second URL right behind the first, so what follows it up to the `@` is cut, also when it is only an odd file name. And a control character before `//user:password@host` no longer hides it. Tests: `test/url-credentials.test.ts`.

The scan now gives the Python SDK's answer for every case in the "Redaction cases" table of its `docs/question-deadlines-porting.md`; `mqtt:/a@b` and `mqtt:///topic@name`, which are paths, were cut before. Differences that stay, because this scan reads free text and Python reads one URL: URLs are found anywhere in the text, `file:///user@example.com` is left alone (Python cuts it), a space ends the credentials, and a backslash always ends the host part.

The deadline rules of the same Python change (one limit for the whole question, one recovery window, a question withdrawn while it waits) are in `@thalovant/sdk`, not here. This server has them from `@thalovant/sdk` 0.13.15 on (0.13.19 is required since 0.11.1).

Open: the whitespace gap below, looked at again and kept. With only the text to go by, `https://user:pass word@host` cannot be told from `https://example.com: write to a@b.c`. Known values are covered another way: the fields that hold a password are redacted by name.

## 2026-12-24 - Fixed in 0.10.8: "sent" on a connection the hub refused

`thalovant_emit_event`, `thalovant_send_action`, `thalovant_send_code` and `thalovant_healthcheck` (`src/index.ts`) answered as soon as this side had finished the handshake. A hub refuses a key it does not accept by closing the link just after that, so the message was lost and reported as sent. `@thalovant/sdk` 0.13.14 makes each send wait for the hub's side; the health check now calls `checkHealth()`. Tests: `test/sent-means-accepted.test.ts`, 12 cases over stdio against a local Noise hub that reads the message before it closes; 9 of them fail with 0.13.13.

Open: `thalovant_ask` and `thalovant_query` on a refused link end in a timeout error rather than the refusal. Over MQTT no refusal can be seen. A refusal later than 750 ms after the handshake is not seen. Not tried against a real hub.

## 2026-12-15: known gap, whitespace inside userinfo

`redactUrlCredentials` scans free text and stops the userinfo at whitespace, so `https:user:pass word@host` keeps `pass word@`, as `https://user:pass word@host` does. Cutting across whitespace would delete prose such as `https: write to a@b.c`. Raised by CodeRabbit on #146; it predates the slashless change and is not changed.

## 2026-12-15 - Hardened: `redactSecrets` looked at key names only

`redactSecrets` (`src/index.ts`) replaced a value when its key looked secret and kept every other string as it was, so a URL with `user:password@` under `hub` or `endpoint` reached tool output, the audit log and API-error fields. No such value was found going through this server. Now every string goes through `redactUrlCredentials` (`src/url-credentials.ts`). Tests: `test/url-credentials.test.ts`, `test/security-hardening.test.ts` ("redaction cuts user:password@ out of URLs under any key").

Open: the `error.message` fallback in `src/index.ts` (several call sites that read `apiErrorText(error, redactSecrets) ?? error.message`) is not redacted; a transport error that quotes a URL with userinfo would pass through. Not fixed here.

## 2026-12-14 - Fixed in 0.10.5: an intercom refusal could echo the announcement

The intercom adapter (`src/intercom-sdk.ts`) passed the whole error body to `ThalovantApiError` as its problem. `apiErrorText` (`src/api-error-output.ts`) hid `input` only in top-level `detail` and `errors` lists, so a text echoed at the top, inside an object `detail` or under `ctx` reached the tool result. `withoutInputOrCtx` now strips both names at any depth first (`test/intercom.test.ts`, "keeps no input and no ctx"). The `@thalovant/sdk` range moved to `^0.13.8`; 0.13.8 still keeps `user:pw@` in a few lenient URL spellings, fixed in 0.13.9 (thalovant-node-sdk #124).

## 2026-11-15 - Fixed in 0.10.1: connector input looser than the API; documented residuals

`connectorsSchema` (`src/index.ts`) allowed 16 ids and `CONNECTOR_ID_PATTERN` (`src/connection-output.ts`) 64 characters; the API allows 8 and 32 (`MAX_CONNECTORS`, `_ID` in `thalovant-api` `app/services/connector_ids.py`). Fixed; `test/connector-connections.test.ts`. Open: duplicate ids are left to the API (`connectors_invalid`, reason `duplicate`); the package depends on `@thalovant/sdk` `^0.11.0`, which resolves 0.11.x only, so it does not take later Node SDK fixes until the range moves (`SUGGESTIONS.md`).

## Intercom, CodeRabbit round 3 on PR 128 (2026-11-12, 0.9.0, unreleased)

Evidence: `npm run typecheck`, `npm run build`, `npm test` (26 files, 723 passed, 13 more than the 710 before: `test/intercom.test.ts` +11, `test/intercom-output.test.ts` +1, `test/intercom-policy.test.ts` +1, plus the extended assertions of existing tests; `npm run test:smoke` 2, `npm run test:http` 12), `npm run test:smoke`, `npm run test:http`; every new test was also run against the previous source and fails there. Fixed (all valid except the one noted as already done):

- **Malformed 2xx answers (`src/intercom-sdk.ts`, `intercomRequestWithHeaders`, `getAnnouncement`, `cancelAnnouncement`, `announce`).** A success whose body was malformed JSON or an array reached `withIntercomHint` as a `ThalovantApiError` with status 200, which supplied neither the idempotency key nor the do-not-resend guidance although the announcement may have been spoken. After a POST it is now a `ThalovantApiUnreachableError` (uncertain outcome); a GET keeps the plain error (safe to repeat). `getAnnouncement` rejects a 2xx without a string `id` and `status` instead of formatting "unknown: no speakers"; `cancelAnnouncement` reports the same as an unknown outcome (the hint says to read it and cancel again). Tests: "treats a success whose body is not a JSON object...", "an answer that is not an announcement", "reports a success without the announcement's id and status..." in `test/intercom.test.ts`.
- **The gate note in read-only mode.** The note and `intercomBypassTools` no longer exist (section J replaced them by the hard refusal in `src/bus-guard.ts` and `intercomGuardrails()`, which report only what is always on), so there is nothing left that names unregistered tools. No change in this round.
- **Cancelled without `hub_confirmed` (`announcementOutput`, `src/intercom-output.ts`).** The answer to a cancel carries `hub_confirmed` (API notes 2), a read of a cancelled announcement may not; "Stopped" is now said only for `true`, and an absent value says it is not known and that the hub may still repeat. `sending` with no results says "delivery results pending". Tests in `test/intercom-output.test.ts` and `test/intercom.test.ts`.
- **Rate-limit values (`positiveInt`, `src/intercom-policy.ts`).** `Number.parseInt("200oops")` was 200 and `"2.5"` was 2, so a typo could raise a cap; the whole value must now be a decimal integer of at least 1 (surrounding white space allowed, 10 000 ceiling), otherwise the default. Test: "accepts only a whole positive decimal integer".
- **Hint wording (`withIntercomHint`, `src/index.ts`).** The busy and `urgent_scope_required` hints said no token was spent; `IntercomRateCap.consume` runs before the request, so this server's own urgent cap counts the attempt (and cancelling does not give it back). The hints now say so; the accounting is unchanged (an alternative is in SUGGESTIONS.md). The 502 hint without `announcement_id` no longer claims a stored failed announcement (the request may never have reached the API; the same key still sends at most once). Every "same key is safe" sentence now carries the 24-hour limit of the API's key store (`CONSOLE_API_NOTES.md` section 3).
- **The text and `MCP_EVENT_STORE_FILE` (`FileEventStore.storeEvent`, `src/index.ts`).** The confirmation prompt (`elicitation/create`, `requireConfirmation` in `src/intercom-policy.ts`) contains `Text: "..."`, and the file-backed event store wrote every server message to disk, so "this server never stores the text" was false in that setup. It is now not written to the file (it stays in the in-memory resumption buffer); README, FAQ, QUICK_FACTS, the tool description and the prompt's own last line say exactly that. Test: `test/http.test.ts`, the confirmation test reads the event-store file.
- **Audit failure after a send (outside the diff; `auditLogBestEffort`, `AUDIT_AFTER_ACTION_TOOLS`, `src/index.ts`).** With an unwritable `MCP_AUDIT_LOG_FILE` the completion record threw after the announcement was spoken, the catch wrote again and threw again, and the generic wrapper audited a third time: the caller got an I/O error instead of the announcement's id or the key (and could send it again). For the announce and cancel tools every audit write is now best effort: a failure goes to stderr as `mcp.audit_failed` (ids only) and never replaces the answer or the error. Open: an audit that must exist before anything is said (SUGGESTIONS.md). Tests: "an audit log that cannot be written".
- Doc fixes: FAQ says which write the platform switch does not turn away (cancel) and that the replay guarantee lasts 24 hours.
- Declined: none. Not verified: against a real API and hub.

## Intercom, final API (2026-11-12, 0.9.0, unreleased)

Driven by the platform security review (`CONSOLE_API_NOTES.md` section 9 of the API notes) and the final API. Evidence: `npm run typecheck`, `npm run build`, `npm test` (26 files, 710 tests passed, 34 more than the 676 before: `test/intercom.test.ts` gained the `final API`, `urgent sends` and `new problem codes` blocks, `test/intercom-output.test.ts` the text-rule and output blocks).

- **`intercom:urgent`, partly checkable.** `grantedScopes()` (`src/index.ts`) reads the scopes a sign-in was granted (`DeviceLogins.approve(principal, api, scopes)`, `src/device-login.ts`; `BrowserLogins` passes the token answer's scopes, `scopesOfToken`, `src/browser-login.ts`) and the announce handler refuses an urgent send without `intercom:urgent` before the confirmation prompt (`test/intercom.test.ts`, "refuses an urgent announcement, before the prompt and any request"). A token in `THALOVANT_API_TOKEN` carries no known scopes, so for it only the API's `403 urgent_scope_required` checks, after the prompt ("leaves the check to the API for a configured token"). Proposed in `SUGGESTIONS.md`.
- **Hints for the new codes** are in `withIntercomHint` (`src/index.ts`) and read members from the problem (`problemMember`, `problemWord`, `problemNames`): cleaned, a word of at most 40 `[A-Za-z0-9_.:-]` characters, at most five names ("keeps a hostile problem member out of the hint"). `owner_locked` and `account_locked` (403) have no hint of their own: they get the generic 403 one and the API's own sentence.
- **The text rule** (`checkAnnouncementText`, `src/intercom-output.ts`) is the API's (`app/schemas/intercom.py`, `clean_announcement_text`): NFC, the API's trim (`apiTrim`, Python's `isspace` set), Cc/Cf/Cs/Co/Zl/Zp and `<` `>` refused except the two joiners. It uses this runtime's Unicode tables and `String.prototype.normalize`, so a character assigned in a newer Unicode than the API's (or this server's) can pass in one and be refused in the other; the API's 422 is the fallback and does not echo the text.
- **`ThalovantApiError` from `@thalovant/sdk` 0.11 has no typed intercom errors** (the SDK with them is not published); the hints are chosen by `error.code` and read the other members from `error.problem`. When the SDK ships, `src/intercom-sdk.ts` can use its typed errors (`SUGGESTIONS.md`).
- Not verified against a real API, hub or MCP client UI: the tests use a loopback fake API built from the producer's notes and the API source.

## Intercom, Amendment 2 (2026-11-12, 0.9.0, unreleased)

Driven by the client-side security review (`/tmp/rt/intercom/SECURITY_REVIEW_CLIENTS.md`, MCP findings H1, M1, M6, M7, lows L1, L7, L10, and the MCP side of H2 and H3) and contract section J. Evidence: `npm run typecheck`, `npm run build`, `npm test` (26 files, 676 tests passed, 92 more than the 584 before; the Intercom ones are `test/intercom.test.ts` 53, `test/intercom-output.test.ts` 12, `test/intercom-policy.test.ts` 14, `test/bus-guard.test.ts` 34, and two in `test/http.test.ts`), `npm run test:smoke` 2, `npm run test:http` 12.

Fixed (each has tests):

- **H1, confirmation gates asserted by the model.** `thalovant_intercom_announce` now asks the person through MCP elicitation for an urgent announcement and for `allowAll` (`requireConfirmation` in `src/intercom-policy.ts`, called at `src/index.ts:3773`), showing hub, targets, priority, repeats and text, and refuses when the client cannot ask, declines, cancels, errors, or the HTTP server is in JSON-response mode (which would hang). `confirmUrgent` and `allowAll` stay as extra checks. `destructiveHint` is `true`. Tests: `test/intercom.test.ts` "Confirmation by the person", `test/http.test.ts` (Streamable HTTP, on the call's own stream; JSON-response mode refuses at once).
- **M1, `thalovant_emit_event` bypass.** `thalovant_emit_event`, `thalovant_send_action`, `thalovant_ask` and `thalovant_query` refuse any message type starting `thalovant.intercom.` and `speak` / `ovos.utterance.speak` (`src/bus-guard.ts`: `refusedBusType`, `guardRuntimeClient`). `thalovant_emit_event` checks its `eventType` before connecting (`src/index.ts:2677`); every runtime client is built through `guardRuntimeClient` (`src/index.ts:1359`), which wraps the transport's `emitBus` and `sendHiveMessage`, so the three tools that name no type are covered too and no frame leaves unguarded (an unguardable transport fails the call). Tests: `test/bus-guard.test.ts` (each tool's SDK call on a real `ThalovantClient` with a stand-in transport, all three protocols constructed, wiring), `test/intercom.test.ts` "Message types the generic runtime tools never send". `intercomGateNote` and the deny-all-four advice are gone.
- **M6, any hub, no rate cap.** `THALOVANT_INTERCOM_ALLOWED_HUBS` applies to the two reads, cancel and announce (`assertIntercomHubAllowed`, `src/intercom-policy.ts`); a per-principal sliding-window cap (`IntercomRateCap`, default 20 normal a minute and 5 urgent an hour, env-configurable) applies to announce, checked before the person is asked and counted only when the announcement goes out. Tests: `test/intercom.test.ts` "Per-principal rate cap", "Hub allowlist"; `test/intercom-policy.test.ts`.
- **M7, unsanitised labels.** Every string of an Intercom answer (names, slug, room, groups, `acked_by`, ids, times, statuses) goes through `cleanLabel` (`src/intercom-output.ts`): control, format (bidi, zero-width), separator and surrogate characters removed, white space collapsed, at most 80 code points; the answers carry a note that they are data. Characters of the API's own words in an Intercom error are cleaned too (`stripUnsafeText`, in `withIntercomHint`). Tests: `test/intercom.test.ts` "Household-supplied labels", `test/intercom-output.test.ts`.
- **H2 (MCP side), nothing could stop a repeating announcement.** `thalovant_intercom_cancel_announcement` (`src/index.ts:3676`, adapter `cancelAnnouncement` in `src/intercom-sdk.ts`), registered whenever read-only mode is off, independent of the announce opt-in; explains 409 `not_cancellable` and an answer that did not arrive; audited as `mcp.intercom.cancel`.
- **H3 (MCP side), idempotency.** A fresh UUID key per call; a caller-supplied key must be a UUID; after a 502 `hub_unreachable` the error carries the problem body's `announcement_id` (`announcementIdFromProblem`, `src/index.ts:547`) and says to read the announcement before any resend, never to retry automatically, and that the same key speaks nothing (`withIntercomHint`, `src/index.ts:566`). The call is still sent once and never retried. Tests: `test/intercom.test.ts` (502 in two body shapes, without an id, fresh keys, non-UUID keys refused).
- **L1, dot segments.** `segment()` in `src/intercom-sdk.ts` refuses empty, `.` and `..` ids; the cancel tool's `announcementId` and every `hubId` must be UUIDs. **L7, dictionary-confirmable hash.** `announcementDigest` (`src/intercom-output.ts`) is an HMAC-SHA256 (`THALOVANT_INTERCOM_AUDIT_HMAC_KEY`, else a random key of the process). **L10, audit off by default.** README, FAQ and QUICK_FACTS now say the record exists when `MCP_AUDIT_LOG` is on. **L3, L5, L6:** the MCP already refused `<` `>` and bidi in the text, kept error bodies free of echoed input (`apiErrorText`), and capped rooms, groups and the key length; unchanged.
- Wording (section J item 7): no "spoken once", no "never listens" (README, FAQ, QUICK_FACTS, CHANGELOG, `.env.example`, tool descriptions).

Known limits, documented, not fixed:

- The confirmation is only as good as the MCP client's elicitation UI: a client that auto-accepts elicitation prompts defeats it. The prompt shows the text to the person (and so to the client); the MCP client already holds the tool call, but a client that logs elicitation prompts would keep it (SUGGESTIONS.md).
- `THALOVANT_INTERCOM_ALLOWED_HUBS` is optional (contract J: unset = any hub the token reaches); the review's "required when the opt-in is on" is a suggestion (SUGGESTIONS.md).
- `guardRuntimeClient` reaches the SDK client's `transport` member, which is private in the SDK's types. The test "fails closed when the transport is not what the guard expects" constructs the real `wss`, `https` and `mqtt` clients, so an SDK upgrade that renames the members fails the build, and the call fails rather than run unguarded.
- The cancel tool and the reads are not rate-capped (they only stop or read). `thalovant_wait_for_event` may listen for any type (it sends nothing).
- Hub-side items of the review (the skill trusting `policies`, the repeat loop re-checking the flag, the API's `managed_client` refusal, the HMAC of `text_sha256`) belong to the skill and API repositories, not here.
- Not verified: against a real API and hub. The cancel route and the `announcement_id` in the 502 body are taken from the contract and the API source (`app/routes/intercom.py`), and the tests use a loopback fake; no real client UI was used to see the prompt (the tests answer it programmatically).

## Intercom (2026-11-11, 0.9.0, unreleased)

- `npm run typecheck`, `npm run build`, `npm test`: 24 files, 584 tests passed (includes `test/intercom.test.ts` and `test/intercom-output.test.ts`, 23 tests); `npm run test:smoke` 2, `npm run test:http` 10.
- Boundary: the announce tool is registered by `intercomAnnounceEnabled()` in `src/index.ts` only; `THALOVANT_MCP_READONLY` drops it even with the opt-in (`test/intercom.test.ts`, "registration").
- Known gap at that date, now closed (see Amendment 2 above): the runtime tools `thalovant_emit_event`, `thalovant_ask`, `thalovant_query` and `thalovant_send_action` could trigger the hub's intercom skill without this opt-in or its checks. They now refuse `thalovant.intercom.*` and speak message types (`src/bus-guard.ts`).
- Fixed after CodeRabbit's review of 5179dbf (each has a test in `test/intercom.test.ts`):
  - `intercomRequest()` in `src/intercom-sdk.ts` read `response.text()` outside the `try` that covers `fetch`, so an answer whose headers arrived and whose body stalled or broke off escaped as a bare error: no unreachable-API guidance and no idempotency key, although the announcement may have been spoken. The body read is now inside the same boundary (explicit cancellation still reads "cancelled").
  - `announce()` accepted an empty 2xx (`{}`) and the handler audited `sent` with no id. It now requires a string `id` and `status` and otherwise raises the unreachable-API error, so the key is shown and the audit entry says `error`.
  - `withIntercomHint()` (`src/index.ts`) dropped the key for a `502` / `hub_unreachable` and for any other 5xx of the announce call; a retry with a new key could announce twice. Both now carry it.
  - An urgent call with `repeatIntervalSeconds` but no `repeatTimes` was accepted and the interval silently dropped; it is now refused before any request.
  - Docs said "the text is never stored" unscoped; they now scope it to the platform and this server (an MCP client may keep the text in its own history), and every denylist example and the `thalovant_config_status` note name all four runtime tools.
- `confirmUrgent` is the caller's own assertion; since Amendment 2 it is only an extra check beside the person's confirmation through elicitation.
- Technical debt: `src/intercom-sdk.ts` duplicates the SDK transport rules until the SDK publishes its intercom methods (SUGGESTIONS.md).
- Privacy: the text never reaches the audit log, an error or an output (`auditArgs()`, `checkAnnouncementText()`, `announcementOutput()`; tested with `MCP_AUDIT_INCLUDE_ARGS` on and off and with a 422 that echoes the text). The text is in memory, in the request to the API, and in the MCP client's own transcript, which this server cannot control.
- Not verified: against a real API and hub. The routes exist only in the contract (`/tmp/rt/intercom/CONTRACT.md`) and in the API branch under development; the tests use a loopback fake.

## Browser sign-in (2026-11-08, 0.8.0, unreleased)

### Test evidence

Run on Node 22.23.1 with the published `@thalovant/sdk` 0.11.0 (tag v0.11.0, the merged thalovant-node-sdk#110), installed by a clean `npm ci` from the committed lock (integrity `sha512-B7nsFEar…bEb6w==`, as the registry gives it). Earlier rounds ran the same suite against the Node SDK's branch heads a7097d2, 4240239 and c438195, packed and installed with `npm install --no-save`.

| Step | Result |
| --- | --- |
| `npm run typecheck`, `npm run build` | passed |
| `npm test` | 561 passed in 22 files (`main` with 0.10.0: 387 in 20) |
| `npm run test:smoke` / `npm run test:http` | 2 / 10 passed |
| `npm audit --audit-level=high` | 0 vulnerabilities |
| `npm pack --dry-run` | 26 files, `dist/browser-login.js` included, no test file |
| `THALOVANT_CONFORMANCE_OUT=contracts/conformance-results.json npm test` | `browser-login-vectors.json` (sha256 `b0c73f80…9e73`, Python 39e31d8): 119 cases, every digest equal to the reference's `contracts/conformance-results.json`; the 98 cases of the first copy record unchanged results; the six other vector files unchanged |
| `check-sdk-parity.py --consumer thalovant-mcp`, Python PR head 39e31d8 (final candidate `6dfb3bb31ac7`) | verified |
| the same, Python `main` 44b6e2b | verified; reports `browser-login` as a capability the reference does not know yet (a rollout state) |
| clean `npm ci` from the committed lock | passes against the published 0.11.0; `npm audit --audit-level=high` 0 vulnerabilities |

- `test/browser-login-vectors.test.ts` runs `sign_ins` and `chooser` through the SDK and through the tools over stdio and records both under the same names; `record()` (`test/conformance-record.ts`) refuses a case recorded twice with different outputs, so the tools produced exactly what the SDK did.
- `test/browser-login.test.ts` "prints the browser prompt on stderr, never on the protocol stream…" and "prints a device login's prompt on stderr too…" drive the built server with raw JSON-RPC lines and parse every stdout line. With `keepStdoutForProtocol()` (`src/index.ts:4002`) made a no-op in `dist/index.js`, both fail; restored, both pass.
- "signs in with a device login exactly as before…" runs `--http` with `DISPLAY` set: `method: "browser"` is refused with no request, `auto` sends only `POST /v1/auth/device/authorize`, and the stand-in openers record nothing.

### Closed (CodeRabbit on #125, second review)

- `timeoutMs` was ignored by the hosted device login: `thalovant_begin_browser_login` over Streamable HTTP called `DeviceLogins.start()` without it, so a sign-in stayed pollable for the code's whole life. Fixed with a deadline in `DeviceLogins` (`timedOut()`), an `expired` answer from `thalovant_poll_device_login` once it passes, and an `expiresIn` that reports it; evidence: "over Streamable HTTP, a timeout…" in `test/browser-login.test.ts`, which fails with the check removed.
- The descriptions promised more than a device login gives, and assumed the server's loopback is the person's. Both are scoped now (see MAINTENANCE_REPORT.md); evidence: "scopes what a browser sign-in promises…".

### Open

- **Release gate, closed 2026-11-08:** `@thalovant/sdk` 0.11.0 is on npm, the lock entry carries its `integrity`, and a clean `npm ci` passes. Still open for the release itself: the tag, the published-artifacts smoke and the docs.thalovant.com pages (RELEASING.md).
- **Design debt, `SignInWatch` (`src/browser-login.ts:152`):** `InteractiveLoginOptions` has no `prompt` (Python's `interactive_login` has none either), so the server learns what was shown from the two places the SDK lets a caller in: the consent URL from `openUrl` (`:173`), and a device login's code from the device authorization answer through the control plane's `fetch` (`:180`), read with `DeviceAuthorization.fromGrant()`. It depends on the SDK passing the consent page to `openUrl` (it does while `openBrowser` is true, which the server never changes) and on the device answer arriving before that page is handed over (it must: the page is in the answer). See SUGGESTIONS.md.
- **Own opener (`browserCommand()`, `src/browser-login.ts:96`):** passing `openUrl` replaces the SDK's opener, which `@thalovant/sdk` does not export, so the server carries a copy of its rule (`open --`, `rundll32 url.dll,FileProtocolHandler`, `xdg-open`; one argument; http(s) without credentials or whitespace). macOS and Windows are checked only through the platform preload (`test/platform-preload.mjs`) and stand-in scripts on Linux.
- **Minor:** a browser sign-in that is approved but never polled is used at once (`BrowserLogins.start`, `:250`, calls the approval hook when the SDK resolves), because its token is already minted; its outcome is forgotten after the wait plus 5 minutes (`OUTCOME_GRACE_MS`, `:71`). Device sign-ins keep their behaviour (approved on the poll).
- **Not run here:** Node 20 and 24 (CI's matrix); a real browser; a real API with thalovant-api #501 deployed.

## CodeRabbit items on merged PRs #29, #30, #82, #117, #120 and #122 (2026-11-07)

Checked against `main` (7a10524). The six review-body items on #29 and #30 still hold as MAINTENANCE_REPORT.md recorded them on 2026-11-03 (all fixed in 084bcd9, #58); the last of them, the two bare calls in "URL-encodes the skill name in the path", went through `callToolSuccessfully` in 767261c (#117).

| PR | Item | Outcome |
| :--- | :--- | :--- |
| #82 | Serialize the shared conformance publication (`test/conformance-record.ts:96-123`, review body) | Fixed later, in 2e161cb (#92): workers only write their own shard (`record()`, named by process and thread), and `mergeShards()` runs once from the Vitest global setup's teardown (`test/conformance-global-setup.ts`) after every worker has finished, so no scan can miss a shard still being written. Nothing else calls it. |
| #117 | Name the report and audit files in the verification scope (`MAINTENANCE_REPORT.md`, review body) | Fixed before the merge, in the PR's third commit (squash 767261c): the line reads "Test, contract and report files only (AUDIT.md, MAINTENANCE_REPORT.md)". |
| #120 | Refresh the `test/runtime-noise.test.ts` evidence digest for `listing` and `runtime` | Fixed before the merge (squash 1bed882): both entries read `edf844cb...`, the file's hash; `check-sdk-parity.py --consumer thalovant-mcp` verifies. |
| #120 | Do not list the 90 s budget under the published 0.7.1 (`CHANGELOG.md`) | Still valid until now: the `v0.7.1` tag peels to fa21749, whose `test/runtime-noise.test.ts` has 30 s, yet the 0.7.1 entry listed the budget. The tag was never moved. The bullet now sits under 0.7.2, the first tag that has it (`git merge-base --is-ancestor 1bed882 v0.7.2`). |
| #122 | Record the merge, tag and artifact checks as pending, then add the evidence (`MAINTENANCE_REPORT.md`) | Fixed before the merge (squash 356ec8f): the entry says they were pending. The evidence was posted on #122 after the release and is now in the 0.7.2 entry of MAINTENANCE_REPORT.md. |

## Store refusals by code (2026-11-07, 0.7.2)

- **Closed:** a 409 `skill_unavailable_unpublished` (thalovant-api#495) or any `skill_unavailable_*` code other than licensing fell through `controlPlaneErrorHint` (`src/index.ts`) to the generic 409 hint, which tells the caller the skill is already installed at that version and to POST a different one: wrong advice for a skill nothing can install. Evidence: the three `skill_unavailable` tests in `test/provisioning.test.ts` assert the new hints and that the version text is absent; `npm test` 386/386, `test:smoke` 2/2, `test:http` 9/9.
- **Open, minor:** `LICENSING_HINT_409` says `thalovant_list_marketplace_skills` reports the refusal per skill; that is true for an admin's token only, as the API leaves unavailable rows out for everyone else. Left as it is; the unpublished hint says it plainly.

## Test port race in the HTTP shutdown tests (2026-11-07)

- **Closed (2026-11-07, Unreleased):** every test in `test/http.test.ts` now starts the server through `startMcpHttpServer()`, which accepts only the server's own health body (`name: "thalovant"`, `transport: "streamable-http"`) from a child that is still running, and starts a child that exited on `EADDRINUSE` again on a fresh port (three tries). Evidence: the new test "moves to a fresh port when another loopback server takes the freed one" hands the helper a port a fake API answering `{ ok: true, path }` already holds; it passes, and the fake sees only `/healthz` probes. With the old rule (any 200 is healthy) put back in a scratch copy, the same test fails (`expected 41361 not to be 41361`): the helper took the fake's port, as CI run 42420904832 did. `npm test` 387/387, `test:http` 10/10, `test:smoke` 2/2. The release workflow's `npm test` runs the same file, so a release run can no longer fail this way. `scripts/bench-http.mjs` keeps its own `freePort()`; it runs alone, not beside other servers.
- **Was open, flaky test:** `freePort()` in `test/http.test.ts` binds port 0, reads the port and closes it before `spawnHttpServer` starts the server on it. Vitest runs files in parallel, and the fake control planes in `test/provisioning.test.ts` and `test/security-hardening.test.ts` also listen on port 0 and answer every path with `{ ok: true, path }`. When one of them takes the freed port first, `waitForHealth` sees a 200 from it and the MCP client talks to the fake API. Evidence: CI run 42420904832 (`main`, cacfb4a, Node 20) failed "closes an active MCP session and exits cleanly on SIGINT" with a `ZodError` naming the unrecognized keys `ok` and `path`; the same tree passed on the pull request and on Node 22 and 24. No product code is involved. See SUGGESTIONS.md.

## 0.7.0 chat apps tools (2026-11-03)

### Test evidence

Run from a clean `npm ci` against the published `@thalovant/sdk` 0.10.0, resolved from the npm registry by the lock.

| Step | Result |
| --- | --- |
| `npm run typecheck` | passed |
| `npm run build` | passed |
| `npm test`, 2 workers | 381 tests passed in 20 files; `main` had 310 in 18 |
| `npm run test:smoke` | 2 passed |
| `npm run test:http` | 9 passed |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Conformance (`THALOVANT_CONFORMANCE_OUT`) | structurally identical to `contracts/conformance-results.json` |

The new tests are in three files:

- [test/chat-apps-output.test.ts](test/chat-apps-output.test.ts) has 42 unit tests.
- [test/chat-apps.test.ts](test/chat-apps.test.ts) has 28 stdio tests against the built server and a loopback API.
- [test/http.test.ts](test/http.test.ts) has one Streamable HTTP test with a principal's own credential.

### Findings

1. **Credential boundary (by design).** No chat app tool takes a token or secret, so `createBridge`, `replaceBridgeToken` and `replaceBridgeSecrets` have no tool. The console does them.
   - Evidence: [test/chat-apps.test.ts](test/chat-apps.test.ts) "takes no token or secret in any chat app tool" (line 212) checks every chat app tool's input properties.
   - `thalovant_update_bridge` refuses a setting whose name looks like a credential, at any depth, before any request ([src/index.ts](src/index.ts) line 3328). The refusal names the setting, never its value: test "refuses an empty change ..." (line 494).
2. **Platform-only status fields are dropped.** An administrator's token receives `status.message` and `status.operator_reason`. `bridgeView()` ([src/chat-apps-output.ts](src/chat-apps-output.ts) line 172) builds the output from the documented members and leaves both out. Test "lists bridges with the status in words, never the platform's message or a credential" (line 320) sends both, plus a stray `token`, and asserts none appears.
3. **Key-name redaction hides non-secret names (tech debt).** `redactSecrets()` ([src/index.ts](src/index.ts) line 917) redacts any member whose name contains `secret` or `token`. That would turn a bridge's `secrets_set` and `token_updated_at`, and a connector's `secrets` list, into `[redacted]`, though they hold names and a time. The chat app views are allowlisted instead, and only `settings` and `operation` go through redaction. A future pass of `redactSecrets()` over a whole view would hide those names again.
4. **`fields` label collision.** `apiErrorText()` ([src/api-error-output.ts](src/api-error-output.ts) line 68) prints the rest of an error body under `fields:`. A refusal's own `fields` list then appears as `fields: {"detail":{..."fields":["homeserver"]}}`. `bridgeErrorHint()` repeats the names in words: test "names the settings a refusal is about, never their values" (line 516). Not changed here, because `api-error-output.ts` is shared `api-errors` evidence; see [SUGGESTIONS.md](SUGGESTIONS.md).
5. **Name heuristic for credential-looking settings.** `isSecretKeyName()` ([src/index.ts](src/index.ts) line 912) reuses `SECRET_KEYS`, so a future setting named, for example, `token_endpoint` or `certificate_url` would be refused locally. Today's connector settings (`homeserver`, `user_id`, `url`, `bot_login`, `client_id`) do not match.
6. **Parity evidence churn.** `src/index.ts` (3,757 lines) is implementation evidence for 13 capabilities besides `chat-apps`, so this change refreshed all 13 hashes without changing their behaviour. The conformance results above are unchanged.
7. **Delete is not idempotent.** `thalovant_delete_bridge` answers the API's 404 on a second call, with the not-visible hint; it is annotated `idempotentHint: false`. It is registered only with `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS`: test "deletes a bridge only when destructive tools are enabled" (line 554).
8. **Listing chats needs a write scope (corrected).** The API serves `GET /v1/bridges/{id}/chats` only to `hubs:write`, the hub's owner or a manager, and a paid owner, because it asks the chat network. The first draft documented it as `hubs:read`. It changes nothing (Telegram is read without acknowledging updates), so `thalovant_list_bridge_chats` keeps `readOnlyHint: true`. `WRITE_SCOPE_READ_TOOLS` in [src/index.ts](src/index.ts) leaves it out of `THALOVANT_MCP_READONLY` mode, whose token would be refused. Tests: "keeps only the chat app reads a hubs:read token can call in read-only mode" and "says which scope each chat app tool needs" in [test/chat-apps.test.ts](test/chat-apps.test.ts).
9. **Release blocker (resolved).** The first drafts asked for `@thalovant/sdk` ^0.9.9, whose published versions have no chat app methods, so hosted CI failed its typecheck. `package.json` and the lock now ask for ^0.10.0, resolved from npm.

## 0.6.6 dependency security audit

### Primary Sources

- [body-parser GHSA-27r3-jxmh-p828](https://github.com/expressjs/body-parser/security/advisories/GHSA-27r3-jxmh-p828): CVE-2026-111181 is fixed in 2.4.0, now locked. Express's declared range accepts it.
- [Zod 4.6.6 release](https://github.com/colinhacks/zod/releases/tag/v4.6.6): fixes bounded array/set/map size validation before element parsing. This patch locks 4.6.7; the MCP SDK declares Zod 4 support. No incompatible transitive override.
- [fast-uri 3.1.9 release](https://github.com/fastify/fast-uri/releases/tag/v3.1.9): fixes scheme/host/path normalization issues. The existing override moves from 3.1.8 to 3.1.9.

No scanner suppression or policy exception is added. Version-floor tests are regression guards, not a substitute for future advisory scans. Zod's fixed early bound check only helps schemas with a declared bound; this change does not claim all unbounded input is safe.

### Compatibility

Compared the public `tools/list` catalogs from the previous 0.6.5 build and the patched build using credential-free local stdio clients. Both list 50 default tools. The five record schemas retain string keys and their prior value types. Zod 4's serializer adds `propertyNames`, inlines repeated records and emits `{}` instead of `true` for passthrough objects. It omits `additionalProperties: false` for stripping objects; runtime parsing still strips unknown keys. UUID schemas now add an RFC version/variant pattern (plus nil/max UUIDs), and memory-list `offset` gains the safe-integer maximum 9007199254740991. Validation errors can use Zod 4 wording.

Regression coverage exercises the actual stdio catalog, invalid slot values and unsafe offsets, plus direct bounded-array early rejection and stripping-map semantics. Existing HTTP authentication, transport, cancellation, runtime and SDK conformance tests remain enabled. No public API endpoints, permissions or legal/mobile release settings change.

### Verification Boundary

Local install/audit reports zero vulnerabilities. Typecheck, build and all 310 tests across 18 files pass with one worker, including the real stdio and HTTP transport suites. Separate stdio smoke (2 tests) and HTTP checks (8 tests) also pass. Hosted checks and release artifact scans remain required. Earlier unrestricted parallel runs hit subprocess deadlines on the shared workstation; no timeout or assertion was weakened.

0.6.6 is prepared, not published. Before production adoption, the existing release workflow must publish matching npm/OCI/registry metadata and pass the published-artifact smoke checks. This source audit is not proof of live rollout or legal clearance.

The source-bound parity gate initially rejected the five record edits. A fresh full 310-test run with `THALOVANT_CONFORMANCE_OUT` generated results structurally identical to `contracts/conformance-results.json`. Only the existing `src/index.ts` evidence hashes were refreshed; accepted reference digests, capability declarations, tests and expected results remain unchanged. The current Python reference's parity checker then verifies the consumer record.

## Test Assertions (2026-11-03)

A provisioning test that only looks up the recorded request passes even when the tool reports an error after making it. In `test/provisioning.test.ts`, a call expected to succeed goes through `callToolSuccessfully`, which asserts `isError` is false; the "URL-encodes the skill name in the path" case now does too. A call expected to fail asserts `isError` is true, and the idempotency-key reuse case now does. The remaining direct `client.callTool` calls without an `isError` check are the `thalovant_config_status` reads, which assert on the text they return, and two pieces of the cancellation tests: the cancelled `thalovant_install_hub_skill` calls, which are asserted to reject, and the stdio-ordering barriers, whose results are not used.

**Managed hub recovery.** The recovery path accepts only a matching request ID with the explicit interim flag. It never sends a second command.
