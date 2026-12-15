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
  ])("cuts the userinfo of %s", (value, expected) => {
    expect(redactUrlCredentials(value)).toBe(expected);
  });

  it.each([
    "https://host/a@b",
    "https://host?x=a@b",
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
});
