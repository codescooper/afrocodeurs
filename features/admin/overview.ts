import { db } from "@/lib/db";

/**
 * Vue d'ensemble du site pour les administrateurs (outil MCP `site_overview`).
 * Lecture seule. Ne renvoie que des compteurs, des titres publics et des
 * pseudonymes : jamais d'e-mail, d'adresse IP ni de texte de signalement,
 * puisque le résultat transite par le fournisseur de l'assistant IA.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const QUEUE_MAX = 10;

/** Âge en jours entiers (0 = moins de 24 h). */
export function ageInDays(since: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - since.getTime()) / DAY_MS));
}

export async function getSiteOverview(now: Date = new Date()) {
  const d7 = new Date(now.getTime() - 7 * DAY_MS);
  const d30 = new Date(now.getTime() - 30 * DAY_MS);
  const in7 = new Date(now.getTime() + 7 * DAY_MS);
  const in30 = new Date(now.getTime() + 30 * DAY_MS);

  const [
    membersTotal, members7, members30, membersVerified,
    knowledgeByStatus, published7,
    submittedArticles, pendingChallenges, pendingVentures, pendingClaims, openReports, newFeedback,
    questions7, answers7, projects7, visits7, topViewed,
    upcomingEvents, openOpportunities, closingOpportunities,
    newsletterTotal, newsletter7, activeTokens, recentAudit,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: d7 } } }),
    db.user.count({ where: { createdAt: { gte: d30 } } }),
    db.user.count({ where: { emailVerified: { not: null } } }),
    db.knowledge.groupBy({ by: ["status"], _count: { _all: true } }),
    db.knowledge.count({ where: { status: "PUBLISHED", publishedAt: { gte: d7 } } }),
    db.knowledge.findMany({
      where: { status: "SUBMITTED" },
      orderBy: { updatedAt: "asc" },
      take: QUEUE_MAX,
      select: { title: true, updatedAt: true, author: { select: { username: true } } },
    }),
    db.challenge.findMany({
      where: { status: { in: ["SUBMITTED", "TESTING"] } },
      orderBy: { createdAt: "asc" },
      take: QUEUE_MAX,
      select: { title: true, status: true, createdAt: true },
    }),
    db.communityVenture.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: QUEUE_MAX,
      select: { name: true, createdAt: true },
    }),
    db.solutionClaim.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: QUEUE_MAX,
      select: { createdAt: true, solution: { select: { name: true } } },
    }),
    db.report.findMany({
      where: { status: { in: ["OPEN", "REVIEWING"] } },
      orderBy: { createdAt: "asc" },
      take: QUEUE_MAX,
      select: { reason: true, targetType: true, status: true, createdAt: true },
    }),
    db.productFeedback.findMany({
      where: { status: "NEW" },
      orderBy: { createdAt: "asc" },
      take: QUEUE_MAX,
      select: { title: true, createdAt: true },
    }),
    db.question.count({ where: { createdAt: { gte: d7 } } }),
    db.answer.count({ where: { createdAt: { gte: d7 } } }),
    db.project.count({ where: { createdAt: { gte: d7 } } }),
    db.dailyVisit.count({ where: { visitedAt: { gte: d7 } } }),
    db.knowledge.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { views: "desc" },
      take: 5,
      select: { title: true, slug: true, views: true },
    }),
    db.event.findMany({
      where: { status: "PUBLISHED", startsAt: { gte: now, lte: in30 } },
      orderBy: { startsAt: "asc" },
      take: QUEUE_MAX,
      select: { title: true, startsAt: true },
    }),
    db.opportunity.count({ where: { status: "ACTIVE" } }),
    db.opportunity.findMany({
      where: { status: "ACTIVE", deadline: { gte: now, lte: in7 } },
      orderBy: { deadline: "asc" },
      take: QUEUE_MAX,
      select: { title: true, deadline: true },
    }),
    db.newsletterSubscriber.count(),
    db.newsletterSubscriber.count({ where: { createdAt: { gte: d7 } } }),
    db.apiToken.count({ where: { revokedAt: null, expiresAt: { gt: now } } }),
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: QUEUE_MAX,
      select: { action: true, entityType: true, createdAt: true, actor: { select: { username: true } } },
    }),
  ]);

  const queue = <T extends { createdAt?: Date; updatedAt?: Date }>(items: T[], map: (item: T) => Record<string, unknown>) =>
    items.map((item) => ({ ...map(item), waitingDays: ageInDays((item.updatedAt ?? item.createdAt)!, now) }));

  return {
    generatedAt: now.toISOString(),
    members: { total: membersTotal, new7Days: members7, new30Days: members30, emailVerified: membersVerified },
    resources: {
      byStatus: Object.fromEntries(knowledgeByStatus.map((row) => [row.status, row._count._all])),
      published7Days: published7,
      mostViewed: topViewed.map((k) => ({ title: k.title, views: k.views, path: `/knowledge/${k.slug}` })),
    },
    toReview: {
      note: `Les ${QUEUE_MAX} plus anciens de chaque file, du plus ancien au plus récent.`,
      articles: queue(submittedArticles, (k) => ({ title: k.title, author: k.author.username })),
      challenges: queue(pendingChallenges, (c) => ({ title: c.title, status: c.status })),
      constellation: queue(pendingVentures, (v) => ({ name: v.name })),
      atlasClaims: queue(pendingClaims, (c) => ({ solution: c.solution.name })),
      reports: queue(openReports, (r) => ({ reason: r.reason, targetType: r.targetType, status: r.status })),
      productFeedback: queue(newFeedback, (f) => ({ title: f.title })),
    },
    activity7Days: {
      forumQuestions: questions7,
      forumAnswers: answers7,
      newProjects: projects7,
      visitorDays: visits7,
    },
    agenda: {
      upcomingEvents30Days: upcomingEvents.map((e) => ({ title: e.title, startsAt: e.startsAt.toISOString() })),
      openOpportunities,
      opportunitiesClosingIn7Days: closingOpportunities.map((o) => ({ title: o.title, deadline: o.deadline?.toISOString() ?? null })),
    },
    newsletter: { subscribers: newsletterTotal, new7Days: newsletter7 },
    mcp: { activeTokens },
    recentAdminActions: recentAudit.map((a) => ({
      action: a.action,
      entityType: a.entityType,
      by: a.actor?.username ?? null,
      at: a.createdAt.toISOString(),
    })),
  };
}

export type SiteOverview = Awaited<ReturnType<typeof getSiteOverview>>;
