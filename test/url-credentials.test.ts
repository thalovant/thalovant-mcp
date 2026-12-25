import { describe, expect, it } from "vitest";
import { redactUrlCredentials } from "../src/url-credentials.js";

describe("redactUrlCredentials", () => {
  it.each([
    ["wss://zoé:sentinel-pw@hub.example.com", "wss://hub.example.com"],
    ["https:/zoé:pw@host", "https:/host"],
    ["https:zoé:pw@host.example", "https:host.example"],
    ["WSS:zoé:pw@host", "WSS:host"],
    ["https:\\\\zoé:pw@host/a@b", "https:\\\\host/a@b"],
    ["https://zoé:p@w@host:8443/x?q=1#f", "https://host:8443/x?q=1#f"],
    ["//zoé:pw@host/path", "//host/path"],
    ["https://zoé:pw\t@host/x", "https://host/x"],
    ["https://zo\né:pw@host/x", "https://host/x"],
    ["ht\ttps://zoé:pw@host/x", "ht\ttps://host/x"],
    ["[//zoé:pw@host/x]", "[//host/x]"],
    ["{//zoé:pw@host/x}", "{//host/x}"],
    ["see https://zoé:pw@a.example.com/x and wss://zoé:pw2@b.example.com", "see https://a.example.com/x and wss://b.example.com"],
    ["connect to wss://zoé:pw@hub.example.com failed, retry (//zoé:pw@other.example.com)", "connect to wss://hub.example.com failed, retry (//other.example.com)"],
    ["\0//zoé:pw@host/x", "\0//host/x"],
    ["\0\x0c\x1bhttps:zoé:pw@host/x", "\0\x0c\x1bhttps:host/x"],
    ["ht\ttps://zoé:pw@\thost/a\nb", "ht\ttps://\thost/a\nb"],
    ["file://zoé:pw@host/x", "file://host/x"],
    ["[local](file:///notes.txt),[remote](https:zoé:pw@host)", "[local](file:///notes.txt),[remote](https:host)"],
    ["file:///a,//zoé:pw@host", "file:///a,//host"],
    ["file:///a,mqtt://zoé:pw@host", "file:///a,mqtt://host"],
    // A file so named looks the same as a second URL: the credentials go.
    ["file:///dir/https:zoé:pw@host", "file:///dir/https:host"],
  ])("cuts the userinfo of %s", (value, expected) => {
    expect(redactUrlCredentials(value)).toBe(expected);
  });

  it.each([
    "https://host/a@b",
    "https://host?x=a@b",
    "file:///zoé@example.com",
    "FILE:///srv/a@b",
    "file:\\\\\\zoé@example.com",
    "https: write to zoé@example.com",
    "mailto:zoé@example.com",
    "mqtt:zoé@example.com",
    "ftp:zoé",
    "[zoé@example.com]",
    "a\tb@c",
    "zoé@example.com",
    "hub.example.com",
    "",
  ])("leaves %j as it came", (value) => {
    expect(redactUrlCredentials(value)).toBe(value);
  });

  // The table of the Python SDK's docs/question-deadlines-porting.md, "Redaction cases".
  it.each([
    ["\0https://zoé:pw@host", "\0https://host"],
    ["\0\fhttps:zoé:pw@host", "\0\fhttps:host"],
    ["\0//zoé:pw@host/x", "\0//host/x"],
    ["ht\ttps://zoé:pw@\nhost/a", "ht\ttps://\nhost/a"],
    ["ht\ttps:/zoé:p\nw@\r\nhost/a\nb", "ht\ttps:/\r\nhost/a\nb"],
    ["https://\tzoé:pw@host", "https://\thost"],
    ["HTTPS://zoé:pw@Host/x?#", "HTTPS://Host/x?#"],
    ["https:zoé:pw@host", "https:host"],
    ["ws:/zoé:pw@host", "ws:/host"],
    ["https:///zoé:pw@host", "https:///host"],
    ["https:\\\\zoé:pw@host/a@b", "https:\\\\host/a@b"],
    ["https://zoé:pw@[::1/hive", "https://[::1/hive"],
    ["mqtts://zoé:pw@host:8883/a@b", "mqtts://host:8883/a@b"],
    ["mqtt:\\\\zoé:pw@host", "mqtt:\\\\host"],
    ["mqtt:/zoé@example.com", "mqtt:/zoé@example.com"],
    ["mqtt:///topic@name", "mqtt:///topic@name"],
    ["mqtt:zoé@example.com", "mqtt:zoé@example.com"],
    ["https://host/a@b", "https://host/a@b"],
  ])("reads %j as the Python SDK does", (value, expected) => {
    expect(redactUrlCredentials(value)).toBe(expected);
  });

  it.each([
    ["(mqtt:/a),(https:zoé:pw@host)", "(mqtt:/a),(https:host)"],
    ["mqtt:///a,wss:zoé:pw@host", "mqtt:///a,wss:host"],
    ["mqtt:///a,//zoé:pw@host", "mqtt:///a,//host"],
  ])("still cuts the second URL of %s", (value, expected) => {
    expect(redactUrlCredentials(value)).toBe(expected);
  });

  // A page of a hundred memory items, 4,096 characters each, took one to two
  // seconds of blocked process. A thousand strings leave a wide margin.
  it.each([
    ["a word of letters", `${"a".repeat(4095)}@`],
    ["letters and digits", `${"a1".repeat(2047)}@`],
    ["schemes in a row", `${"ws:".repeat(1364)}/@`],
  ])("reads %s in linear time", (_, value) => {
    const started = performance.now();
    for (let count = 0; count < 1_000; count += 1) redactUrlCredentials(value);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
