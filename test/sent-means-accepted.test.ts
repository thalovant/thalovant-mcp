/**
 * A tool that says "sent" means the hub holds the session.
 *
 * On the first connection with a key, the hub judges the client's key after
 * the client has finished its side of the handshake: it accepts by keeping
 * the link and refuses by closing it. A tool that answers as soon as its frame
 * is written reports success on a link the hub is closing, and the message is
 * lost. The same holds for a health check.
 *
 * The fake hub reads the client's frames before it closes. One that closes at
 * once makes the write itself fail on a loopback socket and hides the bug.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";
import { noisePeer } from "./noise-peer.js";

const PASSWORD = randomBytes(32).toString("hex");

/** How the hub ends a link after the handshake; undefined keeps it, in silence. */
interface Refusal {
  /** Encrypted frames to read first: 1 is the HELLO, 2 the HELLO and one message. */
  afterFrames: number;
  /** The close code; undefined closes with no status. */
  code?: number;
}

let hub: WebSocketServer;
let refusal: Refusal | undefined;
let received: Array<Record<string, any>> = [];
let directory: string;
let mcp: Client;
let identities = 0;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "thalovant-mcp-sent-"));
  hub = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  await once(hub, "listening");
  hub.on("connection", (socket) => {
    const peer = noisePeer(PASSWORD, (payload, binary) => socket.send(payload, { binary }));
    let frames = 0;
    socket.on("message", (data, isBinary) => {
      const bytes = Buffer.isBuffer(data) ? data : Buffer.concat(data as Buffer[]);
      const message = peer.receive(isBinary ? bytes : bytes.toString("utf8"));
      if (!message) return;
      frames += 1;
      if (message.msg_type === "bus") received.push(message.payload);
      if (refusal && frames === refusal.afterFrames) socket.close(refusal.code);
    });
    peer.start();
  });
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined || key.startsWith("THALOVANT_") || key.startsWith("MCP_")) continue;
    env[key] = value;
  }
  env.XDG_CONFIG_HOME = join(directory, "config");
  mcp = new Client({ name: "sent-means-accepted", version: "0.0.0" });
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ["dist/index.js"], env }));
}, 30_000);

afterAll(async () => {
  await mcp?.close();
  for (const socket of hub?.clients ?? []) socket.terminate();
  await new Promise<void>((resolve) => hub ? hub.close(() => resolve()) : resolve());
  if (directory) await rm(directory, { recursive: true, force: true });
});

beforeEach(() => { refusal = undefined; received = []; });

/** Call a tool with an identity of its own: a new key, so the handshake is a first contact. */
async function call(name: string, args: Record<string, unknown>) {
  const endpoint = `ws://127.0.0.1:${(hub.address() as AddressInfo).port}`;
  identities += 1;
  const folder = await mkdtemp(join(directory, `identity-${identities}-`));
  const identityFile = join(folder, "identity.json");
  await writeFile(identityFile, JSON.stringify({
    key: `synthetic-client-${identities}`, password: PASSWORD, site_id: "test-site", default_master: endpoint,
  }), { mode: 0o600 });
  const result = await mcp.callTool({ name, arguments: { identityFile, protocol: "wss", ...args } });
  const text = (result.content as Array<{ type: string; text: string }>).find((item) => item.type === "text")!.text;
  return { isError: result.isError === true, text };
}

const SENDS = [
  { name: "thalovant_emit_event", args: { eventType: "my.custom.event", data: { who: "Zoé Bérubé" } }, says: "Event emitted.", type: "my.custom.event" },
  { name: "thalovant_send_action", args: { payload: "turn on the kitchen light" }, says: "Action sent.", type: "recognizer_loop:utterance" },
  { name: "thalovant_send_code", args: { value: "0123456789", kind: "barcode" }, says: "Code sent.", type: "recognizer_loop:utterance" },
];

const CLOSES = [
  { how: "code 1008", code: 1008 },
  { how: "no status", code: undefined },
];

describe("a hub that refuses this client's key", () => {
  for (const { name, args, says } of SENDS) {
    for (const { how, code } of CLOSES) {
      it(`${name} is an error, not "${says}" (closed with ${how} after reading the message)`, async () => {
        refusal = { afterFrames: 2, code };
        const result = await call(name, args);
        expect(result.text).not.toContain(says);
        expect(result.isError).toBe(true);
        expect(result.text).toMatch(/refused|rejected/i);
        // The hub read it on a link it then refused: written once, never again.
        expect(received).toHaveLength(1);
      }, 20_000);
    }
  }

  for (const { how, code } of CLOSES) {
    it(`thalovant_healthcheck is an error, not a connected link (closed with ${how})`, async () => {
      refusal = { afterFrames: 1, code };
      const result = await call("thalovant_healthcheck", {});
      expect(result.isError).toBe(true);
      expect(result.text).toMatch(/refused|rejected/i);
    }, 20_000);
  }
});

describe("a hub that keeps the link and says nothing", () => {
  for (const { name, args, says, type } of SENDS) {
    it(`${name} says so, and the hub has the message once`, async () => {
      const result = await call(name, args);
      expect(result).toEqual({ isError: false, text: says });
      expect(received.map((message) => message.type)).toEqual([type]);
    }, 20_000);
  }

  it("thalovant_healthcheck reports a link the hub has confirmed", async () => {
    const result = await call("thalovant_healthcheck", {});
    expect(result.isError).toBe(false);
    expect(JSON.parse(result.text)).toMatchObject({ connected: true, handshakeComplete: true, confirmed: true });
  }, 20_000);
});
