import { notFound, redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasRank } from "@/lib/permissions";
import { ChallengeForm } from "@/features/challenges/challenge-form";
import { isAuthorEditable, mayEditChallenge } from "@/features/challenges/policy";

export const metadata = { robots: { index: false, follow: false }, title: "Modifier une énigme" };

export default async function EditChallengePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");
  const challenge = await db.challenge.findUnique({
    where: { slug },
    select: {
      id: true, title: true, story: true, instructions: true, difficulty: true, theme: true, status: true,
      solutionExplanation: true, authorId: true, hints: { orderBy: { position: "asc" }, select: { position: true, content: true } },
    },
  });
  const viewer = { isAuthor: session.user.id === challenge?.authorId, isStaff: hasRank(session.user.role, "MODERATOR") };
  if (!challenge || !mayEditChallenge(challenge.status, viewer)) notFound();
  const { id, title, story, instructions, difficulty, theme, solutionExplanation, hints, status } = challenge;
  return <div className="mx-auto w-full max-w-3xl px-4 py-12">
    <h1 className="text-3xl font-bold tracking-tight">Modifier l’énigme</h1>
    {!isAuthorEditable(status) && <p className="mt-2 text-muted-foreground">Correction par la modération : le statut de l’énigme ne change pas.{status === "PUBLISHED" && " La difficulté est figée tant qu’elle est en cours."}</p>}
    <div className="mt-8"><ChallengeForm challenge={{ id, title, story, instructions, difficulty, theme, solutionExplanation, hints, keepStatus: !isAuthorEditable(status), locked: status === "PUBLISHED" }} /></div>
  </div>;
}
