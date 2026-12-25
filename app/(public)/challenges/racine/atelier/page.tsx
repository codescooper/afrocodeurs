import Link from "next/link";
import { redirect } from "next/navigation";

import { RootWorkshop } from "@/features/racine/workshop";
import { auth } from "@/lib/auth";

export const metadata = { title: "Créer un défi Racine", robots: { index: false } };

export default async function NewRootChallengePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return <div className="mx-auto w-full max-w-7xl px-4 py-6">
    <Link href="/challenges/racine" className="text-sm text-muted-foreground hover:underline">← Racine</Link>
    <h1 className="mb-4 mt-2 text-2xl font-bold tracking-tight">Créer un défi</h1>
    <RootWorkshop initial={null} />
  </div>;
}
