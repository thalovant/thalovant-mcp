import { describe, expect, it } from "vitest";
import { redactUrlCredentials } from "../src/url-credentials.js";

describe("redactUrlCredentials", () => {
  it.each([
    ["wss://zoé:sentinel-pw@hub.example.com", "wss://hub.example.com"],
    ["https:/zoé:pw@host", "https:/host"],
    ["https:\\\\zoé:pw@host/a@b", "https:\\\\host/a@b"],
    ["https://zoé:p@w@host:8443/x?q=1#f", "https://host:8443/x?q=1#f"],
    ["//zoé:pw@host/path", "//host/path"],
    ["connect to wss://zoé:pw@hub.example.com failed, retry (//zoé:pw@other.example.com)", "connect to wss://hub.example.com failed, retry (//other.example.com)"],
  ])("cuts the userinfo of %s", (value, expected) => {
    expect(redactUrlCredentials(value)).toBe(expected);
  });

  it.each([
    "https://host/a@b",
    "https://host?x=a@b",
    "mailto:zoé@example.com",
    "zoé@example.com",
    "hub.example.com",
    "",
  ])("leaves %j as it came", (value) => {
    expect(redactUrlCredentials(value)).toBe(value);
  });
});
