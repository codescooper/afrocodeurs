import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE_DURATION_MS } from "@/features/challenges/policy";
import { award } from "@/features/reputation/award";

export const dynamic = "force-dynamic";

/** Active les défis programmés et clôt ceux dont la semaine est terminée. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const url = new URL(request.url);
  const authorized = Boolean(secret) && (request.headers.get("authorization") === `Bearer ${secret}` || url.searchParams.get("key") === secret);
  if (!authorized) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const now = new Date();
  const due = await db.challenge.findMany({ where: { status: "SCHEDULED", publishAt: { lte: now } }, select: { id: true, authorId: true } });
  let published = 0;
  for (const { id, authorId } of due) {
    // Conditionné au statut : deux passages simultanés ne créditent l'auteur qu'une fois.
    const { count } = await db.challenge.updateMany({
      where: { id, status: "SCHEDULED", publishAt: { lte: now } },
      data: { status: "PUBLISHED", publishedAt: now, closeAt: new Date(now.getTime() + CHALLENGE_DURATION_MS) },
    });
    if (count === 0) continue;
    published += 1;
    await award(authorId, "CHALLENGE_CREATED", { type: "CHALLENGE", id });
  }
  const closed = await db.challenge.updateMany({ where: { status: "PUBLISHED", closeAt: { lte: now } }, data: { status: "CLOSED" } });
  return NextResponse.json({ published, closed: closed.count });
}
