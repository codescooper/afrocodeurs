import { paginatedPath, publicMetadata } from "@/lib/seo";
import Link from "next/link";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isTheme, themeLabel } from "@/lib/themes";
import { buttonVariants } from "@/components/ui/button";
import { PROBLEM_STATUS_LABELS } from "@/features/problems/constants";
import { HubTemplate } from "@/components/templates/hub-template";
import { EntityCard } from "@/components/molecules/entity-card";
import { EmptyState } from "@/components/atoms/empty-state";
import { LevelBar } from "@/components/atoms/level-bar";
import { sectorIcon } from "@/components/atoms/sector-icon";
import { SuggestionsRail } from "@/components/organisms/suggestions-rail";
import { FilterPills } from "@/components/molecules/filter-pills";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  return publicMetadata(paginatedPath("/explorer", page), "Problèmes à résoudre en Afrique", "Explore les problèmes partagés par les membres et contribue à des solutions concrètes adaptées aux réalités africaines.");
}

/** Problem Hub — liste des problèmes du continent (Sprint 3), filtrable par thème. */
export default async function ExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{ sector?: string; theme?: string }>;
}) {
  const { sector, theme: requestedTheme } = await searchParams;
  const theme = isTheme(requestedTheme) ? requestedTheme : undefined;
  const [session, problems, themeCounts] = await Promise.all([
    auth(),
    db.problem.findMany({
      where: { ...(sector ? { sector } : {}), ...(theme ? { theme } : {}) },
      orderBy: { createdAt: "desc" },
      include: { createdBy: { select: { username: true, name: true } }, community: { select: { name: true, slug: true } } },
    }),
    db.problem.groupBy({
      by: ["theme"],
      where: { theme: { not: null } },
      _count: { theme: true },
      orderBy: { theme: "asc" },
    }),
  ]);

  return (
    <HubTemplate
      title="Problem Hub"
      description="Explorez les problèmes du continent par thème, pays et niveau d'impact."
      rail={<SuggestionsRail />}
      action={
        session?.user ? (
          <Link href="/explorer/new" className={buttonVariants({ size: "sm" })}>
            Proposer un problème
          </Link>
        ) : undefined
      }
    >
      {themeCounts.length > 0 && (
        <div className="mb-6">
          <FilterPills
            baseHref="/explorer"
            paramName="theme"
            active={theme}
            options={themeCounts.flatMap((t) => isTheme(t.theme) ? [{
              label: themeLabel(t.theme)!,
              value: t.theme,
              count: t._count.theme,
            }] : [])}
          />
        </div>
      )}

      {problems.length === 0 ? (
        <EmptyState>
          {sector || theme
            ? "Aucun problème dans cette catégorie pour l'instant."
            : "Aucun problème pour le moment. Proposez le premier !"}
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {problems.map((problem) => (
            <EntityCard
              key={problem.id}
              href={`/explorer/${problem.slug}`}
              icon={sectorIcon(problem.sector)}
              eyebrow={themeLabel(problem.theme) ?? problem.sector}
              badge={`${PROBLEM_STATUS_LABELS[problem.status]}${problem.community ? ` · ${problem.community.name}` : ""}`}
              title={problem.title}
              description={problem.summary ?? undefined}
              meta={
                <div className="flex flex-col gap-1">
                  <LevelBar label="Impact" value={problem.impactLevel} />
                  <LevelBar label="Difficulté" value={problem.difficultyLevel} />
                </div>
              }
            />
          ))}
        </div>
      )}
    </HubTemplate>
  );
}
