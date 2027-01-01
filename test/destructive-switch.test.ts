/**
 * THALOVANT_ENABLE_DESTRUCTIVE_TOOLS decides whether every destructive tool
 * exists, not four of them: the gate is the destructiveHint annotation, so the
 * list in thalovant_config_status, the annotations and tools/list must agree,
 * and a destructive tool added later is off by default without anyone
 * remembering to list it.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

const API_TOKEN = "tvpat_destructive-switch-test-token";

/** Every tool the switch controls. README "Destructive Tools" quotes this list. */
const GATED = [
  "thalovant_delete_bridge",
  "thalovant_delete_client",
  "thalovant_delete_hub",
  "thalovant_delete_memory_item",
  "thalovant_delete_runtime_group",
  "thalovant_install_hub_skill",
  "thalovant_install_runtime_group_skill",
  "thalovant_release_hub",
  "thalovant_release_runtime_group",
  "thalovant_remove_hub_skill",
  "thalovant_uninstall_runtime_group_skill",
  "thalovant_update_hub_skill",
  "thalovant_update_runtime_group_config",
];

/** Annotated destructive, and deliberately not under the switch (see DESTRUCTIVE_SWITCH_EXEMPT in src/index.ts). */
const EXEMPT = ["thalovant_intercom_announce", "thalovant_revoke_device_login"];

/** Writes that stay on by default: they create something, or change what the same tool can put back. */
const WRITES_ON_BY_DEFAULT = [
  "thalovant_create_client_identity",
  "thalovant_create_hub",
  "thalovant_update_hub",
  "thalovant_create_runtime_group",
  "thalovant_update_runtime_group",
  "thalovant_create_memory_item",
  "thalovant_update_memory_item",
  "thalovant_set_hub_rating",
  "thalovant_clear_hub_rating",
  "thalovant_pause_bridge",
  "thalovant_resume_bridge",
  "thalovant_update_bridge",
  "thalovant_send_bridge_test_message",
  "thalovant_intercom_cancel_announcement",
  "thalovant_ask",
  "thalovant_query",
  "thalovant_send_action",
  "thalovant_send_code",
  "thalovant_emit_event",
  "thalovant_begin_browser_login",
  "thalovant_poll_browser_login",
  "thalovant_begin_device_login",
  "thalovant_poll_device_login",
  "thalovant_revoke_device_login",
];

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
});

function baseEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    if (key.startsWith("THALOVANT_") || key.startsWith("MCP_")) continue;
    env[key] = value;
  }
  return env;
}

async function connect(env: Record<string, string>): Promise<Client> {
  const transport = new StdioClientTransport({ command: "node", args: ["dist/index.js"], env: { ...baseEnv(), THALOVANT_API_TOKEN: API_TOKEN, ...env } });
  const client = new Client({ name: "thalovant-mcp-destructive-switch", version: "0.0.0" }, { capabilities: {} });
  cleanups.push(() => client.close());
  await client.connect(transport);
  return client;
}

/** A loopback API that counts what reaches it and answers 200 to everything. */
async function countingApi(): Promise<{ url: string; requests: string[] }> {
  const requests: string[] = [];
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    requests.push(`${req.method} ${req.url}`);
    req.resume();
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: true }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  cleanups.push(() => new Promise((resolve) => server.close(() => resolve())));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, requests };
}

function text(result: Awaited<ReturnType<Client["callTool"]>>): string {
  return (result.content as Array<{ type: string; text?: string }>).map((item) => item.text ?? "").join("\n");
}

async function configStatus(client: Client): Promise<{ destructiveToolsEnabled: boolean; destructiveTools: string[] }> {
  return JSON.parse(text(await client.callTool({ name: "thalovant_config_status", arguments: {} })));
}

describe("THALOVANT_ENABLE_DESTRUCTIVE_TOOLS covers every destructive tool", () => {
  it("is off by default: no gated tool is listed, and nothing annotated destructive but the sign-out", async () => {
    const client = await connect({});
    const tools = (await client.listTools()).tools;
    const names = tools.map((tool) => tool.name);
    for (const name of GATED) expect(names, name).not.toContain(name);
    expect(tools.filter((tool) => tool.annotations?.destructiveHint === true).map((tool) => tool.name)).toEqual(["thalovant_revoke_device_login"]);
    const status = await configStatus(client);
    expect(status.destructiveToolsEnabled).toBe(false);
    expect(status.destructiveTools).toEqual([]);
  }, 15_000);

  it.each(["0", "false", "no", "off", "", "enabled"])("stays off for the value %j", async (value) => {
    const names = (await (await connect({ THALOVANT_ENABLE_DESTRUCTIVE_TOOLS: value })).listTools()).tools.map((tool) => tool.name);
    for (const name of GATED) expect(names, name).not.toContain(name);
  }, 15_000);

  it("keeps the reads and the non-destructive writes on by default", async () => {
    const names = (await (await connect({})).listTools()).tools.map((tool) => tool.name);
    for (const name of WRITES_ON_BY_DEFAULT) expect(names, name).toContain(name);
    for (const name of ["thalovant_list_hubs", "thalovant_list_hub_skills", "thalovant_get_runtime_group_config", "thalovant_list_memory_items", "thalovant_list_bridges"]) {
      expect(names, name).toContain(name);
    }
  }, 15_000);

  it("a call to a gated tool reaches no API while the switch is off", async () => {
    const api = await countingApi();
    const client = await connect({ THALOVANT_API_URL: api.url });
    const calls: Array<[string, Record<string, unknown>]> = [
      ["thalovant_delete_memory_item", { memoryId: "m-1" }],
      ["thalovant_release_hub", { hubId: "hub-1" }],
      ["thalovant_release_runtime_group", { runtimeGroupId: "rg-1" }],
      ["thalovant_update_runtime_group_config", { runtimeGroupId: "rg-1", config: { a: 1 }, merge: false }],
      ["thalovant_install_runtime_group_skill", { runtimeGroupId: "rg-1", skillId: "skill-news" }],
      ["thalovant_uninstall_runtime_group_skill", { runtimeGroupId: "rg-1", skillId: "skill-news" }],
      ["thalovant_install_hub_skill", { hubId: "hub-1", skill: "skill-news" }],
      ["thalovant_update_hub_skill", { hubId: "hub-1", skill: "skill-news", version: "1.0.0" }],
      ["thalovant_remove_hub_skill", { hubId: "hub-1", skill: "skill-news" }],
      ["thalovant_delete_hub", { hubId: "hub-1", etag: "e" }],
      ["thalovant_delete_runtime_group", { runtimeGroupId: "rg-1" }],
      ["thalovant_delete_client", { clientId: "c-1" }],
      ["thalovant_delete_bridge", { bridgeId: "6f1c0d3e-2b4a-4c5d-8e9f-0a1b2c3d4e5f" }],
    ];
    expect(calls.map(([name]) => name).sort()).toEqual(GATED);
    for (const [name, args] of calls) {
      const result = await client.callTool({ name, arguments: args }).catch((error: Error) => ({ isError: true, content: [{ type: "text", text: error.message }] }));
      expect(result.isError, name).toBe(true);
      expect(text(result as Awaited<ReturnType<Client["callTool"]>>), name).toMatch(/not found|unknown tool/i);
    }
    expect(api.requests).toEqual([]);
  }, 30_000);

  it.each(["1", "true", "yes", "on", "TRUE"])("registers all of them for %j, and config_status lists exactly the tools it controls", async (value) => {
    const client = await connect({ THALOVANT_ENABLE_DESTRUCTIVE_TOOLS: value, THALOVANT_ENABLE_INTERCOM_ANNOUNCE: "1" });
    const tools = (await client.listTools()).tools;
    const names = tools.map((tool) => tool.name);
    for (const name of GATED) expect(names, name).toContain(name);
    const status = await configStatus(client);
    expect(status.destructiveToolsEnabled).toBe(true);
    expect([...status.destructiveTools].sort()).toEqual(GATED);
    // The annotation is the gate: what says it is destructive is what the switch controls, but for the two stated exceptions.
    const annotated = tools.filter((tool) => tool.annotations?.destructiveHint === true).map((tool) => tool.name).sort();
    expect(annotated).toEqual([...GATED, ...EXEMPT].sort());
    for (const tool of tools.filter((entry) => GATED.includes(entry.name))) {
      expect(tool.description, tool.name).toContain("disabled unless the operator sets THALOVANT_ENABLE_DESTRUCTIVE_TOOLS");
    }
    // The replace-everything input is still there for the operator who opted in.
    expect(tools.find((tool) => tool.name === "thalovant_update_runtime_group_config")?.inputSchema.properties).toHaveProperty("merge");
  }, 15_000);

  it("reaches the API once enabled, and stays deniable by the tool policy", async () => {
    const api = await countingApi();
    const client = await connect({ THALOVANT_API_URL: api.url, THALOVANT_ENABLE_DESTRUCTIVE_TOOLS: "true", MCP_TOOL_DENYLIST: "thalovant_release_hub" });
    const removed = await client.callTool({ name: "thalovant_uninstall_runtime_group_skill", arguments: { runtimeGroupId: "rg-1", skillId: "skill-news" } });
    expect(removed.isError ?? false, text(removed)).toBe(false);
    expect(api.requests).toEqual(["DELETE /v1/runtime-groups/rg-1/skills/skill-news"]);
    const denied = await client.callTool({ name: "thalovant_release_hub", arguments: { hubId: "hub-1" } });
    expect(denied.isError).toBe(true);
    expect(text(denied)).toMatch(/disabled by server policy/i);
    expect(api.requests).toHaveLength(1);
  }, 15_000);

  it("read-only mode still wins over the switch", async () => {
    const tools = (await (await connect({ THALOVANT_ENABLE_DESTRUCTIVE_TOOLS: "true", THALOVANT_MCP_READONLY: "1" })).listTools()).tools;
    expect(tools.filter((tool) => tool.annotations?.readOnlyHint !== true)).toEqual([]);
  }, 15_000);

  it("README, QUICK_FACTS and CHANGELOG quote the tool counts a real tools/list gives", async () => {
    const count = async (env: Record<string, string>) => (await (await connect(env)).listTools()).tools.length;
    const byDefault = await count({});
    const switchedOn = await count({ THALOVANT_ENABLE_DESTRUCTIVE_TOOLS: "true" });
    const readOnly = await count({ THALOVANT_MCP_READONLY: "1" });
    const withAnnounce = await count({ THALOVANT_ENABLE_INTERCOM_ANNOUNCE: "1" });
    expect(switchedOn - byDefault).toBe(GATED.length);
    expect(withAnnounce).toBe(byDefault + 1);

    const readme = await readFile("README.md", "utf8");
    expect(readme).toContain(`The catalog has ${byDefault} default tools, ${readOnly} in read-only mode, and ${switchedOn} with destructive tools enabled; \`THALOVANT_ENABLE_INTERCOM_ANNOUNCE\` adds one.`);
    const facts = await readFile("QUICK_FACTS.md", "utf8");
    expect(facts).toContain(`| Tools | ${byDefault} by default, ${readOnly} with \`THALOVANT_MCP_READONLY\`, ${switchedOn} with \`THALOVANT_ENABLE_DESTRUCTIVE_TOOLS\`; \`THALOVANT_ENABLE_INTERCOM_ANNOUNCE\` adds 1 |`);
    const changelog = await readFile("CHANGELOG.md", "utf8");
    const version = JSON.parse(await readFile("package.json", "utf8")).version as string;
    const from = changelog.indexOf(`## ${version}\n`);
    expect(from, `CHANGELOG has no section for ${version}`).toBeGreaterThan(-1);
    const section = changelog.slice(from, changelog.indexOf("\n## ", from + 1));
    expect(section).toContain(`${byDefault} tools by default`);
    expect(section).toContain(`${switchedOn} with the switch`);
    // Every tool the switch controls is named where a user looks for the one that went missing.
    for (const name of GATED) {
      expect(readme.split(`\`${name}\``).length - 1, `README names ${name}`).toBeGreaterThan(0);
    }
  }, 30_000);

  it("leaves the intercom announce tool to its own switch", async () => {
    const onlyAnnounce = (await (await connect({ THALOVANT_ENABLE_INTERCOM_ANNOUNCE: "1" })).listTools()).tools.map((tool) => tool.name);
    expect(onlyAnnounce).toContain("thalovant_intercom_announce");
    const onlyDestructive = (await (await connect({ THALOVANT_ENABLE_DESTRUCTIVE_TOOLS: "1" })).listTools()).tools.map((tool) => tool.name);
    expect(onlyDestructive).not.toContain("thalovant_intercom_announce");
  }, 15_000);
});
