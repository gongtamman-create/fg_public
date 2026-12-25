/**
 * GET returns today's aggregate without looking up a voter.
 * POST { vote: "up"|"down" } also confirms the stored choice for this IP.
 * Only the server writes to votes/<KST date>/<HMAC> (see _lib/shared.js).
 */
import { DB_URL, jsonHeaders, preflight, dbAuth, ipHash } from "../_lib/shared.js";

export function onRequestGet(context) {
  return handleVote(context, false);
}

export function onRequestPost(context) {
  return handleVote(context, true);
}

export function onRequestOptions(context) {
  return preflight(context.request, "GET, POST, OPTIONS");
}

async function handleVote({ request, env }, submit) {
  const headers = jsonHeaders(request);
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
  const unavailable = () => reply({ error: "unavailable" }, 503);

  try {
    let vote;
    if (submit) {
      const body = await request.json().catch(() => null);
      vote = body?.vote;
      if (vote !== "up" && vote !== "down") return reply({ error: "invalid vote" }, 400);
    }

    const auth = dbAuth(env);
    if (!auth) return unavailable();
    const date = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    const path = `${DB_URL}/votes/${date}`;
    let hash = null;
    if (submit) {
      hash = await ipHash(request, env);
      // Create only if absent. A concurrent or repeated vote (412) keeps the first choice.
      const write = await fetch(`${path}/${hash}.json${auth}`, {
        method: "PUT",
        headers: { "If-Match": "null_etag" },
        body: JSON.stringify({ vote, ts: Date.now() }),
      });
      if (!write.ok && write.status !== 412) return unavailable();
    }

    const snap = await fetch(`${path}.json${auth}`);
    if (!snap.ok) return unavailable();
    const data = await snap.json();
    if (data !== null && (typeof data !== "object" || Array.isArray(data))) return unavailable();

    let upCount = 0, total = 0, my = null;
    for (const [key, row] of Object.entries(data ?? {})) {
      if (row?.vote !== "up" && row?.vote !== "down") continue;
      total++;
      if (row.vote === "up") upCount++;
      if (key === hash) my = row.vote;
    }
    // Firebase returns null for an empty day. A POST needs proof of the stored vote.
    if (submit && !my) return unavailable();
    if (!total) {
      if (data && Object.keys(data).length) return unavailable();
      return reply({ date, total: 0, up: null, down: null, my: null });
    }
    const up = Math.round((upCount / total) * 100);
    return reply({ date, total, up, down: 100 - up, my });
  } catch {
    return unavailable();
  }
}
