/**
 * A hub address that is not dialled: `ws://` to a machine other than the one
 * this server runs on. The access key goes in the URL's query, so without TLS
 * anyone on the path reads it. `@thalovant/sdk` refuses before it builds that
 * URL (since 0.13.19), and its message ends with a program's way out,
 * `allowCleartext: true`. This server has no such setting, as it has none for
 * an MQTT broker without TLS, so the tool error says what a person here can do.
 *
 * Only the host is repeated, from the error's own `host`: never the key, the
 * port, the path, the query or a `user:password@`.
 */
import { ThalovantCleartextRefusedError } from "@thalovant/sdk";

export const CLEARTEXT_REFUSED_HINT =
  "Nothing was sent. Give the hub a wss:// address in the identity this tool uses (an identity file, a config profile or the environment; " +
  "on a hosted server, the runtime identity its operator configured for this principal), then call the tool again. " +
  "ws:// is accepted only for a hub on the computer this server runs on (localhost, 127.0.0.0/8, ::1), and no setting of this server allows it elsewhere.";

/** For `.catch()` on a runtime tool's work: every other error passes through untouched. */
export function explainCleartextRefusal(error: unknown): never {
  if (!(error instanceof ThalovantCleartextRefusedError)) throw error;
  throw new Error(
    `Refusing ws:// to ${error.host}: the access key would travel unencrypted.\n\n${CLEARTEXT_REFUSED_HINT}`,
    { cause: error },
  );
}
