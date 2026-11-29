/**
 * An ask or a query the hub finished without speaking, which is how "stop"
 * ends. The SDK raises its timeout error for it, and a model that reads a
 * timeout sends the request again, although the hub may already have acted.
 * So the tool error says what happened.
 *
 * A hub that never said it finished is a plain timeout and is left alone.
 */
import * as sdk from "@thalovant/sdk";
import { ThalovantTimeoutError } from "@thalovant/sdk";

export const NO_REPLY_HINT =
  "The hub finished this request and spoke nothing, as it can for \"stop\" and for commands that only act. This is not a timeout. " +
  "The request may already have acted, so do not send it again only to get a spoken reply.";

/**
 * The two sentences an SDK without `ThalovantNoReplyError` (0.13.2, 0.13.3)
 * raises, each only after the hub's own end of the turn
 * (`ovos.utterance.handled`, `hive.query.complete`). A deadline that passes
 * first reads "Hub did not finish ...", which neither matches.
 */
const WORDINGS_WITHOUT_THE_CLASS: readonly RegExp[] = [
  /^Hub handled the utterance but did not emit a speak reply within \d+(?:\.\d+)?ms\.$/,
  /^Hub finished the query but did not emit a speak reply\.$/,
];

type ErrorClass = abstract new (...args: never[]) => Error;

/** The resolved SDK's own type for this, or null when it has none. */
function sdkNoReplyClass(): ErrorClass | null {
  // A computed name: the range admits releases that do not export it.
  const found = (sdk as unknown as Record<string, unknown>)["ThalovantNoReplyError"];
  return typeof found === "function" ? found as ErrorClass : null;
}

/**
 * Whether the hub finished the request and spoke nothing. An SDK that has a
 * type for it decides by that type alone; the dependency range still admits
 * releases that do not, and those are read by their wording. Pass `null` for
 * an SDK without the type; leaving it out asks the one that resolved.
 */
export function isNoReply(error: unknown, noReplyClass: ErrorClass | null = sdkNoReplyClass()): boolean {
  if (noReplyClass) return error instanceof noReplyClass;
  return error instanceof ThalovantTimeoutError && WORDINGS_WITHOUT_THE_CLASS.some((wording) => wording.test(error.message));
}

/** For `.catch()` on an ask or a query: the SDK's message stays first, and every other error passes through untouched. */
export function explainNoReply(error: unknown): never {
  if (!isNoReply(error)) throw error;
  throw new Error(`${(error as Error).message}\n\n${NO_REPLY_HINT}`, { cause: error });
}
