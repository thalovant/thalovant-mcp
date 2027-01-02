# Follow-up

## Hub address: say in `thalovant_identity_status` that `ws://` will be refused

- **Problem:** since 0.11.1 a `ws://` hub address on another machine is refused by every tool that connects ([AUDIT.md](AUDIT.md), 0.11.1). `thalovant_identity_status` (`src/index.ts`) opens no connection, so it shows such an identity as usable, and the person learns otherwise one call later.
- **Proposal:** add a member to its answer when the WSS endpoint is `ws://` and not loopback, with the sentence of `CLEARTEXT_REFUSED_HINT` (`src/cleartext-refusal.ts`). It needs the SDK's own host check, which is not exported (`isLoopbackHost`, thalovant-node-sdk `src/transport-core.ts`): ask for the export there first, so the two cannot disagree.
- **Impact:** small. Also open for the release: the docs.thalovant.com MCP pages do not mention the refusal yet.

## Chat apps: ask the person before a bot answers in a new chat

- **Problem:** `thalovant_update_bridge` (`src/index.ts`) is not behind `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS`, and `allowed` decides which chats can talk to the hub. Anyone can add a bot to a chat of their own and name it; the row is listed by `thalovant_list_bridge_chats` beside the owner's chats. `names_note` tells the model the name is data, which is advice only ([AUDIT.md](AUDIT.md), 0.11.0, open).
- **Proposal:** when `allowed` would gain a chat id the bridge does not have yet, ask the person through MCP elicitation, showing the chat's id, kind and cleaned name, with `requireConfirmation` of `src/intercom-policy.ts` (already used for urgent announcements); refuse when the client has no elicitation. Removing chats, `requireMention`, `sessionScope` and `settings` need no prompt.
- **Impact:** small (one call and its tests); closes the one write the 0.11.0 switch leaves in reach of a stranger's text, without taking chat setup away by default. Clients without elicitation would need the console to add a chat.

## Destructive switch: let the operator name the tools

- **Problem:** `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS` is all or nothing. Since 0.11.0 an operator who only wants skills installed must also register the four permanent deletes and then deny them with `MCP_TOOL_DENYLIST="thalovant_delete_*"`: two settings for one wish, and a forgotten denylist leaves `thalovant_delete_hub` listed.
- **Proposal:** accept a comma-separated list beside the boolean values, for example `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS="thalovant_install_hub_skill,thalovant_update_hub_skill"` (same patterns as the tool policy, `toolPatternMatches` in `src/index.ts`); `true` keeps meaning all 13.
- **Impact:** small; `destructiveToolsEnabled()` becomes a per-name check in `gatedByDestructiveSwitch`. Existing values keep their meaning.

## Hosted servers: one API origin for principals without credentials

- **Problem:** `configuredControlApiUrl` (`src/index.ts`) gives a remote principal `THALOVANT_API_URL` only with `THALOVANT_ALLOW_SHARED_CREDENTIALS`. A hosted server pointed at a staging API therefore sends a remote principal without a `control.apiUrl` to the production API for public hub listings and device sign-in. Until 0.11.0 a per-call `apiUrl` hid this for the public hub tools.
- **Proposal:** treat `THALOVANT_API_URL` as the server's API for every principal (it is an address, not a credential), keeping tokens and passwords behind `THALOVANT_ALLOW_SHARED_CREDENTIALS`. A principal's own `control.apiUrl` still wins.
- **Impact:** small code change, but it moves where a remote principal's requests go on servers that set the variable without shared credentials; needs the owner's decision and a changelog line.

## Intercom: know the token's scopes, not only a sign-in's

- **Problem:** the `intercom:urgent` check (`grantedScopes`, `src/index.ts`) works only for a token minted by this server's own sign-in; for a token in `THALOVANT_API_TOKEN` the scopes are invisible, so the API's `403 urgent_scope_required` is the only check, after the person was asked to confirm.
- **Proposal:** a read of the token's own scopes (`GET /v1/auth/token` or the existing token listing) once per principal, cached, or an optional `THALOVANT_API_TOKEN_SCOPES` the operator declares.
- **Impact:** low effort; avoids one needless confirmation prompt per refused urgent announcement.

## Intercom: take the SDK's methods and add the list tool (0.9.0)

- **Problem:** `src/intercom-sdk.ts` calls the Intercom routes directly (four functions: speakers, one announcement, announce, cancel) because `@thalovant/sdk` has not published its intercom methods. A second copy of request and error handling is a drift risk. Also, after an unreachable API an agent has no way to find an announcement whose id it never received.
- **Proposal:** when the SDK ships `announce`, `getAnnouncement`, `cancelAnnouncement` and `listIntercomSpeakers`, replace the four functions and delete the fetch code (check the SDK's `announce` sends one request, no retry, and rejects dot-segment ids). Add `thalovant_intercom_list_announcements` (`GET /announcements?limit&cursor`, `intercom:read`, read-only) so the "read it first" advice can be followed without an id.
- **Impact:** small; one file and one read tool (55 -> 56 default tools, 30 -> 31 read-only).

## Intercom: require a hub allowlist when the announce opt-in is on

- **Problem:** the review (M6) asked for `THALOVANT_INTERCOM_ALLOWED_HUBS` to be required when `THALOVANT_ENABLE_INTERCOM_ANNOUNCE` is on and to fail closed when empty. Contract section J keeps it optional (unset = any hub the token reaches), so a token with several hubs (family, rental) can still be steered to another hub by an injected instruction, short of the person's confirmation for urgent and `allowAll`.
- **Proposal:** a stricter mode, for example `THALOVANT_INTERCOM_REQUIRE_HUB_ALLOWLIST=1`, or a startup warning in `thalovant_config_status` when the opt-in is on and the list is unset.
- **Impact:** small; one env switch and one test; a product decision for the contract owner.

## Intercom: show the confirmation text only on request

- **Problem:** the confirmation prompt shows the person the announcement text so they can see what will be said. It goes to the MCP client's UI, which already holds the tool call, but it is one more place the text appears. Over Streamable HTTP the transport also keeps the prompt in its in-memory resumption buffer (up to 200 events per stream, for the life of the process); since this round it is no longer written to the file-backed `MCP_EVENT_STORE_FILE` (`FileEventStore.storeEvent`, `src/index.ts`).
- **Proposal:** keep it (the person cannot judge an announcement without the words); revisit only if a client is found to log elicitation prompts. If the in-memory copy matters, give the in-memory store the same skip.
- **Impact:** none today; noted for the privacy review.

## Intercom: give a refused attempt its rate-cap slot back

- **Problem:** `IntercomRateCap.consume` (`src/intercom-policy.ts`) runs just before the API call, so an attempt the API refuses outright (a `429 intercom_urgent_busy`, a 403 for a missing `intercom:urgent`, a 409) still counts against this server's own cap (5 urgent an hour by default), and cancelling the running announcement does not give it back. After a busy refusal the next urgent attempt can be refused locally for up to an hour. The error hints now say so; the accounting is unchanged.
- **Proposal:** a `release(principal, priority)` on `IntercomRateCap` that removes the most recent timestamp, called only after a definitive no-send refusal (a `ThalovantApiError` with a 4xx status other than 408; never after a 5xx, an unreachable API or a malformed success, which may have been spoken).
- **Impact:** small (one method, one call site, two tests); a product decision, because it makes the cap count announcements rather than attempts, and an agent could then hammer a busy hub (the API's own per-hub limits still apply).

## Intercom: write the audit intent before an announcement goes out

- **Problem:** the audit record of an announcement is written after the API answered. A log that cannot be written no longer hides the answer (`auditLogBestEffort`, `src/index.ts`: stderr `mcp.audit_failed`), but an operator who treats the audit log as mandatory would then have an announcement with no record.
- **Proposal:** an opt-in (for example `THALOVANT_INTERCOM_AUDIT_REQUIRED=1`) that writes an `mcp.intercom.announce_intent` record (ids, digest, targets, priority; no text) before `intercomAnnounce`, and refuses to send when that write fails; the outcome record stays best-effort.
- **Impact:** small; one env switch, one extra line per announcement when on, and two tests; nothing changes for operators who leave the audit log off.

## Give `interactiveLogin()` a structured prompt (Node SDK)

- **Problem:** `InteractiveLoginOptions` has no `prompt`, so a consumer that cannot print (an MCP server over stdio) learns what the person was shown indirectly: `SignInWatch` in `src/browser-login.ts` takes the consent URL from `openUrl` and a device code from the device authorization answer through the control plane's `fetch`, and the stdio entry point has to send `console.log` to stderr.
- **Proposal:** an optional `prompt` on `interactiveLogin()` that receives `{ method: "browser", url }` or `{ method: "device", grant }` and replaces the print, as `browserLogin()`'s and `loginWithBrowser()`'s already do. That is a shape change in the parity reference (Python's `interactive_login` too), so it goes through the contract.
- **Impact:** `SignInWatch` shrinks to a callback, nothing depends on the order of the SDK's calls, and the console redirect becomes a safety net only. Small in the SDKs, contract round needed.

## Export the SDK's browser opener

- **Problem:** passing `openUrl` replaces `@thalovant/sdk`'s own opener, which it does not export, so `browserCommand()` here repeats its rule.
- **Proposal:** export `openExternalUrl()` (or an `openUrl` that observes and then delegates) from `@thalovant/sdk`, and call it from `SignInWatch`.
- **Impact:** one rule for opening a URL. Small.

## After the rollout

- Done 2026-11-08: the lock's SDK entry has the published 0.11.0's `integrity` and the suite passes against it. Left: tag 0.8.0 per RELEASING.md, run the published-artifacts smoke, and update the docs.thalovant.com MCP setup and tool pages.
- Once the Python reference's `main` carries `6dfb3bb31ac7…`: drop the older digests from `reference_digests` in a separate change.

## Split `src/index.ts` by tool family

- **Problem:** `src/index.ts` holds every tool, about 3,800 lines. It is evidence for 13 parity capabilities, so the chat apps change alone refreshed 13 implementation hashes that had nothing to do with chat apps.
- **Proposal:** move each tool family's registrations into its own module, such as `src/tools/chat-apps.ts` and `src/tools/hub-skills.ts`, with shared helpers in one place. Each capability then names only the files that implement it.
- **Impact:** smaller reviews, and parity hashes that change only when that behaviour changes. Medium effort, no behaviour change.

## Print the API's `fields` names on a line of their own

- **Problem:** `apiErrorText()` (`src/api-error-output.ts`) prints every other member of an error body under the label `fields:`. A chat app refusal's own `fields` list then reads as `fields: {"detail":{..."fields":["homeserver"]}}`. Today the names are clear only because the chat app hint repeats them.
- **Proposal:** when `ThalovantApiError.fields` is non-empty, add a line such as `names: homeserver`, and rename the existing label to `body:`. That changes the shared `api-errors` evidence and its stdio assertions, so do it together with the reference.
- **Impact:** clearer errors for every tool that meets a field-level refusal. Small effort.

## Release checks

- Publish 0.7.0 only after `@thalovant/sdk` 0.10.0 is on npm and the lock resolves it. Then run the Published artifacts smoke workflow (npm, OCI, MCP Registry) before any deployment adopts the image.
- Keep bounded inputs bounded: the Zod container fix is not a general memory cap for schemas with no `.max()` constraint. The chat app inputs carry the API's own bounds: `allowed` 1-50 entries, ids of 1-255 characters, `limit` 1-500.

## Let the HTTP server listen on port 0 (optional)

- **Problem:** the port race in `test/http.test.ts` is fixed in the tests (see AUDIT.md): `startMcpHttpServer()` checks the server's own health body and retries on a fresh port after `EADDRINUSE`. The tests still pick a port before the server binds it, so a stolen port costs one extra server start.
- **Proposal:** accept `MCP_HTTP_PORT=0`. `getHttpConfig()` in `src/index.ts` reads it with a minimum of 1 and derives the default public URL and allowed hosts from it, and the startup line names the configured URL, so the server would build those from `httpServer.address()` after binding and print the bound URL; the tests would then read the port from that line.
- **Impact:** no retry at all, and a way to run several servers on one host for local work. Product change, so it waits for a release; small effort.

## Move the `@thalovant/sdk` range past 0.11

- **Problem:** `^0.11.0` resolves 0.11.x only, so the server runs the Node SDK as of 0.11.0 and takes none of 0.12/0.13 (connection kinds, replay, redacted display forms). The create path works because the server sends `connection_type` through `spec`.
- **Proposal:** depend on `@thalovant/sdk` ^0.13.2 once the intercom adapter (`src/intercom-sdk.ts`) is replaced by the SDK methods, as its header says.
- **Impact:** removes a duplicated HTTP adapter and tracks SDK security fixes.

**Managed hub recovery.** Keep the late-answer and cancellation checks when changing request deadlines.
