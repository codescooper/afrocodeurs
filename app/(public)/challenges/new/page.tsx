import { redirect } from "next/navigation";

/** Les énigmes ne se proposent plus : « Dernier Kilomètre » les remplace. */
export default function NewChallengePage() {
  redirect("/challenges");
}
