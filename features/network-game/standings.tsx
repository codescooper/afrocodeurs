import { Trophy } from "lucide-react";

import { rankLabel } from "./rules";
import type { getStandings } from "./service";

export function Standings({ rows, userId }: { rows: Awaited<ReturnType<typeof getStandings>>; userId?: string }) {
  return <section className="rounded-xl border border-border p-5">
    <h2 className="flex items-center gap-2 font-semibold"><Trophy className="size-5 text-primary" /> Classement de la semaine</h2>
    {rows.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Personne n’a encore terminé de partie classée. La première place est libre.</p>
      : <ol className="mt-4 space-y-3 text-sm">{rows.map((row, index) => <li key={row.userId} className="flex items-center justify-between gap-3"><span className={row.userId === userId ? "font-semibold" : undefined}><strong className="mr-2">{index + 1}.</strong>{row.name}{row.userId === userId && " (vous)"}</span><span className="whitespace-nowrap"><strong>{row.percent} %</strong> · {rankLabel(row.percent)}</span></li>)}</ol>}
  </section>;
}
