/**
 * How an ask ends when nothing is said, against the shared vectors.
 *
 * Every case runs through `thalovant_ask` or `thalovant_query` of the built
 * server over stdio, with the SDK that resolves here, against a local HTTPS
 * Noise hub that sends the case's events and then goes silent.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { failureError, ThalovantEvent, ThalovantTimeoutError } from "@thalovant/sdk";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";
import { isNoReply, NO_REPLY_HINT } from "../src/no-reply.js";
import { noisePeer } from "./noise-peer.js";

const run = promisify(execFile);

interface VectorCase {
  name: string;
  transport: "bus" | "query";
  events: Array<{ type: string; data: Record<string, unknown> }>;
  expect: { kind: "no_reply" | "timeout" | "reply" | "unanswered"; text?: string };
}

const vectors = (name: string) =>
  JSON.parse(readFileSync(new URL(`./${name}`, import.meta.url), "utf8")) as { cases: VectorCase[] };

const CASES = vectors("no-reply-vectors.json").cases;

/** The deadline of every call. A silent hub is waited out; a slow runner still has time to connect. */
const TIMEOUT_MS = 10_000;

it("ends thalovant_ask and thalovant_query the way the no-reply vectors say, closing each connection", async () => {
  const directory = await mkdtemp(join(tmpdir(), "thalovant-mcp-no-reply-"));
  const privateKey = join(directory, "tls.key");
  const certificate = join(directory, "tls.crt");
  let mcp: Client | undefined;
  let closeHub: (() => Promise<void>) | undefined;
  try {
    await run("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", privateKey,
      "-out", certificate, "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1,DNS:localhost"]);
    const hubKey = randomBytes(32);
    const password = randomBytes(32).toString("hex");
    let clientKey: Uint8Array | undefined;
    let peer: ReturnType<typeof noisePeer> | undefined;
    let plain: string[] = [];
    let binary: string[] = [];
    let current = CASES[0]!;
    const heard: string[] = [];
    const lifecycle: string[] = [];
    const errors: string[] = [];
    const server = createServer({ key: await readFile(privateKey), cert: await readFile(certificate) }, (request, response) => {
      const url = new URL(request.url ?? "/", "https://127.0.0.1");
      const chunks: Buffer[] = [];
      request.on("data", chunk => chunks.push(Buffer.from(chunk)));
      request.on("end", () => {
        const reply = (body: unknown) => { response.setHeader("Content-Type", "application/json"); response.end(JSON.stringify(body)); };
        try {
          switch (url.pathname) {
            case "/connect":
              lifecycle.push("connect"); plain = []; binary = [];
              peer = noisePeer(password, (payload, encrypted) => {
                if (encrypted) binary.push(Buffer.from(payload).toString("base64"));
                else plain.push(String(payload));
              }, hubKey, clientKey);
              peer.start();
              reply({ status: "Connected" }); return;
            case "/get_messages": { const messages = plain; plain = []; reply({ messages }); return; }
            case "/get_binary_messages": { const messages = binary; binary = []; reply({ b64_messages: messages }); return; }
            case "/send_message": {
              if (!peer) throw new Error("send outside a session");
              const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
              const raw = form.get("message") ?? "";
              const message = peer.receive(form.get("binary") === "1" ? Buffer.from(raw, "base64") : raw);
              if (peer.clientKey) clientKey = Buffer.from(peer.clientKey, "hex");
              const query = message?.msg_type === "query";
              const sent = query ? message!.payload.payload : message?.msg_type === "bus" ? message.payload : undefined;
              if (sent?.type === "recognizer_loop:utterance") {
                heard.push(`${message!.msg_type}:${current.name}`);
                for (const event of current.events) {
                  const frame = { type: event.type, data: event.data, context: sent.context };
                  if (query) peer.replyQuery(message!.metadata.query_id as string, frame);
                  else peer.reply(frame);
                }
              }
              reply({ status: "message sent" }); return;
            }
            case "/disconnect":
              lifecycle.push("disconnect"); peer = undefined; plain = []; binary = [];
              reply({ status: "Disconnected" }); return;
            default: throw new Error("unexpected endpoint");
          }
        } catch (error) {
          errors.push(error instanceof Error ? error.message : "fixture failure");
          reply({ error: "invalid test request" });
        }
      });
    });
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    closeHub = async () => { server.closeAllConnections(); await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); };
    const endpoint = `https://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const identity = join(directory, "identity.json");
    await writeFile(identity, JSON.stringify({ key: "test-access", password, site_id: "test-site", default_master: endpoint, data_plane_endpoints: { https: endpoint }, protocols: { http: { enabled: true } } }), { mode: 0o600 });
    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (value === undefined || key.startsWith("THALOVANT_") || key.startsWith("MCP_") || ["NODE_TLS_REJECT_UNAUTHORIZED", "NODE_EXTRA_CA_CERTS"].includes(key)) continue;
      env[key] = value;
    }
    env.NODE_EXTRA_CA_CERTS = certificate;
    env.XDG_CONFIG_HOME = join(directory, "config");
    const transport = new StdioClientTransport({ command: process.execPath, args: ["dist/index.js"], env });
    mcp = new Client({ name: "no-reply-vectors", version: "0.0.0" });
    await mcp.connect(transport);

    for (const one of CASES) {
      current = one;
      const result = await mcp.callTool({
        name: one.transport === "query" ? "thalovant_query" : "thalovant_ask",
        arguments: {
          identityFile: identity, protocol: "https", text: "stop", timeoutMs: TIMEOUT_MS, replySettleMs: 0,
          ...(one.transport === "bus" ? { emptyReplyWaitMs: 100 } : {}),
        },
      });
      const text = (result.content as Array<{ type: string; text: string }>)[0]!.text;
      // The case reached the hub: a deadline spent connecting would pass a
      // timeout case without having tested it.
      expect(heard.at(-1), one.name).toBe(`${one.transport === "query" ? "query" : "bus"}:${one.name}`);
      switch (one.expect.kind) {
        case "reply":
          expect(result.isError, one.name).not.toBe(true);
          expect(JSON.parse(text).text, one.name).toBe(one.expect.text);
          break;
        case "no_reply":
          expect(result.isError, one.name).toBe(true);
          expect(text, one.name).toMatch(/did not emit a speak reply/);
          expect(text.endsWith(`\n\n${NO_REPLY_HINT}`), `${one.name}: ${text}`).toBe(true);
          break;
        case "timeout":
          expect(result.isError, one.name).toBe(true);
          expect(text, one.name).toMatch(/^Hub did not finish .+ within 10000ms\.$/);
          break;
        case "unanswered": {
          const event = one.events.find(({ type }) => type === "ovos.intent.unmatched")!;
          expect(result.isError, one.name).toBe(true);
          expect(text, one.name).toBe(failureError(new ThalovantEvent(event.type, event.data, {})).message);
          break;
        }
        default:
          throw new Error(`${one.name}: unknown kind`);
      }
    }
    // Each of these calls opened one connection and had closed it when it
    // answered (none was cancelled or left waiting for the identity); nothing
    // is kept between calls, and a no-reply does not hold the identity.
    expect(heard).toHaveLength(CASES.length);
    expect(lifecycle).toEqual(CASES.flatMap(() => ["connect", "disconnect"]));
    expect(errors).toEqual([]);
  } finally {
    await mcp?.close();
    await closeHub?.();
    await rm(directory, { recursive: true, force: true });
  }
}, 120_000);

it("reads a finished silence from an SDK without the error type, and from one with it", () => {
  // The words of @thalovant/sdk 0.13.2 and 0.13.3.
  expect(isNoReply(new ThalovantTimeoutError("Hub handled the utterance but did not emit a speak reply within 60000ms."), null)).toBe(true);
  expect(isNoReply(new ThalovantTimeoutError("Hub finished the query but did not emit a speak reply."), null)).toBe(true);
  for (const unfinished of [
    "Hub did not finish handling the utterance within 60000ms.",
    "Hub did not finish the query within 60000ms.",
    "Hub did not emit speak within 60000ms.",
  ]) {
    expect(isNoReply(new ThalovantTimeoutError(unfinished), null), unfinished).toBe(false);
  }
  expect(isNoReply(new Error("Hub finished the query but did not emit a speak reply."), null)).toBe(false);

  // An SDK with a type for it decides by the type, whatever the words say.
  class NoReply extends ThalovantTimeoutError {}
  expect(isNoReply(new NoReply("reworded"), NoReply)).toBe(true);
  expect(isNoReply(new ThalovantTimeoutError("Hub finished the query but did not emit a speak reply."), NoReply)).toBe(false);
});
