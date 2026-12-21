import { timingSafeEqual } from "node:crypto";

import { syncWatchSources, watchEnabled } from "@/features/watch/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/** Collecte quotidienne de la veille. Ne publie rien et n'envoie aucun e-mail. */
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization") || "";
  const wanted = `Bearer ${expected}`;
  if (
    !expected ||
    Buffer.byteLength(supplied) !== Buffer.byteLength(wanted) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(wanted))
  ) {
    return Response.json({ error: "Non autorisé" }, { status: 401 });
  }
  if (!watchEnabled()) return Response.json({ skipped: "veille désactivée" });
  return Response.json(await syncWatchSources());
}
