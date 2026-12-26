import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Button, buttonVariants } from "@/components/ui/button";
import { withdrawRootChallengeAction } from "@/features/racine/actions";
import { clean } from "@/features/racine/engine";
import { fingerprint } from "@/features/racine/service";
import { RootWorkshop } from "@/features/racine/workshop";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Modifier un défi Racine", robots: { index: false } };

export default async function EditRootChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");
  // La description contient la solution : seul l'auteur la reçoit.
  const row = await db.rootChallenge.findFirst({ where: { id, authorId: session.user.id } });
  if (!row) notFound();
  if (row.status === "PUBLISHED") redirect(`/challenges/racine/${row.slug}`);
  const level = clean(row.data);

  return <div className="mx-auto w-full max-w-7xl px-4 py-6">
    <Link href="/challenges/racine" className="text-sm text-muted-foreground hover:underline">← Racine</Link>
    <h1 className="mb-4 mt-2 text-2xl font-bold tracking-tight">{row.title}</h1>
    {row.status === "REJECTED" && <p className="mb-4 max-w-2xl border-l-4 border-primary pl-3"><strong>La modération vous le renvoie.</strong> {row.reviewNote ?? "Corrigez-le, puis proposez-le à nouveau."}</p>}
    {row.status === "DRAFT" || row.status === "REJECTED"
      ? <RootWorkshop key={row.id} initial={{ id: row.id, level, proven: row.proof === fingerprint(level), record: row.record }} />
      : <div className="rounded-xl border border-border bg-card p-6"><p>Ce défi est en attente de relecture. Vous serez prévenu de la décision.</p><div className="mt-4 flex flex-wrap gap-3"><Link href={`/challenges/racine/${row.slug}`} className={buttonVariants()}>Y jouer</Link><form action={withdrawRootChallengeAction}><input type="hidden" name="id" value={row.id} /><Button type="submit" variant="outline">Reprendre pour modifier</Button></form></div></div>}
  </div>;
}
