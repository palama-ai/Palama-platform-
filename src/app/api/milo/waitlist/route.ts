import { readBoundedBody, jsonBodyError } from "@/lib/bounded-body";
import { checkLocalRateLimit, checkRateLimit, clientIdentifier } from "@/lib/security";
import { validateSignup } from "@/lib/milo-signup";
import { joinWaitlist, localWaitlist } from "@/lib/milo-waitlist.server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "invalid" }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ error: "invalid" }, { status: 415 });
  }

  const limit = localWaitlist ? checkLocalRateLimit : checkRateLimit;
  const { allowed, retryAfterSec } = await limit("milo-waitlist:" + clientIdentifier(request), 10, 60_000);
  if (!allowed) {
    return Response.json({ error: "limited" }, { status: 429, headers: { "Retry-After": String(retryAfterSec) } });
  }

  let input: unknown;
  try {
    input = JSON.parse(await readBoundedBody(request, 4096));
  } catch (error) {
    return jsonBodyError(error);
  }
  const result = validateSignup(input);
  if ("error" in result) return Response.json(result, { status: 400 });

  try {
    await joinWaitlist(result.data);
    // Same response for a new or existing address. Never reveal membership.
    return Response.json({ success: true });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
