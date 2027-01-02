# Maintenance Report

## 2027-01-02: the Python reference that refuses a redirect on a session the caller passes in

Why: thalovant-python-sdk#145 refuses a redirect of a hub request on a session the caller supplies as well, and its release waits until every SDK has recorded that reference (`8fffb9096b07`).

Limits first: read, not run. The published `@thalovant/sdk` 0.13.19 package was not opened; its source at tag `v0.13.19` was read.

Changed: `contracts/sdk-parity.json`.

Not changed: any source file, so no evidence digest moved. Checked at `main` 4fe84d9:

- Hub link: `new ThalovantClient(identity, { protocol })` (`src/index.ts`, line 1634) passes no client of its own. In `@thalovant/sdk` 0.13.19 (the lock file's version) the WebSocket is a `ws` socket opened without options, which follows no redirect, and HTTPS polling asks for `redirect: "error"`.
- Account API and sign-in through the SDK (`src/index.ts`, lines 1450 and 1486): the SDK asks for `redirect: "error"` on every request. The one `fetch` this server hands to the SDK, `SignInWatch.fetch` (`src/browser-login.ts`, lines 181 to 183 and 161), passes the SDK's options on unchanged.
- This server's own requests with a token: the intercom calls (`src/intercom-sdk.ts`, line 87) and the OAuth introspection (`src/index.ts`, line 2002) ask for `redirect: "error"`.

Verification: the sha256 of every evidence file was compared with the manifest, all equal. Not run: the parity checker, the build, the tests.

Transparency Report: AI model Claude Fable 5.2 (Claude Code). Actions: read the request paths here and in the SDK, recorded the reference and wrote these notes, at the owner's request. Oversight: reviewed through the pull request.

## 2027-01-01: 0.11.1, the SDK that refuses `ws://` to another machine

Caveats first:

- **A `ws://` hub on another machine stops working.** Every tool that connects answers with a tool error and sends nothing. The way forward is a `wss://` address in the identity; there is no setting, on purpose. `ws://` to `localhost`, `127.0.0.0/8` and `::1` is unchanged.
- **Not published.** 0.11.1 is prepared. The tag `v0.11.1` is the owner's step ([RELEASING.md](RELEASING.md)); the release job then waits for an approval in environment `npm`.
- **The docs.thalovant.com MCP pages do not say this yet.** They are in another repository and not in this pull request. `AGENTS.md` wants them in the same release train: update them before the tag.
- **The lock file was edited by hand**, not by npm: nothing is installed or run on the laptop. The pull request's CI installed from it without a change.
- `thalovant_identity_status` does not warn about such an address ([SUGGESTIONS.md](SUGGESTIONS.md)). The 0.11.0 image keeps the old SDK ([AUDIT.md](AUDIT.md)).

Why: `@thalovant/sdk` 0.13.19 (on npm since 2027-01-02 02:21 UTC) refuses a `ws://` hub address that is not on the same computer, because the access key is in the URL. This server still required `^0.13.15` and its lock file held 0.13.15, so its image, and anyone installing from the lock, kept the version that sends the key in the clear.

Changed:

- `package.json`: `@thalovant/sdk` `^0.13.19`, version 0.11.1. `package-lock.json`: the root's version and range, and the `node_modules/@thalovant/sdk` entry (0.13.19, its tarball URL, its `integrity`). No other entry: the dependency list of 0.13.19 equals 0.13.15's, and the locked versions satisfy it. `server.json` (three places) and the `Dockerfile` label: 0.11.1.
- `src/cleartext-refusal.ts` (new) and one `.catch` in `withRuntimeClient` (`src/index.ts`): the tool error says `Refusing ws:// to <host>: the access key would travel unencrypted.` and then what to do here.
- `test/cleartext-refusal.test.ts` (new), 15 cases.
- `contracts/sdk-parity.json`: the digest of `src/index.ts` in 17 capabilities; `runtime` also binds the two new files, and its reason says how the refusal is answered now.
- `README.md`, `SECURITY.md`, `CHANGELOG.md`, `FAQ.md`, `QUICK_FACTS.md`, `AUDIT.md`, `SUGGESTIONS.md`, `docs/index.md`.

Decisions:

- **No switch for cleartext.** The rule asked for was the one this server has for MQTT. It has no setting there: the SDK refuses a broker without TLS, and an `http://` hub, and nothing in `src/` turns either off. So `allowCleartext` is not passed and not offered.
- **The SDK's message is replaced, not passed on.** It reached the caller as a tool error already, with the host only. But it ends with "or set allowCleartext: true if you trust this network", an option nobody can set through a tool, and a model would pass that advice to the person. The host still comes from the SDK's error.

Verified:

- The `integrity` in the lock equals `dist.integrity` of `https://registry.npmjs.org/@thalovant/sdk/0.13.19`, and the `sha512` of the tarball downloaded from the `resolved` URL.
- In that tarball: `authorizedUrl` refuses before the key is added and names the host only; a refused connect rejects `connect()`, `checkHealth()`, `ask()`, `query()` and `waitForEvent()` with the error itself, at once. `send()` in `dist/src/control.js` is still the one request path, with the origin check and `redirect: "error"`.
- `check-sdk-parity.py --workspace <dir> --consumer thalovant-mcp` against thalovant-python-sdk main (380f3f5): "SDK parity reference and thalovant-mcp acceptance records verified".
- CI on pull request #166, first commit (15433a1): `npm ci` from the edited lock, `npm audit --audit-level=high` (0), typecheck, build, `npm test` (34 files, 895 tests as counted on Node 22, the 15 new ones included) and `npm pack --dry-run` pass on Node 20, 22 and 24; the image builds, once; SDK parity and CodeQL pass.

NOT verified: anything on the laptop beyond reading and hashing (no install, build or test ran there); a real hub; the published-artifacts smoke (needs the release); the docs.thalovant.com pages (not updated).

Review on #166: the tool error and the FAQ named an identity file, a config profile and the environment, but a hosted server can hold a principal's identity inline (`createRuntimeIdentity`, `src/index.ts`); both now say so (CodeRabbit). The CI sentence above said the image was built on three Node versions; it is built once (CodeRabbit). The docs.thalovant.com pages (Codex): not in this repository, listed above as a step before the tag.

Transparency Report: AI model Claude Fable 5.2 (Claude Code). Actions: read the SDK's source and published files, edited the manifest and the lock by hand, wrote the error wording, the test and these notes, refreshed the parity digests. Oversight: reviewed through the pull request.

## 2027-01-01: the Python reference that refuses `ws://` to another machine

Why: thalovant-python-sdk#144 no longer sends the access key over an unencrypted link, and its release waits until every SDK has recorded that reference (`9204bba5f275`).

Changed: `contracts/sdk-parity.json`.

Not changed: any source file. The refusal is made by `@thalovant/sdk`; the lock file holds 0.13.15, which does not have it yet. Move to the release that does once it is out.

Verification: the parity checker passes against that reference. No code changed, so no test was run here.

Transparency Report: AI model Claude Opus 5.6 (Claude Code). Actions: read the code for the same gap and wrote these notes, at the owner's request. Oversight: reviewed through the pull request.

## 2027-01-01: a release waits for an approval

Why: the release job was the only publish job in the organisation without an approval step (security review of 2027-01-01, finding 1). A pushed `v*` tag was enough to publish `@thalovant/mcp-server` to npm, the MCP Registry and GHCR with a valid attestation.

Changed: `.github/workflows/release.yml`: job `publish` runs in environment `npm`. The environment was created the same day: approval by the owner, branch `main` and tags `v*` only (same as the SDK repositories).

To check at the first release: npm accepts the trusted publisher with an environment in the job. If npm refuses, add the environment name `npm` to the trusted publisher of `@thalovant/mcp-server` on npmjs.com.

Verification: the workflow parses (checked on a cluster pod); the environment was read back. Not run: the next release is the real test.

Transparency Report: AI model Claude Fable 5.2 (Claude Code). Actions: added the environment to the job, created the environment, wrote this entry. Oversight: the owner chose "tag rule + your approval" for publishing on 2027-01-01; pull request review.

## 2027-01-01: 0.11.0, the API origin on every call, every destructive tool behind the switch, other people's text marked

Limits first:

- **Breaking.** Nine tools that were always registered now need `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS`: the three hub skill writes, the two runtime group skill writes, `thalovant_update_runtime_group_config` (the merge path too), both release tools and `thalovant_delete_memory_item`. The default list goes from 64 to 55 tools; with the switch it stays 68. That is why this is 0.11.0 and not a patch.
- **Not published.** 0.11.0 is prepared; the tag is a separate step ([RELEASING.md](RELEASING.md)). Actions is switched off in this repository since 2026-12-31, so no CI ran; everything below ran on a laptop. Not run there: `npm ci` (the installed tree of the clone was used, compared with the lockfile entry by entry: no difference), the Docker build, and the clean-install smoke of published artifacts, which needs the release.
- **Still open** ([AUDIT.md](AUDIT.md)): `thalovant_update_bridge` is not behind the switch; the data notes are advice to the model; the JWKS fetch trusts the operator's URL.
- To show that the new origin tests fail on 0.10.10 they were run once against it. Two cases then sent an anonymous `GET /v1/public/hubs` from the laptop to `api.thalovant.com` (over plain HTTP and to port 8443). With the fix those cases send nothing.

Changed:

- `src/index.ts`: `controlApiUrlFor` and `httpOriginOf` (the origin check on every call, in `createControlPlane` and `signInControlPlane`); `gatedByDestructiveSwitch`, a longer `DESTRUCTIVE_TOOLS`, `DESTRUCTIVE_SWITCH_EXEMPT` and the gate in `registerThalovantTool`; `thalovant_install_hub_skill` and `thalovant_update_hub_skill` annotated destructive; `redirect: "error"` in `verifyIntrospectionToken`; the data notes on seven tools; descriptions and the `memory_limit` hint.
- `src/outside-text.ts` (new) and `src/chat-apps-output.ts` (`chatName`, `CHAT_NAMES_NOTE`).
- Tests: `test/destructive-switch.test.ts` and `test/outside-text.test.ts` (new); cases added to `test/security-hardening.test.ts`, `test/http.test.ts`, `test/chat-apps-output.test.ts`, `test/runtime-noise.test.ts`, `test/smoke.test.ts`; `test/provisioning.test.ts`, `test/api-error-vectors.test.ts` and `test/connector-connections.test.ts` set the switch where they exercise a gated tool. The one test that said a public hub call may choose its API now says the operator chooses it.
- `contracts/sdk-parity.json`: 27 digests of 9 evidence files (`src/index.ts`, `src/chat-apps-output.ts` and seven test files). Reasons unchanged.
- Version 0.11.0 in `package.json`, `package-lock.json`, `server.json`, `README.md`, `QUICK_FACTS.md` and the image label of the `Dockerfile`, which still said 0.10.4 (the release workflow sets the label of the published image itself). `README.md`, `SECURITY.md`, `.env.example`, `CHANGELOG.md`, `AUDIT.md`, `FAQ.md`, `QUICK_FACTS.md`, `SUGGESTIONS.md`, `docs/index.md`.

Why: a review of this server found three things. The origin check existed to keep a credential on its API, so it was skipped when there was no credential, and the two tools that need none fetched any URL a tool argument named, from inside the operator's network. The opt-in for destructive tools was a fixed list of four, not extended as tools were added, and `destructiveHint` alone is advice a client may ignore. And text written by other tenants, skill publishers, hubs and strangers in a chat reached the model as plain fields, next to tools that change a person's hubs. While checking every other request, the introspection call turned out to follow redirects with the caller's token in its body.

Decisions, accepted by the owner's session: `thalovant_install_hub_skill` and `thalovant_update_hub_skill` are gated (a catalog install through the hub route would otherwise pass beside the gated runtime group route); `thalovant_update_runtime_group_config` is gated whole; `thalovant_update_bridge` is not gated. No allowlist of extra API origins was added: the operator's configuration is the list.

Verification, on a laptop, Node 22.23.4:

- `npm run typecheck` and `npm run build`: clean.
- `npx vitest run --maxWorkers=4`: 33 files, 880 tests, all pass. It includes `test/smoke.test.ts` and `test/http.test.ts`, so `npm run test:smoke` and `npm run test:http` were not run separately.
- Against 0.10.10's `src/index.ts`: 13 of the 17 new origin cases fail, and the introspection case fails (the second server received the token).
- Tool counts from a real `tools/list` over stdio: 55 by default, 68 with the switch, 30 read-only, 56 with the Intercom opt-in. `test/destructive-switch.test.ts` holds README, QUICK_FACTS and the CHANGELOG section of the current version to the first three.
- Parity: the suite run with `THALOVANT_CONFORMANCE_OUT=contracts/conformance-results.json` left that file unchanged, so no behavior toward the reference moved; `check-sdk-parity.py --workspace <dir> --consumer thalovant-mcp`, as `sdk-parity.yml` runs it, against thalovant-python-sdk main (5050931): "SDK parity reference and thalovant-mcp acceptance records verified". The version bump moved no digest.
- `npm pack --dry-run`: `thalovant-mcp-server-0.11.0.tgz`, 44 files (`dist`, `examples`, `README.md`, `SECURITY.md`, `CHANGELOG.md`, `LICENSE`, `server.json`, `.env.example`, `package.json`). `server.json` validates against its 2025-12-11 schema. `npm audit --audit-level=high`: 0 vulnerabilities.

Transparency Report: AI model Claude Fable 5.2 (`claude-fable-5-2`, Claude Code, as a sub-agent). Actions: read the review's findings, wrote the fixes, the tests and every file named above, chose the tool classification, refreshed the parity digests, ran the checks and wrote this entry. Oversight: reviewed by the root session, which set the task and accepted the three decisions; Codex reviews the pull request; no line-by-line human review.

## 2027-01-01: parity evidence for 0.10.10

Limit first: the release run of tag `v0.10.10` (53154231153) stopped at the parity gate and published nothing. The tag is moved to this commit; no package, image or registry entry ever carried the old one.

Changed: `contracts/sdk-parity.json` only. Pull request 161 changed `src/index.ts`, `src/chat-apps-output.ts` and `test/chat-apps-output.test.ts` (the hint for `bridge_address_needs_secrets`), which are evidence files of 17 capability records, and was merged while Actions was switched off, so the parity check never ran on it. The change adds one case to the error hints and one sentence to a tool description; no capability's behavior toward the reference changed. The 19 digests are refreshed.

Verified: `check-sdk-parity.py --consumer thalovant-mcp` against thalovant-python-sdk main: "acceptance records verified". Tests run in CI on this pull request.

Transparency Report: AI model Claude Fable 5.2 (`claude-fable-5-2`, Claude Code). Actions: refreshed the digests, ran the checker, wrote this entry. Oversight: the owner asked for the release in the session; no line-by-line human review.

## 2026-12-26: Python reference `ebc9e9832711` replaces `526244e701c4`, no change here

Changed: `contracts/sdk-parity.json`. The reviews of thalovant-python-sdk #139 changed its session code before the release, so `526244e701c4` never shipped and its line is replaced. The changes are about a kept session (a sleep while connecting, the wait for an old link to close, a failed reply during a question). A hub connection here lasts as long as one tool call, so there is still nothing to port.

Verification: `scripts/check-sdk-parity.py --consumer thalovant-mcp` of the Python branch at 43f1f4c.

Transparency Report: AI model Claude Opus 5.6 (Claude Code). Actions: replaced the digest, ran the check, wrote this entry. Oversight: task set by the owner; CI; no line-by-line human review.

## 2026-12-26: Python reference `526244e701c4` recorded, no change here

Changed: `contracts/sdk-parity.json`. The reference's sessions now replace their link after a sleep or a change of network (thalovant-python-sdk `docs/follow-the-computer-porting.md`). A hub connection here lasts as long as one tool call, so there is nothing to port.

Verification: the parity check against the Python branch.

Transparency Report: AI model Claude Opus 5.6 (Claude Code). Actions: compared the rule with this repository, the record and this entry. Oversight: task set by the owner; CI; no line-by-line human review.

## 2027-01-01: 0.10.10, a way forward when the API refuses a bridge's new address

Limit: the address of a bridge that has stored credentials cannot be changed through this server; the change is made in the console. Not published: 0.10.10 is prepared, the tag is a separate step ([RELEASING.md](RELEASING.md)), and Actions is switched off in this repository since 2026-12-31, so no CI ran on the pull request.

Changed: `bridgeErrorHint` in `src/chat-apps-output.ts` knows `bridge_address_needs_secrets`; the description of `thalovant_update_bridge` in `src/index.ts` says the address case is refused; `test/chat-apps-output.test.ts`; the version in `package.json`, `package-lock.json`, `server.json`, `README.md`, `QUICK_FACTS.md`; `CHANGELOG.md`.

Why: since the API line of 2027-01-01 ([thalovant-api: docs/chat-bridges.md]) `PATCH /v1/bridges/{id}` changes a server address only with the bridge's credentials sent again, so that stored credentials cannot be pointed at another server. This server never takes a credential, so the tool met a 422 with nothing to suggest.

Verification, on a laptop: `npm ci --ignore-scripts`, `npm run typecheck`, `npm run build`, `npx vitest run` (31 files, 839 tests pass). `npm run test:smoke` and `npm run test:http` were not run.

Transparency Report: AI model Claude Fable 5.2 (`claude-fable-5-2`, Claude Code). Actions: found the refusal while comparing the API's old and new descriptions, wrote the hint, the test and this entry. Oversight: the owner delegated the security release in the session; Codex reviews the pull request; no line-by-line human review.

## 2026-12-25: 0.10.9, review comments left open on merged pull requests

Changed: `src/url-credentials.ts` (the scan is linear; `file:///` paths, paths of schemes that are not web ones (`mqtt:/a@b`), a control character before `//`, a tab after the `@`), `test/url-credentials.test.ts`, the version in every place that names it, CHANGELOG, AUDIT, and dated corrections to the entries below for 2026-12-17 and 2026-12-14. Seven open comments were read against `main`: three are fixed here in the records, one in code, one had been overtaken by the SDK update, one had been fixed before its merge, and one (whitespace inside a password) stays a recorded limit.

Verification: 400,000 generated strings give the same result with the old and the new scan, apart from the three changes listed above. The new cases fail on `main`. Typecheck and `test/url-credentials.test.ts`, `test/security-hardening.test.ts`, `test/api-error-vectors.test.ts` locally, then, on the last version, the full suite (838 tests). The automated review found that the first version of the `file:///` rule let a second URL in the same word keep its credentials (`[a](file:///a),[b](https:user:pw@host)`), which the old scan cut; fixed with tests before the merge. It also found an old SDK range in QUICK_FACTS, corrected.

Parity: records Python reference `6b71813d4c50` (thalovant-python-sdk #135). Its redaction table runs as a test here. Its port and deadline rules are the Node SDK's to carry; nothing in this server does either. It gets them from `@thalovant/sdk` 0.13.15, now the lowest version it accepts.

Transparency Report: AI model Claude Opus 5.6 (Claude Code). Actions: judged the comments, wrote the change, the tests and this entry. Oversight: task set by the owner; CI; no line-by-line human review.

## 2026-12-24: 0.10.8, a tool that says "sent" means the hub holds the session

Changed: `src/index.ts` (`thalovant_healthcheck` calls `checkHealth()`), `@thalovant/sdk` `^0.13.14`, `ws` as a development dependency for the new test, `test/sent-means-accepted.test.ts`, the version in every place that names it, README, FAQ, QUICK_FACTS, CHANGELOG, AUDIT, and `contracts/sdk-parity.json` (reference `afabee10879a`). Why: a refused connection was reported as a sent message.

Verification: the new test fails 9 of 12 cases with 0.13.13 and passes all with the fix; typecheck and build; the full suite in CI.

Transparency Report: AI model Claude Opus 5.6 (Claude Code). Actions: wrote the test, the change and this entry. Oversight: task set by the owner; CI; no line-by-line human review.

## 2026-12-17: records Python reference 3518b4993cd9

Changed: `contracts/sdk-parity.json` only. In the Python SDK a connection attempt no longer holds the session's lock (thalovant-python-sdk #131). This server builds a client per tool call and keeps no session between calls, so it has no redial to block.

Correction, 2026-12-25: it can still block in another way. Calls with the same endpoint and access key take turns: a lease (`withRuntimeLease`, `src/runtime-lease.ts`) is held from before the client is built until it is closed, its connect included. A call that waits behind a connect that hangs fails after 6 seconds with "Runtime identity acquisition deadline expired"; it does not connect and sends nothing.

Verification: `check-sdk-parity.py --workspace` with all eight consumers; CI.

Transparency Report: AI model Claude Sonnet 5.5 (Claude Code). Actions: read the reference change and this SDK's session, appended the digest, this entry. Oversight: task set by the owner; CI; no line-by-line human review.

## 2026-12-17: records Python reference 74308d18b1bf

Changed: `contracts/sdk-parity.json` only. In the Python SDK a question asked while a hub link that was up is down now waits up to 6 s for the link, and is never sent twice (thalovant-python-sdk #130). This server builds a client per tool call and leaves `ask` to `@thalovant/sdk`, which makes the same change in thalovant-node-sdk #129; nothing here resends.

Verification: `check-sdk-parity.py --consumer thalovant-mcp`; CI.

Transparency Report: AI model Claude Sonnet 5.5 (Claude Code). Actions: read how this server calls `ask`, appended the digest, this entry. Oversight: task delegated by the owner; CI; no line-by-line human review.

## 2026-12-16: vite 8.3.7 for CVE-2026-140097

Why: critical advisory against vite 8.3.3, reported by the dependency scan in infra-manifests. Changed: the locked vite only (and its
override where the repository has one). Verification: CI.

Transparency Report: AI model Claude Sonnet 5.5; actions: patch bump of the lockfile, this entry; oversight: no line-by-line review.

## 2026-12-15: records Python reference 1d789d9a59ea

Changed: `contracts/sdk-parity.json` only. Python now also reads `defaultPort` (thalovant-python-sdk #129); this SDK already defaults to 5679 and reads every spelling, so its behavior is unchanged. (It has no identity port.)

Verification: `check-sdk-parity.py --release` over all eight consumers.

Transparency Report: AI model Claude Sonnet 5.5 (Claude Code). Actions: read the port default and aliases in this SDK, appended the digest. Oversight: decision confirmed by the owner; PR review and CI.

## 2026-12-15: records Python reference 1e106dbdbdbb

Changed: `contracts/sdk-parity.json` only (reference digest appended). The Python SDK now removes the password from `https:user:pw@host` (thalovant-python-sdk #128); this SDK's behavior is unchanged and was checked against the same form.

Verification: `check-sdk-parity.py --consumer thalovant-mcp` verifies against the Python branch of #128.

Transparency Report: AI model Claude Sonnet 5.5 (Claude Code). Actions: appended the digest after reading the Python change. Oversight: PR review and CI.


## 2026-12-15 - Release 0.10.6

`package.json`, `package-lock.json`, `server.json` (version and OCI identifier), `QUICK_FACTS.md`, `README.md` and `CHANGELOG.md` move to 0.10.6. The release carries the `redactSecrets` URL-userinfo hardening (#144) and the parity record for Python reference `2638e2de626f` (thalovant-python-sdk 0.14.3). `@thalovant/sdk` stays `^0.13.8`.

Verification: `npm ci`, `npm run typecheck`, `npm run build`, `npm test`, `npm run test:smoke`, `npm run test:http` (results in the pull request); Published artifacts smoke after the tag.

Transparency Report: AI model Claude Sonnet 5.5 (Claude Code). Actions: bumped the aligned version files, ran the release checks. Oversight: none yet; PR review pending, not merged by the agent.

## 2026-12-15 - `redactSecrets` also cuts `user:password@` out of URLs

Changed: `src/url-credentials.ts` (new `redactUrlCredentials`), `src/index.ts` (`redactSecrets` applies it to every string), `test/url-credentials.test.ts` (12 cases, accented user name), `test/security-hardening.test.ts` (a hub URL under `hub` and `endpoint` keys through `thalovant_get_hub`), `CHANGELOG.md`.

Why: checking the other SDKs and this server after the Python `repr()` report (thalovant-python-sdk#127). This server never prints an identity or `default_master`, but its redaction worked by key name only. Not changed: `error.message` as a fallback when `apiErrorText` finds no API error (`src/index.ts`, several call sites) is not passed through `redactSecrets`.

Verification: `npm run typecheck`, `npm run build`, `npx vitest run test/url-credentials.test.ts test/security-hardening.test.ts`; full `npm test` result in the pull request.

Parity: `src/index.ts` and `test/security-hardening.test.ts` are evidence files of 18 capability records in `contracts/sdk-parity.json`; their digests are refreshed after reviewing the change (redaction only) and a full `npm test`, and `check-sdk-parity.py --consumer thalovant-mcp` verifies the records. No reference digest or capability changed.

Transparency Report: AI model Claude Sonnet 5.5 (Claude Code). Actions: read `redactSecrets` and its call sites, wrote the helper, the tests and the notes. Oversight: none yet; PR review pending, not merged by the agent.

## 2026-12-14 - Python 0.14.2 parity round (0.10.5)

Ported thalovant-python-sdk `docs/0.14.2-porting.md` (main `4c1bf61`, digest `1c4d9d53a07d`). Item 3 is this package's own: its intercom adapter (`src/intercom-sdk.ts`) builds `ThalovantApiError` from the body itself, so `withoutInputOrCtx` strips `input` and `ctx` at any depth first. Items 1, 2, 5 and 6 come from `@thalovant/sdk` 0.13.8 (range raised from `^0.13.2`); item 4 already held (the adapter throws `ThalovantApiUnreachableError` with no cause). `test/api-error-vectors.json` re-vendored byte for byte; `contracts/sdk-parity.json` acknowledges the digest with recomputed hashes; conformance re-recorded.

Verification: `npm test` passed 763 of 764 tests; the failure was `test/runtime-cancellation.test.ts` (stdio ownership). That test passed when run alone, and the laptop was under heavy load, which is the likely cause and was not proven. (Corrected 2026-12-25: this entry said that `npm test` passes; the pull request, #143, had the count.) There is a new intercom test whose body repeats the text at the top, in a `detail` object, in an `errors` list and in `ctx`; `check-sdk-parity.py --consumer thalovant-mcp` against python main prints verified. Not verified against a live API.

Transparency Report: AI model Claude Opus 5.5; actions: ported the change, wrote its test, raised the SDK range, updated the parity file and docs; oversight: PR review and CI.

## 2026-11-15 - Validation of the published 0.10.0 and connector limits (0.10.1)

Started `npx @thalovant/mcp-server@0.10.0` over stdio with a dummy `THALOVANT_API_TOKEN` against a local mock, listed the 64 default tools, compared the connector inputs with the API (`app/services/connector_ids.py`: at most 8 ids, `^[a-z][a-z0-9_]{1,31}$`; `policies/connectors.json`: `jellyfin`, `music_assistant`) and exercised `thalovant_create_client_identity`: identity secrets, the bearer token and the raw `initial_identify` never reached the output (`identity` redacted, `client` stripped), bad `connectionType`, empty `name`, `savePath` traversal, a foreign `apiUrl` and an out-of-range `limit` were all refused before a request, destructive tools carry `destructiveHint`. Drift fixed: `connectors` accepted 16 ids of up to 64 characters (API: 8, 32), and two descriptions said `music_assistant` was the only id. `package.json`, `package-lock.json`, `server.json`, `Dockerfile`, `QUICK_FACTS.md` and `README.md` are at 0.10.1; the release is tag-driven (`RELEASING.md`).

Verification: `npm run build`, `npx vitest run` 27 files, 744 tests passed, 0 failed (two assertions and one test are new in `test/connector-connections.test.ts`).

Transparency Report: AI model Claude Sonnet 5.5; actions: ran the published server, compared it with the API source, changed the schema limits, descriptions, tests and docs; oversight: PR review and CI only.

## 2026-11-14 - Connector gateway API (thalovant-api #521), 0.10.0

Home bridges: the `connector` kind and `connectors` on `thalovant_create_client_identity`, a replayed create that returns no identity, `serves` in the output, and readable refusals by code (`src/connection-output.ts`, `connectionProblemHint` in `src/index.ts`), against the pinned `@thalovant/sdk` ^0.11.0. Version 0.10.0 in `package.json`, `package-lock.json`, `server.json`, the Dockerfile label and the README. Tests: `test/connector-connections.test.ts`. `contracts/sdk-parity.json`: `connector-connections` capability and the Python reference digest added, evidence hashes refreshed.

**Transparency Report:** AI model Claude Sonnet 5.5; actions: wrote the code, tests and docs above and ran the suites; oversight: none beyond the agent's own test runs, human review before release.

## 2026-11-12 - CodeRabbit round 3 on PR 128 (Intercom)

Eighteen new inline comments (c46e4d1 and earlier): ten are CodeRabbit's own "thanks, verified" replies in already resolved threads (nothing to do), three are older findings of 5929de4 that are now stale or still open, eight are new. Plus one out-of-diff finding in the review body of 5929de4. Fixed: all valid ones; declined: none (the gate-note one is already obsolete, see AUDIT.md).

**Changes**

- `src/intercom-sdk.ts`: a 2xx POST body that is not a JSON object is an uncertain outcome (`ThalovantApiUnreachableError`), so the announce handler gives the key and the do-not-resend guidance; `getAnnouncement` requires `id` and `status`; `cancelAnnouncement` reports the same as an unknown outcome.
- `src/intercom-output.ts`: "Stopped" only for `hub_confirmed: true`, an unknown message when it is absent; `sending` with no results reads "delivery results pending".
- `src/intercom-policy.ts`: `positiveInt` accepts only a whole decimal integer; the confirmation prompt's last line is exact about storage.
- `src/index.ts`: hints (the local urgent cap counts a refused attempt; the 502 without id; the 24-hour key limit), the tool description's storage sentence, `FileEventStore.storeEvent` skips `elicitation/create`, `auditLogBestEffort` for the announce and cancel tools.
- README, FAQ, QUICK_FACTS, CHANGELOG, AUDIT, SUGGESTIONS (two new proposals: release a refused attempt's rate slot; write the audit intent before sending), `.env.example`.
- Tests: `test/intercom.test.ts` +11 (non-object 2xx, four on reading an announcement that is malformed, cancelled without `hub_confirmed` or pending, a malformed cancel answer, busy counts against the cap, the 24-hour wording, three audit-failure cases; the 502-without-id test extended), `test/intercom-output.test.ts` +1, `test/intercom-policy.test.ts` +1, `test/http.test.ts` asserts the event-store file holds no prompt. Each new test fails on the previous source.
- `contracts/sdk-parity.json`: evidence hashes refreshed for the files this round changed; `reference_digests` untouched (the SDK agent maintains it).

**Verification:** `npm run typecheck`, `npm run build`, `npm test` 723 passed in 26 files (710 before), `npm run test:smoke` 2, `npm run test:http` 12. Not run against a real API or hub.

**Transparency Report**

- AI Model: Claude Sonnet 5.5.
- Actions Taken: read CodeRabbit's comments and the API notes (`CONSOLE_API_NOTES.md` sections 2, 3 and 9, `CONTRACT.md` sections I and J, `SECURITY_REVIEW_CLIENTS.md`), checked each finding against the current code, changed the code, tests and docs above, ran the suites (and the new tests against the previous source), refreshed the parity evidence hashes, committed and answered the review threads.
- Oversight: none beyond the agent's own test runs; a human review of the best-effort audit and the event-store skip is still required before release.

## 2026-11-12: Intercom final API (platform security review)

Aligned the MCP server with the final Intercom API. **Code**: `src/intercom-output.ts` (the API's text rule, speaker `kind`/`can_play`/`policy_synced`, list `policy_synced`/`unavailable_reason`, delivery `detail`, `delivery_note`, `replayed`); `src/intercom-sdk.ts` (`announce` returns `{ result, replayed }` from `Idempotency-Replayed`); `src/index.ts` (hints for `urgent_scope_required`, `intercom_urgent_busy`, `skill_not_installed`, `not_a_speaker`, `too_many_targets`, `hub_locked`, `impersonation_not_allowed`, `intercom_unavailable`, `intercom_disabled_platform`, `intercom_not_configured`, `managed_client`, `reserved_name`, `not_cancellable` with the current status; the `intercom:urgent` check against the granted scopes of a sign-in; `lang` as a language tag; tool descriptions); `src/device-login.ts`, `src/browser-login.ts` (the granted scopes are kept with a sign-in); `src/intercom-policy.ts` (`urgent_scope_missing`). **Parity**: `contracts/sdk-parity.json` records the `intercom` capability (required) with evidence, and acknowledges the Python reference digest `69badc4fb072703e675ce50ae3a09765bf49cbf65efcc2fef5befb46f2b32a8c`.

Verification: `npm run typecheck`, `npm run build` clean; `npm test` 26 files, 710 tests passed (34 new: `test/intercom.test.ts`, `test/intercom-output.test.ts`); `scripts/check-sdk-parity.py --workspace /tmp/ic-work --consumer thalovant-mcp` passes. Not run against a real API or hub.

Transparency Report: AI model Claude Sonnet 5.5; actions: aligned the MCP server with the final Intercom API (code, tests, docs, parity record); oversight: none yet, review pending.

## 2026-11-12 - Intercom Amendment 2 (MCP items of contract section J), 0.9.0, unreleased

Binding input: `/tmp/rt/intercom/CONTRACT.md` section J and the MCP findings of `/tmp/rt/intercom/SECURITY_REVIEW_CLIENTS.md` (H1, M1, M6, M7 and the lows that touch this repository).

**Changes**

- `src/bus-guard.ts` (new): `refusedBusType`, `assertBusTypeAllowed`, `busTypesOfFrame`, `guardRuntimeClient`. `thalovant_emit_event` refuses `thalovant.intercom.*`, `speak` and `ovos.utterance.speak` before connecting; every runtime client is built guarded, so `thalovant_ask`, `thalovant_query`, `thalovant_send_action` and `thalovant_send_code` cannot carry them either.
- `src/intercom-policy.ts` (new): `requireConfirmation` (MCP elicitation, refusing when unsupported, declined, failed or in HTTP JSON-response mode), `IntercomRateCap` and `intercomRateLimits`, `intercomHubAllowlist` and `assertIntercomHubAllowed`, `IntercomRefusal`.
- `src/intercom-output.ts`: `cleanLabel` / `stripUnsafeText` on every label and on the API's words in errors; the household-labels note; `hub_confirmed` and the cancelled wording; the audit digest is an HMAC-SHA256.
- `src/intercom-sdk.ts`: `cancelAnnouncement`, and dot-segment ids refused.
- `src/index.ts`: `thalovant_intercom_announce` (`destructiveHint: true`, confirmation, allowlist, rate cap, UUID-only keys, 502 `announcement_id` guidance, `refused` audit outcomes), new `thalovant_intercom_cancel_announcement`, allowlist on the reads, `thalovant_config_status` reports `intercomGuardrails` instead of `intercomGateNote`.
- Tool counts: 64 default, 30 read-only, 68 destructive, +1 with the Intercom opt-in (`test/provisioning.test.ts`).
- Tests: `test/intercom.test.ts` 53, `test/intercom-output.test.ts` 12, `test/intercom-policy.test.ts` 14, `test/bus-guard.test.ts` 34 (new), `test/http.test.ts` +2 (confirmation over Streamable HTTP, JSON-response mode). The announce tests that send urgent or `allowAll` now answer an elicitation prompt, and the idempotency-key tests use UUIDs.
- README, QUICK_FACTS, FAQ, CHANGELOG, AUDIT, SUGGESTIONS, docs/index.md and `.env.example` follow; wording per section J item 7. `contracts/sdk-parity.json`: evidence hashes of `src/index.ts`, `test/http.test.ts` and `test/provisioning.test.ts` refreshed in the capabilities that cite them; `reference_digests` untouched (the SDK agent supplies the Python digest).

**Verification:** `npm run typecheck`, `npm run build`, `npm test` 676 passed in 26 files (584 before), `npm run test:smoke` 2, `npm run test:http` 12.

**Transparency Report**

- AI Model: Claude Sonnet 5.5.
- Actions Taken: read the contract and the review, designed and wrote the guard, policy and output changes, the cancel tool and their tests, updated the documentation and the parity evidence hashes, and ran the suites.
- Oversight: none beyond the agent's own test runs; a human review of the confirmation wording, the guard's reach into the SDK client's `transport`, and a manual try in a real MCP client UI are still required before release.

## 2026-11-11 - CodeRabbit on 5179dbf (PR 128): Intercom

Seven inline comments and one out-of-diff note, all valid; none declined.

**Changes**

- `src/intercom-sdk.ts`: `response.text()` now sits in the `try` with `fetch`, so a stalled or broken body is an unreachable API (uncertain delivery, key shown), explicit cancellation unchanged; `announce()` requires a string `id` and `status` on a success, else the same unreachable-API error.
- `src/index.ts`: `withIntercomHint()` passes the idempotency key to the `502` / `hub_unreachable` hint and, for the announce call only, to any other 5xx; `repeatIntervalSeconds` without `repeatTimes` is refused before any request; `intercomGateNote` and the tool descriptions say all four runtime tools, and that `confirmUrgent` is the caller's assertion.
- README, FAQ, QUICK_FACTS, CHANGELOG, `.env.example`, AUDIT, SUGGESTIONS: all-four denylist example everywhere, "never stored" scoped to the platform and this server, `confirmUrgent` worded as an assertion.
- `test/intercom.test.ts`: +5 tests (502 and 5xx keys, truncated body, missing id/status in six shapes, interval without count) and the config-status and refusal tests extended; the new tests fail on the previous source.
- `contracts/sdk-parity.json`: the evidence hash of `src/index.ts` refreshed in all 15 capabilities that cite it. `check-sdk-parity.py --consumer thalovant-mcp` reports only the Python reference's unreviewed change (`src/thalovant/control.py`, `src/thalovant/intercom.py`), which is the coordinator's reference-digest step; every evidence hash in the file matches its file on disk.

**Verification:** typecheck, build, `npm test` 584 passed in 24 files, `npm run test:smoke` 2, `npm run test:http` 10.

**Transparency Report**

- AI Model: Claude Sonnet 5.5.
- Actions Taken: read CodeRabbit's review of PR 128, checked each finding against the code, fixed the code and docs above, wrote the tests, and ran them, including against the previous source to confirm the new tests fail without the fix.
- Oversight: none beyond the agent's own test runs; a human review of the error-handling change in `src/intercom-sdk.ts` and the hint wording is still required before release.

## 2026-11-11 - Intercom tools (0.9.0, unreleased)

**Changes**

- New tools `thalovant_intercom_list_speakers`, `thalovant_intercom_get_announcement` and, behind `THALOVANT_ENABLE_INTERCOM_ANNOUNCE`, `thalovant_intercom_announce` (`src/index.ts`, `src/intercom-output.ts`, `src/intercom-sdk.ts`).
- `thalovant_config_status`: `intercomAnnounceEnabled`, `intercomGateNote`. Audit: `mcp.intercom.announce` record and text-free `auditArgs()`.
- Tool counts: 63 default, 30 read-only, 67 destructive, +1 with the Intercom opt-in. Version 0.9.0 in `package.json`, `package-lock.json`, `server.json`, Dockerfile label, README.
- README, QUICK_FACTS, FAQ, CHANGELOG, AUDIT, SUGGESTIONS, docs/index.md, `.env.example` updated. Parity evidence hashes of `src/index.ts` and `test/provisioning.test.ts` refreshed (the Python reference was mid-change locally, so the parity script could not be run to completion).

**Verification:** typecheck, build, `npm test` 579 passed in 24 files.

**Transparency Report**

- AI Model: Claude Sonnet 5.5.
- Actions Taken: designed and wrote the three tools, the adapter, the output module, the tests and the documentation listed above, from the Intercom contract v1.
- Oversight: none yet beyond the agent's own test runs; a human review of the tool descriptions, the denylist guidance and the adapter is required before release.

## 2026-11-08 — CodeRabbit on d591ad3: the server's wait and the API's code

One thread, two points, both right.

**Changes**

- A device login's `timeoutMs` is the server's wait: past it the server stops polling, but the API keeps the code approvable until its own expiry. The `timeoutMs` description and both `expired` answers for a timed-out device login (`thalovant_poll_device_login`, and `thalovant_poll_browser_login` for a device login on stdio) now say that approving the code then signs nothing in here, and ask the model to tell the person not to approve it and to begin a new sign-in (`DEVICE_WAIT_OVER` in `src/index.ts`). The API's own `expired_token` answer keeps its text.
- What a poll answers once the sign-in is forgotten: README, FAQ and CHANGELOG say that `expired` lasts until the code's own expiry over Streamable HTTP and five minutes past the wait over stdio, and that a poll after that answers the tool error naming the sign-in as expired or ended. The behaviour is unchanged; only its description was missing.
- Tests: the stdio and HTTP timeout tests in `test/browser-login.test.ts` check the warning. Hashes refreshed for `src/index.ts` (15 capabilities) and `test/browser-login.test.ts`.

**Verification**

- Clean `npm ci` (published `@thalovant/sdk` 0.11.0), audit 0, typecheck, build, `npm test` 561 passed in 22 files, smoke 2, http 10; conformance re-ran to the committed file; parity verified against Python 39e31d8 and `main`.

## 2026-11-08 — Against the published `@thalovant/sdk` 0.11.0

The lead published `@thalovant/sdk` 0.11.0 (tag v0.11.0, the merged thalovant-node-sdk#110) and asked for #125 to take it from the registry.

**Changes**

- `package-lock.json`: `npm install @thalovant/sdk@^0.11.0` adds the one line that was left out, the entry's `integrity` (`sha512-B7nsFEar…bEb6w==`, the registry's `dist.integrity`). A plain `npm install` had left the lock as it was. `package.json` and every other lock entry are unchanged.
- CHANGELOG: the 0.8.0 entry is dated 2026-11-08 for the tag. AUDIT.md closes the release gate; FAQ.md, QUICK_FACTS.md and SUGGESTIONS.md follow. No source, test or parity evidence file changes, so `contracts/sdk-parity.json` is unchanged and the conformance record re-ran to the same file.

**Verification**

- Clean `npm ci` (published 0.11.0), `npm audit --audit-level=high` (0), `npm run typecheck`, `npm run build`, `npm test` (561 passed, 22 files), `npm run test:smoke` (2), `npm run test:http` (10), `npm pack --dry-run`, Node 22.23.1.
- `THALOVANT_CONFORMANCE_OUT=contracts/conformance-results.json npm test`: the file is unchanged; all 119 browser-login cases equal the Python reference's (39e31d8).
- `check-sdk-parity.py --consumer thalovant-mcp`: verified against Python 39e31d8 and against `main` 44b6e2b.
- No merge, tag or release.

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Installed the published SDK to record its integrity, ran the validation sequence from a clean install, dated the changelog and updated these records, pushed and watched CI.
- **Oversight**: Run by an agent at the lead's request; the lead merges and releases.

## 2026-11-08 — CodeRabbit's second review of #125

Two new threads, both minor, on b8dd5f0.

**Changes**

- `timeoutMs` over Streamable HTTP (thread on QUICK_FACTS.md): it was accepted and ignored there. `DeviceLogins.start()` (`src/device-login.ts`) now takes it as a deadline beside the code's expiry, `DeviceLogins.timedOut()` reads it, and `thalovant_poll_device_login` answers `expired` without another request once it has passed; `expiresIn` in the begin answer is the shorter of the two, on stdio too (`deviceExpiresIn()` in `src/index.ts`). On stdio the SDK's own device timeout (`ThalovantTimeoutError`) now reads as `expired` (`outcomeOf()`, `src/browser-login.ts`) instead of `error`. `thalovant_begin_device_login` takes no timeout, so its sign-ins are unchanged.
- The shared loopback (thread on README.md): the begin tool's description, its `method` description, the device tool's description, README and FAQ say a browser sign-in completes only in a browser that shares the server's `127.0.0.1`, which a stdio server over SSH without port forwarding, or in a container, does not, and to use `method: "device"` there.
- What a device code allows (same thread): the browser path's promise is now scoped to the browser path in both descriptions, README and CHANGELOG, and every device answer (`thalovant_begin_browser_login` on both transports, `thalovant_begin_device_login`) says to show the code only to the person signing in, since whoever approves it signs the server in as their account.
- Tests in `test/browser-login.test.ts`: the deadline in `DeviceLogins`, `outcomeOf()` for the SDK's timeout, a stdio device login and an HTTP one each given 1000 ms (`expiresIn: 1`, then `expired`, and over HTTP no token poll after the deadline), and the descriptions. With the HTTP deadline check taken out of `dist/index.js`, the HTTP test fails.
- `contracts/sdk-parity.json`: hashes refreshed for the changed `src/browser-login.ts`, `src/device-login.ts`, `src/index.ts` and `test/browser-login.test.ts` (20 entries); the `device-login` reason says what changes for a timed device login. Reference digests unchanged.

**Verification**

- SDK packed from a7097d2, installed with `npm install --no-save`. `npm run typecheck`, `npm run build`, `npm test` (561 passed, 22 files), `npm run test:smoke` (2), `npm run test:http` (10), Node 22.23.1. Conformance re-recorded to a scratch file: identical to the committed results.
- `check-sdk-parity.py --consumer thalovant-mcp`: verified against Python 39e31d8 and against `main` 44b6e2b.

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Checked both findings against the code, added the device-login deadline, the consistent `expiresIn` and the timeout mapping, scoped the descriptions and docs, wrote the tests and a mutation check, refreshed the changed files' hashes, answered and resolved the threads.
- **Oversight**: Run by an agent at the lead's request; nothing merged or published.

## 2026-11-08 — Browser sign-in on the final contract; CodeRabbit on #125

The lead declared the producer final (thalovant-python-sdk#113 at 39e31d8) and the Node SDK updated to it (thalovant-node-sdk#110 at a7097d2), and asked for #125 to follow.

**Changes**

- `test/browser-login-vectors.json`: re-vendored byte for byte from Python 39e31d8 (sha256 `b0c73f808c4f26328c27dd4d04eebfbbc3e7c0c81b8d63a666f63737d0259e73`, 119 cases: 21 new in `callbacks`, `config`, `sign_ins` and `chooser`). `test/browser-login-vectors.test.ts` counts 119.
- `thalovant_begin_browser_login` accepts an empty `deviceName`, which sends no name (the consent page shows no hostname, and a device login sends no `client_name`), as the new vectors and the SDK's `deviceName ?? defaultDeviceName()` have it; omitted still means `thalovant-mcp on <hostname>`.
- Wording: the tool descriptions, README and CHANGELOG say that a link or code sent to someone on another computer delivers nothing to the sender.
- `contracts/sdk-parity.json`: the candidate `49744ee385bf…` is replaced by the final `6dfb3bb31ac7590591febef1c4d8372984ca6cdad4700381f869db30c38452df`, beside the current `57c7e71f6456…`. Hashes refreshed only for the files changed: `src/index.ts` (15 capabilities), `test/browser-login-vectors.json` and `test/browser-login-vectors.test.ts` (`browser-login`). `contracts/conformance-results.json` re-recorded.
- CodeRabbit on #125 (556dcec): `rawStdio().answer()` and `onlyProtocol()` in `test/browser-login.test.ts` read only newline-terminated stdout lines, and `onlyProtocol()` requires stdout to end on one; that file's `browser-login` hash was refreshed. The dependency thread (0.11.0 not on npm, no `integrity`) is intentional: answered on the thread and resolved.
- QUICK_FACTS, CHANGELOG, AUDIT and SUGGESTIONS name the final digest and 119 cases.

**Verification**

- Local SDK: `npm run build` and `npm pack` in the Node SDK clone at a7097d2, `npm install --no-save` of the tarball here; `package.json` and the lock left as committed.
- `npm run typecheck`, `npm run build`, `npm test` (557 passed, 22 files), `npm run test:smoke` (2), `npm run test:http` (10), Node 22.23.1.
- Conformance: 119 browser-login case digests equal the reference's; the 98 earlier cases record what they did before; the other vector files are unchanged.
- `check-sdk-parity.py --workspace … --consumer thalovant-mcp`: verified against Python 39e31d8 and against `main` (44b6e2b; `browser-login` reported as not yet known there).
- No merge, tag or release; CI stays red until `@thalovant/sdk` 0.11.0 is on npm.

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Rebuilt and installed the Node SDK at a7097d2, re-vendored the vectors, let the begin tool take an empty device name, reworded three texts, fixed the raw-stdio line reading CodeRabbit found, re-recorded conformance, swapped the candidate digest and refreshed the changed files' hashes, answered and resolved both review threads, and updated these records.
- **Oversight**: Run by an agent at the lead's request; the owner merges after the Node SDK is published and CI passes.

## 2026-11-08 — Browser sign-in (0.8.0, unreleased)

The lead asked for this server to adopt the Node SDK's browser sign-in (thalovant-node-sdk#110, 0.11.0) as a consumer of the cross-SDK `browser-login` capability (Python reference thalovant-python-sdk#113, e3999cb): `interactiveLogin({ method: "auto" })` over stdio, device login exactly as before over the hosted transport, and the prompt kept off the stdio protocol stream.

**Changes**

- `src/browser-login.ts` (new): `SignInWatch`, `BrowserLogins`, `browserCommand()`, `openInBrowser()`, `defaultDeviceName()`, `outcomeOf()`.
- `src/index.ts`: `thalovant_begin_browser_login` and `thalovant_poll_browser_login`; `createServer({ transport })` (the CLI passes `stdio` or `streamable-http`; the default is `streamable-http`); `keepStdoutForProtocol()` on the stdio entry point; `signInControlPlane()` (was `deviceLoginControlPlane()`) takes the watch's `fetch`; `thalovant_config_status` adds `transport` and `browserLoginAvailable`; the device tool's and revoke tool's descriptions, the revoke refusal, the 401 connection hint and the unauthenticated-tool error name the browser sign-in.
- Tests: `test/browser-login-vectors.test.ts`, `test/browser-login.test.ts`, `test/browser-login-harness.ts`, `test/platform-preload.mjs` (test-only `--import` preload setting `process.platform`), `test/browser-login-vectors.json` (vendored byte for byte, sha256 `9058adf2…`); `test/provisioning.test.ts` counts 61 and 65 tools.
- `contracts/sdk-parity.json`: `reference_digests` adds the candidate `49744ee385bf…` beside the current `57c7e71f6456…`; `browser-login` is required, bound to `src/browser-login.ts`, `src/device-login.ts` and `src/index.ts` and to the test files above; the `src/index.ts` hash is refreshed in the 14 capabilities that name it, and `test/provisioning.test.ts` in `control`, because those files changed here. `contracts/conformance-results.json` is the suite's own record.
- `package.json` (0.8.0, `@thalovant/sdk` ^0.11.0), `package-lock.json` (0.8.0; the SDK entry names the registry's 0.11.0 tarball without `integrity`), `server.json`, the `Dockerfile` label, README (Browser Sign-In, tool list, SDK line, counts), CHANGELOG (0.8.0, Unreleased, with the earlier unreleased entries under it), QUICK_FACTS, FAQ, docs/index.md, AGENTS.md (two rules), AUDIT.md, SUGGESTIONS.md.

**Verification**

- Local SDK: `npm run build` and `npm pack` in the Node SDK clone (5f0cc17), then `npm install --no-save thalovant-sdk-0.11.0.tgz` here; `package.json` and the lock were left as committed.
- `npm run typecheck`, `npm run build`, `npm test` (532 passed, 22 files), `npm run test:smoke` (2), `npm run test:http` (10), `npm audit --audit-level=high` (0), `npm pack --dry-run`, Node 22.23.1. Baseline on `main` with 0.10.0: 387 passed in 20 files.
- Conformance: all 98 `browser-login-vectors.json` case digests equal the reference's; parity check verified against the Python PR head and against `main`.
- A clean `npm ci` from the committed lock fails with E404 until `@thalovant/sdk` 0.11.0 is on npm, so CI is red until then.
- No merge, tag or release.

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Read the contract, the Python porting brief and the Node SDK implementation; wrote `src/browser-login.ts`, the two tools and the stdio console redirect in `src/index.ts`, the vector runner and behaviour tests with their harness and platform preload; built and installed the unpublished Node SDK locally; recorded conformance results; updated the parity acceptance (new capability, candidate digest, hashes of the changed files only) and these documents; opened the pull request.
- **Oversight**: Run by an agent at the lead's request. Nothing merged, tagged or published; the pull request waits for `@thalovant/sdk` 0.11.0 on npm and the normal CI gates, and the owner's merge.

## 2026-11-07 — HTTP test port race; CodeRabbit items on #29, #30, #82, #117, #120, #122

The lead asked for every open CodeRabbit item on merged pull requests to be checked against `main` (7a10524), the ones still valid fixed, and the port race recorded at 0.7.2 fixed properly, test-only.

**Changes**

- `test/http.test.ts`: `startMcpHttpServer(envFor, pickPort = freePort)` replaces `freePort()` + `spawnHttpServer()` + `waitForHealth()` in all nine tests. `waitForOwnHealth()` accepts only a 200 whose body has `name: "thalovant"` and `transport: "streamable-http"`, from a child that has not exited, and waits 100 ms between every probe (the old loop retried a non-200 at once). A child that exits on `EADDRINUSE` is replaced on a fresh port, up to three tries; any other exit, or no healthy answer within 10 s, fails with the child's stderr. Tests whose environment names the port (JWT and introspection audiences) build it per port through `envFor`.
- A new test, "moves to a fresh port when another loopback server takes the freed one": a fake API answering `{ ok: true, path }` holds the first port handed out; the session must land on another one, and the fake must see nothing but `/healthz`.
- `contracts/sdk-parity.json`: the `test/http.test.ts` evidence hash (identity, chat-apps) is refreshed. Its assertions are unchanged; the new test asserts only the startup.
- CHANGELOG: an Unreleased entry; the 0.7.1 entry's bullet for the 90 s budget of `test/runtime-noise.test.ts` moves to 0.7.2, since the `v0.7.1` tag (fa21749) has 30 s and 1bed882 is first in `v0.7.2` (CodeRabbit on #120).
- AUDIT.md closes the port race and lists the four CodeRabbit items; SUGGESTIONS.md keeps the server-side alternative (`MCP_HTTP_PORT=0`) as optional; FAQ.md answers the failure a contributor would see; the 0.7.2 entry below gets its release evidence (CodeRabbit on #122).
- No version change and no release: nothing in `dist/` changes; the corrected CHANGELOG ships with the next release.

**CodeRabbit items**

| PR | Item | Outcome |
| :--- | :--- | :--- |
| #29, #30 | Six review-body items (see 2026-11-03 below) | Still hold on 7a10524; the last two calls were fixed in 767261c (#117) |
| #82 | Serialize the shared conformance publication | Fixed in 2e161cb (#92): one merge in the global teardown |
| #117 | Verification scope should name the report files | Fixed before its merge (767261c) |
| #120 | `test/runtime-noise.test.ts` evidence digest stale | Fixed before its merge (1bed882); the parity check verifies |
| #120 | 0.7.1 entry lists a change the `v0.7.1` tag lacks | Fixed here |
| #122 | Post-merge steps written as done | Fixed before its merge (356ec8f); evidence added here |

**Verification**

- `npm ci`, `npm run typecheck`, `npm run build`, `npm test` (387 passed, 20 files), `npm run test:smoke` (2 passed), `npm run test:http` (10 passed), Node 22.23.1.
- The new test fails with the old readiness rule put back in a scratch copy (`expected 41361 not to be 41361`), and passes with the fix.
- `thalovant-python-sdk/scripts/check-sdk-parity.py --workspace <ws> --consumer thalovant-mcp` against a fresh clone of the Python SDK's `main` (bd4061f): verified.

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Read each CodeRabbit comment and the current code; wrote the startup helper, its regression test and these notes; refreshed one parity hash; opened the pull request and answered each thread.
- **Oversight**: Run by an agent on the lead's request; the pull request goes through the normal CI gates before its merge.

## 2026-11-07 — Release 0.7.2

The owner asked for the merged `skill_unavailable_unpublished` hint (#121) to be published. Nothing else was unreleased since v0.7.1, and the change is a hint text for one more refusal code with no schema or behaviour change, so this is a patch release.

**Changes**

- `package.json`, `package-lock.json`, `server.json` (top-level version, npm package version, OCI identifier), the OCI label in `Dockerfile`, the README's SDK requirement line and QUICK_FACTS move to 0.7.2. The CHANGELOG's Unreleased entry becomes 0.7.2, dated 2026-11-07.
- AUDIT.md and SUGGESTIONS.md record a port race in `test/http.test.ts` (`freePort()` frees a port before the server takes it), which failed the Node 20 job on `main` for cacfb4a (CI run 42420904832) while the pull request and Node 22 and 24 passed. Test-only; not changed here.
- `@thalovant/sdk` stays at ^0.10.0 (the lock resolves 0.10.0, npm's latest). No source or parity evidence file changes, so `contracts/sdk-parity.json` is unchanged.

**Verification**

- `npm ci`, `npm audit --audit-level=high` (0 vulnerabilities), `npm run typecheck`, `npm run build`, `npm test`, `npm run test:smoke`, `npm run test:http`, Node 22.23.1: all pass (386 tests in 20 files, smoke 2, http 9). `package.json`, both lockfile entries and the three `server.json` fields read 0.7.2.
- Pending at the time of writing, and recorded on pull request #122 once done: the merge, the `v0.7.2` tag on the merge commit, which runs the Release workflow (npm through trusted publishing, GHCR, MCP Registry, GitHub release), and the published-artifacts smoke for 0.7.2.
- Done after the merge (added 2026-11-07, from the evidence on #122): squash-merged as 356ec8f with CI and SDK parity green on it; the annotated tag `v0.7.2` on 356ec8f ran the Release workflow (parity, npm, GHCR, both transport smokes, MCP Registry, GitHub release with the tarball and CycloneDX SBOM), which passed; npm `@thalovant/mcp-server@0.7.2` is `latest`; the MCP Registry lists 0.7.2 as latest; the published-artifacts smoke for 0.7.2 passed (npm stdio, OCI Streamable HTTP, clean PID 1 shutdown, registry metadata).

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Bumped the aligned version files, dated the changelog entry, recorded the test port race, ran the validation sequence and opened the version pull request. The merge, the tag and the checks of npm, GHCR, the MCP Registry and the GitHub release come after this file was written; their results are on pull request #122.
- **Oversight**: Run by an agent on the repository owner's request to publish the open fixes (2026-11-08Z); the pull request goes through the normal CI gates and the CodeRabbit review before its merge.

## 2026-11-07 — Hint for a skill with no published release (0.7.2)

thalovant-api#495 (`fix/catalog-unpublished-skills`, `.changes/api-impact-catalog-unpublished-skills.yaml`) adds `unpublished` beside `licensing` as a reason the store refuses a skill, and answers an install or attach of one with 409 `skill_unavailable_unpublished` (`reason: unpublished`, a plain `detail` sentence) before any paid-plan 402. Its declaration owes this server a hint: `controlPlaneErrorHint` gave the new code the generic 409 text, which talks about a version already installed.

**Changes**

- `controlPlaneErrorHint` (`src/index.ts`) answers 409 `skill_unavailable_unpublished` with `UNPUBLISHED_HINT_409`: the skill cannot be installed because no release has been published; no plan, scope, version or retry changes that; nothing to buy; a non-admin token does not see it in `thalovant_list_marketplace_skills`; `thalovant_list_runtime_group_marketplace` lists it only for a group that already has it, with `unavailable_reason`, and `installable` and `purchase_required` false. Any other `skill_unavailable_*` code gets `SKILL_UNAVAILABLE_HINT_409`, the refusal in general terms, so a reason the API adds later never reads as a version clash. The licensing hint is unchanged.
- `thalovant_list_runtime_group_marketplace`'s description names `unavailable_reason`.
- Three tests in `test/provisioning.test.ts` ("control-plane error guidance") send the API's real problem body (`detail`, `code`, `reason` at the root) through the fake control plane: a hub install and a runtime-group install refused as unpublished, and an unknown `skill_unavailable_embargoed`.
- README (install paragraph, Tool Errors, the marketplace paragraph), CHANGELOG (an Unreleased entry), QUICK_FACTS. The parity evidence hashes of `src/index.ts` and `test/provisioning.test.ts` are refreshed.
- No version change: a version without its release breaks the infra contracts, so `package.json`, `package-lock.json`, `server.json` and the OCI label stay at 0.7.1, and the release is the owner's.

**Verification**

- `npm ci`, `npm run typecheck`, `npm run build`, `npm test` (386 passed, 20 files), `npm run test:smoke` (2 passed), `npm run test:http` (9 passed).
- `thalovant-python-sdk/scripts/check-sdk-parity.py --workspace <ws> --consumer thalovant-mcp` against a fresh clone of the Python SDK's `main` (ac5be33): verified.

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Read thalovant-api#495's diff and impact declaration; wrote the two hints, the description clause, the three tests and these notes; refreshed the two parity hashes; opened the pull request.
- **Oversight**: Run by an agent on the repository owner's request; the pull request goes through the normal CI gates, and its merge and any release wait for the owner.

## 2026-11-06 — Refusal hints: the store's licensing refusal and the memory limit (0.7.1)

thalovant-api's launch data-protection declaration (`.changes/api-impact-launch-data-protection.yaml`, 2026-09-28) asked this server to map `skill_unavailable_licensing` on the skill-install tools, and its launch catalogue declaration asked the plan-limit hints to know the `memory_limit` code. Neither had been done: a licensing refusal got the hint about a version already installed, and the memory tools did not go through `callControlPlane` at all, so a `memory_limit` carried no hint.

**Changes**

- `controlPlaneErrorHint` answers a 409 whose code is `skill_unavailable_licensing` with its own hint (what the refusal means, that nothing the caller changes lifts it, which skills still install, where `thalovant_list_marketplace_skills` announces it), before the profile-specific 409 texts.
- A `memoryWrite` profile: `thalovant_create_memory_item` and `thalovant_update_memory_item` now run through `callControlPlane`, and the profile adds a hint for 409 `memory_limit` alone. Every other status keeps the SDK's message, because the hub-centric 403 and 402 texts would misdescribe the memory routes.
- Two tests in `test/provisioning.test.ts` ("control-plane error guidance") drive both refusals through the fake control plane and check the hint, the code in parentheses and, for the licensing case, that the version hint is gone.
- README (install paragraph, Tool Errors), CHANGELOG (0.7.1; 0.7.0 dated, it is on npm), QUICK_FACTS, `package.json`, `package-lock.json`, `server.json` and the OCI label move to 0.7.1 together. The hub and marketplace outputs already pass `listing_review_status`, `unavailable_reason` and `installable` through unchanged, so nothing else from those declarations was owed here.

**Verification**

- `npm ci` (which also replaced a stale local `node_modules` that still held an older `@thalovant/sdk`), `npm run typecheck`, `npm run build`, `npm test` (the stdio tests run the built `dist/index.js`, so the build comes first).
- The reference's `scripts/check-sdk-parity.py --workspace` passes with the refreshed evidence hashes of `src/index.ts` and `test/provisioning.test.ts`.

**Release date and the real-transport test's budget (2026-11-06, later).** The 0.7.1 entry is dated for its tag. On the merge of #119, the Node 20 job on `main` timed out in `test/runtime-noise.test.ts` (30 s); the same tree had passed that test on the pull request and on Node 22 and 24, and the rerun passed. The same timeout failed `main` on 2026-11-03, on #118's merge. The test opens eight HTTPS sessions against a local hub, each with a Noise handshake over a polled connection, and takes about 22 s on a workstation, so 30 s left a shared runner almost nothing. Its budget is now 90 s; every call keeps its own `timeoutMs` and no assertion changes.

### Transparency Report

- **AI Model**: Claude Fable 5.1.
- **Actions Taken**: Audited every SDK and the MCP against thalovant-api's impact declarations; found these two deferred items; wrote the hints, the profile, the tests and these notes; refreshed the parity evidence hashes; opened the pull request.
- **Oversight**: Run by an agent on the repository owner's request to bring the SDKs and MCP up to date with the platform's features; the pull request goes through the normal CI gates, and its merge and the 0.7.1 tag wait for the owner. The budget change was measured on the workstation (22.5 s for the test) and read from the two timed-out jobs' logs; the calls' own timeouts were left alone because shortening the asks' `timeoutMs` to 1 s made the test itself time out, which says the time goes to the sessions, not to idle waits.

## 2026-11-03 — CodeRabbit review-body items (#29, #30)

CodeRabbit's review bodies on #29 and #30 carried six "Nitpick comments", which are not threads and were never answered. Each was checked against `main` (ceb6581). All six were already fixed in 084bcd9 (#58); each old PR has a comment listing its items.

| PR | Item | Outcome |
| :--- | :--- | :--- |
| #29 | Document the restart `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS` needs | Already fixed in 084bcd9 (#58): README "Destructive Tools" |
| #29 | Unguarded `JSON.parse` in the fake control plane | Already fixed in 084bcd9 (#58): a malformed body answers 400 |
| #29 | Two copies of the fake control-plane helper | Already fixed in 084bcd9 (#58): `startFailingControlPlane` delegates to `startFakeControlPlane`, which calls `closeAllConnections()` |
| #29 | Tool calls that never assert `isError` | Already fixed in 084bcd9 (#58) via `callToolSuccessfully`; the two calls a later test added ("URL-encodes the skill name in the path") now use it too, and the idempotency-key reuse case asserts its error (CodeRabbit on this PR) |
| #30 | Positive `savePath` test | Already fixed in 084bcd9 (#58): `my-hub.json` lands in the identity directory with mode 0600 |
| #30 | List every added redaction key | Already fixed in 084bcd9 (#58): CHANGELOG 0.1.x entry names all ten |

Verification: `npm ci`, typecheck, build and the full test suite pass; the reference's `check-sdk-parity.py --consumer thalovant-mcp` passes with the refreshed `test/provisioning.test.ts` hash. Test, contract and report files only (AUDIT.md, MAINTENANCE_REPORT.md); no release.

### Transparency Report

- **AI Model**: Claude Opus 5.5.
- **Actions Taken**: Read each review-body item against current code and tests; made two test calls assert success; refreshed that file's parity evidence hash; wrote this entry and the AUDIT note; commented on #29 and #30.
- **Oversight**: Run by an agent on the repository owner's request to handle every CodeRabbit item on merged PRs; the pull request goes through the normal CI gates, and its merge waits for the lead's go.

## 2026-11-03: chat apps tools (0.7.0)

**Changes**

- **New tools.** Nine chat app tools are registered by default:
  - read-only: `thalovant_list_chat_app_connectors`, `thalovant_get_bridge_networks`, `thalovant_list_bridges`, `thalovant_get_bridge`, `thalovant_list_bridge_chats`;
  - write: `thalovant_pause_bridge`, `thalovant_resume_bridge`, `thalovant_update_bridge`, `thalovant_send_bridge_test_message`.
- **Delete.** `thalovant_delete_bridge` is opt-in with the other destructive tools.
- **Presentation.** The new `src/chat-apps-output.ts` holds the status in words, the allowlisted views and the hints by refusal code.
- **Metadata.** The version moves to 0.7.0 in `package.json`, `package-lock.json`, `server.json`, the Dockerfile label, the README and the CHANGELOG. The CHANGELOG now dates the published 0.6.6.
- **Parity.** `contracts/sdk-parity.json` declares `chat-apps` as required. It refreshes the evidence hashes of `src/index.ts`, `test/http.test.ts` and `test/provisioning.test.ts`.

**Rationale**

- Creating a bridge and replacing its token or secrets need a credential, and this server never takes a credential through tool arguments, so those stay in the console.
- Deleting follows the existing pattern for hubs, runtime groups and clients: registered only when the operator sets `THALOVANT_ENABLE_DESTRUCTIVE_TOOLS`.
- Outputs are built from the members the API documents, so the platform-only `status.message` and `status.operator_reason` never reach a model.
- `thalovant_list_bridge_chats` changes nothing, but the API serves it only to `hubs:write` and a paid plan, because it asks the chat network. It is documented that way and left out of read-only mode.

**Verification** (clean `npm ci` against the published `@thalovant/sdk` 0.10.0):

- `npm ci`, typecheck and build pass;
- 381 tests pass in 20 files;
- smoke 2/2 and HTTP 9/9 pass;
- conformance results are identical to the committed ones;
- the parity checker verifies the record.

Details are in [AUDIT.md](AUDIT.md). `package.json` and the lock take `@thalovant/sdk` ^0.10.0 from the npm registry.

### Transparency Report

- **AI Model:** Claude Opus 5.5 (claude-opus-5-5).
- **Actions Taken:**
  - designed the tool set and the credential and delete decisions;
  - wrote `src/chat-apps-output.ts`, the tool registrations in `src/index.ts`, and the unit, stdio and HTTP tests;
  - updated the README, docs index, CHANGELOG, version files, parity record and these files.
- **Oversight:** automated tests (above) and CodeRabbit review on the pull request. A lead agent delegated by the repository owner merges and releases.

## 2026-10-25: dependency security patch (0.6.6)

Updated the body-parser lock entry, the direct Zod range and the existing fast-uri override. Migrated five string-keyed records, added dependency floors and bounded-array/record tests, and extended the real stdio smoke test for map and offset validation. The Thalovant SDK and transport/auth configuration were unchanged.

Transparency: Codex (exact runtime model identifier unavailable) reviewed primary advisories and upstream `main`, made the scoped updates and ran local verification. The user authorized dependency remediation; parent-agent review and hosted checks preceded merge. No legal approval, mobile release approval, npm publication or deployment is implied.

**Managed hub recovery.** The ask budget tests distinguish omitted and explicit deadlines, even at 30000 ms.
