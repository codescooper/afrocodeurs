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

export const WATCH_HEADING = "L'essentiel IA & dev de la semaine";

/**
 * Rubrique « Veille », en tête du digest : titre, source, phrase de l'équipe (ou
 * extrait), lien vers l'article d'origine, puis lien vers la page /veille.
 */
export function watchSection(items: DigestWatchItem[]): { html: string; lines: string[] } {
  if (items.length === 0) return { html: "", lines: [] };
  const html =
    `<h3 style="margin:16px 0 8px">${escapeHtml(WATCH_HEADING)}</h3><ul>` +
    items
      .map(
        (i) =>
          `<li style="margin-bottom:8px"><a href="${escapeHtml(i.url)}">${escapeHtml(i.title)}</a> <span style="color:#888">(${escapeHtml(i.source)})</span>${i.impact ? `<br>${escapeHtml(i.impact)}` : ""}</li>`,
      )
      .join("") +
    `</ul><p style="margin:0 0 16px"><a href="${base}/veille">Voir toute la veille</a></p>`;
  const lines = [
    `${WATCH_HEADING} :`,
    ...items.map((i) => `- ${i.title} (${i.source})${i.impact ? ` : ${i.impact}` : ""} ${i.url}`),
    `Toute la veille : ${base}/veille`,
    "",
  ];
  return { html, lines };
}

const DEFAULT_SUBJECT = "Ton digest AfroCodeurs de la semaine";

/** Objet de l'e-mail : la première actualité de la veille, s'il y en a une. */
export function digestSubject(watch: DigestWatchItem[]): string {
  const title = watch[0]?.title.replace(/\s+/g, " ").trim();
  if (!title) return DEFAULT_SUBJECT;
  const prefix = "Digest AfroCodeurs : ";
  const max = 90 - prefix.length;
  return prefix + (title.length > max ? `${title.slice(0, max - 1).trimEnd()}…` : title);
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
    watch ?? digestWatchItems(),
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
    watchSection(news).html +
    (fromFollowed.length + knowledge.length + problems.length > 0
      ? `<p>Voici ce qui s'est passé cette semaine sur AfroCodeurs :</p>`
      : "") +
    section("Des AfroMakers que tu suis", fromFollowed, "/knowledge") +
    section("Nouvelles ressources", knowledge, "/knowledge") +
    section("Nouveaux problèmes à résoudre", problems, "/explorer") +
    `<p style="margin-top:16px"><a href="${base}/dashboard">Ouvrir mon tableau de bord</a></p>` +
    `<p style="color:#888;font-size:12px">Gère tes préférences : ${base}/dashboard/notifications</p>`;

  const community = [
    ...fromFollowed.map((i) => `- ${i.title} : ${base}/knowledge/${i.slug}`),
    ...knowledge.map((i) => `- ${i.title} : ${base}/knowledge/${i.slug}`),
    ...problems.map((i) => `- ${i.title} : ${base}/explorer/${i.slug}`),
  ];
  const lines = [...watchSection(news).lines, ...(community.length ? ["Cette semaine sur AfroCodeurs :", ...community] : [])];
  const text = `Bonjour${user.name ? " " + user.name : ""},\n\n${lines.join("\n")}\n\nTon tableau de bord : ${base}/dashboard`;

  return { subject: digestSubject(news), html, text };
}
