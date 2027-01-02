/**
 * A `ws://` hub on another machine is refused, and the tool error says what to do.
 *
 * The access key goes in the WebSocket URL's query, so over `ws://` anyone on
 * the path reads it. `@thalovant/sdk` 0.13.19 refuses such an address before it
 * builds that URL. This server passes no `allowCleartext` and has no setting
 * for it, so every runtime tool that connects must answer with a tool error
 * that names the host, says to use `wss://`, and carries nothing else of the
 * address: no key, no `user:password@`, no port, no path, no query.
 *
 * The addresses end in `.invalid` and are never dialled: the refusal comes
 * before any socket. `ws://127.0.0.1` stays accepted; the tools in
 * `sent-means-accepted.test.ts` connect to one.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { ThalovantCleartextRefusedError, ThalovantClient, ThalovantConnectionError, ThalovantIdentity } from "@thalovant/sdk";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CLEARTEXT_REFUSED_HINT, explainCleartextRefusal } from "../src/cleartext-refusal.js";

const KEY = `sentinel-key-${randomBytes(12).toString("hex")}`;
const PASSWORD = randomBytes(32).toString("hex");

/** Everything of the address that must stay out of the error: each part is a sentinel of its own. */
const REMOTE = "ws://zoé:sentinel-userinfo@hub.example.invalid:5678/sentinel-path?token=sentinel-query";
const REMOTE_IPV6 = "ws://[2001:db8::1]:5678/sentinel-path?token=sentinel-query";

const said = (host: string) =>
  `Refusing ws:// to ${host}: the access key would travel unencrypted.\n\n${CLEARTEXT_REFUSED_HINT}`;

/** The key as written, and as the SDK would have put it in the URL (base64 of `agent:key`). */
function expectNoSecret(text: string): void {
  expect(text).not.toContain(KEY);
  expect(text).not.toContain(PASSWORD);
  for (const encoding of ["base64", "base64url", "hex"] as const) {
    expect(text).not.toContain(Buffer.from(KEY).toString(encoding));
  }
  expect(text).not.toMatch(/sentinel|5678|authorization|token=|[?@]/i);
}

let directory: string;
let mcp: Client;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "thalovant-mcp-cleartext-"));
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined || key.startsWith("THALOVANT_") || key.startsWith("MCP_")) continue;
    env[key] = value;
  }
  env.XDG_CONFIG_HOME = join(directory, "config");
  mcp = new Client({ name: "cleartext-refusal", version: "0.0.0" });
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ["dist/index.js"], env }));
}, 30_000);

afterAll(async () => {
  await mcp?.close();
  if (directory) await rm(directory, { recursive: true, force: true });
});

let identities = 0;

/** An identity file of its own for each call, holding `fields` as the hub's address. */
async function identityFile(fields: Record<string, unknown>): Promise<string> {
  identities += 1;
  const folder = await mkdtemp(join(directory, `identity-${identities}-`));
  const path = join(folder, "identity.json");
  await writeFile(path, JSON.stringify({ key: KEY, password: PASSWORD, site_id: "test-site", ...fields }), { mode: 0o600 });
  return path;
}

async function call(name: string, args: Record<string, unknown>, fields: Record<string, unknown> = { default_master: REMOTE }) {
  const result = await mcp.callTool({ name, arguments: { identityFile: await identityFile(fields), protocol: "wss", ...args } });
  const text = (result.content as Array<{ type: string; text: string }>).find((item) => item.type === "text")!.text;
  return { isError: result.isError === true, text };
}

/** Every runtime tool that opens a hub connection. */
const CONNECTING_TOOLS: Array<{ name: string; args: Record<string, unknown> }> = [
  { name: "thalovant_healthcheck", args: {} },
  { name: "thalovant_intent_inventory", args: {} },
  { name: "thalovant_ask", args: { text: "what time is it" } },
  { name: "thalovant_query", args: { text: "what time is it" } },
  { name: "thalovant_send_action", args: { payload: "turn on the kitchen light" } },
  { name: "thalovant_send_code", args: { value: "0123456789", kind: "barcode" } },
  { name: "thalovant_emit_event", args: { eventType: "my.custom.event", data: { who: "Zoé Bérubé" } } },
  { name: "thalovant_wait_for_event", args: { eventName: "speak" } },
];

describe("a ws:// hub on another machine, through the built server", () => {
  for (const { name, args } of CONNECTING_TOOLS) {
    it(`${name} is a tool error that names the host and says to use wss://`, async () => {
      const result = await call(name, args);
      expect(result.isError).toBe(true);
      expect(result.text).toBe(said("hub.example.invalid"));
      expectNoSecret(result.text);
    }, 20_000);
  }

  it("says the same for an address named as the identity's WSS endpoint", async () => {
    const result = await call("thalovant_healthcheck", {}, {
      default_master: "https://hub.example.invalid",
      data_plane_endpoints: { wss: REMOTE },
    });
    expect(result.isError).toBe(true);
    expect(result.text).toBe(said("hub.example.invalid"));
    expectNoSecret(result.text);
  }, 20_000);

  it("names an IPv6 host without its brackets or port", async () => {
    const result = await call("thalovant_healthcheck", {}, { default_master: REMOTE_IPV6 });
    expect(result.isError).toBe(true);
    expect(result.text).toBe(said("2001:db8::1"));
    expectNoSecret(result.text);
  }, 20_000);

  it("thalovant_identity_status still reads the identity: it opens no connection", async () => {
    const result = await call("thalovant_identity_status", {});
    expect(result.isError).toBe(false);
    expect(result.text).not.toContain(KEY);
    expect(result.text).not.toContain(PASSWORD);
    expect(result.text).not.toContain("sentinel-userinfo");
  }, 20_000);
});

describe("the tool error's wording", () => {
  it("tells what to do here and names no SDK option", () => {
    const text = said("hub.example.invalid");
    expect(text).toContain("wss://");
    expect(text).toContain("Nothing was sent.");
    expect(text).not.toContain("allowCleartext");
  });

  it("replaces the SDK's refusal and keeps it as the cause", () => {
    const refusal = new ThalovantCleartextRefusedError("hub.example.invalid");
    let thrown: unknown;
    try {
      explainCleartextRefusal(refusal);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe(said("hub.example.invalid"));
    expect((thrown as Error).cause).toBe(refusal);
  });

  it("passes every other error through untouched", () => {
    for (const other of [new ThalovantConnectionError("HiveMind WSS connect timed out."), new Error("boom"), "text"]) {
      let thrown: unknown;
      try {
        explainCleartextRefusal(other);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBe(other);
    }
  });
});

describe("the SDK that resolves here", () => {
  it("refuses ws:// to another machine before any socket, naming the host only", async () => {
    const identity = new ThalovantIdentity({ key: KEY, password: PASSWORD, site_id: "test-site", default_master: REMOTE } as never);
    const client = new ThalovantClient(identity, { protocol: "wss", noiseStateDir: join(directory, "noise") });
    try {
      const refusal = await client.connect(5_000).then(() => undefined, (error: unknown) => error);
      expect(refusal).toBeInstanceOf(ThalovantCleartextRefusedError);
      expect((refusal as ThalovantCleartextRefusedError).host).toBe("hub.example.invalid");
      expectNoSecret((refusal as Error).message);
    } finally {
      await client.close();
    }
  }, 20_000);
});
