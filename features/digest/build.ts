import "server-only";

import { db } from "@/lib/db";
import { type DigestWatchItem, digestWatchItems } from "@/features/watch/service";

const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

type Item = { title: string; slug: string };

export type DigestRecipient = { id: string; email: string; name: string | null };

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"]/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );
}

/** Rubrique « Veille » : titre, source, phrase de l'équipe et lien vers l'article d'origine. */
export function watchSection(items: DigestWatchItem[]): { html: string; lines: string[] } {
  if (items.length === 0) return { html: "", lines: [] };
  const html =
    `<h3 style="margin:16px 0 8px">Veille IA &amp; dev pour l'Afrique</h3><ul>` +
    items
      .map(
        (i) =>
          `<li><a href="${escapeHtml(i.url)}">${escapeHtml(i.title)}</a> <span style="color:#888">(${escapeHtml(i.source)})</span><br>${escapeHtml(i.impact)}</li>`,
      )
      .join("") +
    `</ul>`;
  const lines = ["", "Veille IA & dev pour l'Afrique :", ...items.map((i) => `- ${i.title} (${i.source}) : ${i.impact} ${i.url}`)];
  return { html, lines };
}

/**
 * Construit le digest hebdo personnalisé d'un utilisateur (null si rien de neuf).
 * `watch` : actualités de veille approuvées, communes à tous les destinataires
 * (chargées une fois par envoi ; par défaut, chargées ici).
 */
export async function buildDigest(
  user: DigestRecipient,
  since: Date,
  watch?: DigestWatchItem[],
): Promise<{ subject: string; html: string; text: string } | null> {
  const followingIds = (
    await db.follow.findMany({
      where: { followerId: user.id },
      select: { followingId: true },
    })
  ).map((f) => f.followingId);

  const [fromFollowed, knowledge, problems, news] = await Promise.all([
    followingIds.length
      ? db.knowledge.findMany({
          where: {
            status: "PUBLISHED",
            authorId: { in: followingIds },
            publishedAt: { gte: since },
          },
          select: { title: true, slug: true },
          orderBy: { publishedAt: "desc" },
          take: 5,
        })
      : Promise.resolve<Item[]>([]),
    db.knowledge.findMany({
      where: { status: "PUBLISHED", publishedAt: { gte: since } },
      select: { title: true, slug: true },
      orderBy: { publishedAt: "desc" },
      take: 5,
    }),
    db.problem.findMany({
      where: { createdAt: { gte: since } },
      select: { title: true, slug: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    watch ?? digestWatchItems(since),
  ]);

  if (
    fromFollowed.length === 0 &&
    knowledge.length === 0 &&
    problems.length === 0 &&
    news.length === 0
  ) {
    return null;
  }

  const section = (heading: string, items: Item[], prefix: string) =>
    items.length === 0
      ? ""
      : `<h3 style="margin:16px 0 8px">${heading}</h3><ul>${items
          .map(
            (i) =>
              `<li><a href="${base}${prefix}/${i.slug}">${escapeHtml(i.title)}</a></li>`,
          )
          .join("")}</ul>`;

  const html =
    `<p>Bonjour${user.name ? " " + escapeHtml(user.name) : ""},</p>` +
    `<p>Voici ce qui s'est passé cette semaine sur AfroCodeurs :</p>` +
    section("Des AfroMakers que tu suis", fromFollowed, "/knowledge") +
    section("Nouvelles ressources", knowledge, "/knowledge") +
    section("Nouveaux problèmes à résoudre", problems, "/explorer") +
    watchSection(news).html +
    `<p style="margin-top:16px"><a href="${base}/dashboard">Ouvrir mon tableau de bord</a></p>` +
    `<p style="color:#888;font-size:12px">Gère tes préférences : ${base}/dashboard/notifications</p>`;

  const lines = [
    ...fromFollowed.map((i) => `- ${i.title} : ${base}/knowledge/${i.slug}`),
    ...knowledge.map((i) => `- ${i.title} : ${base}/knowledge/${i.slug}`),
    ...problems.map((i) => `- ${i.title} : ${base}/explorer/${i.slug}`),
    ...watchSection(news).lines,
  ];
  const text = `Bonjour${user.name ? " " + user.name : ""},\n\nCette semaine sur AfroCodeurs :\n${lines.join("\n")}\n\nTon tableau de bord : ${base}/dashboard`;

  return { subject: "Ton digest AfroCodeurs de la semaine", html, text };
}
