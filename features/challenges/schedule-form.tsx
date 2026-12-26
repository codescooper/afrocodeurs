"use client";

import { ActionForm } from "@/components/shared/action-form";
import { Button } from "@/components/ui/button";
import { moderateChallengeAction } from "./actions";

/** Programmation d'une énigme par la modération, en heure d'Abidjan (GMT). */
export function ScheduleForm({ id }: { id: string }) {
  return (
    <ActionForm action={moderateChallengeAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value="schedule" />
      <input type="datetime-local" name="publishAt" required aria-label="Date de publication (heure d’Abidjan, GMT)" title="Heure d’Abidjan (GMT)" className="h-8 rounded-md border border-border bg-background px-2 text-sm" />
      <Button type="submit" size="sm" variant="outline">Programmer</Button>
    </ActionForm>
  );
}
