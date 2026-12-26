-- Thème commun facultatif (clés de lib/themes.ts). Additive : l'existant reste non classé.
ALTER TABLE "Problem" ADD COLUMN "theme" TEXT;
ALTER TABLE "Knowledge" ADD COLUMN "theme" TEXT;
ALTER TABLE "Challenge" ADD COLUMN "theme" TEXT;
ALTER TABLE "MentorshipOffer" ADD COLUMN "theme" TEXT;

CREATE INDEX "Problem_theme_idx" ON "Problem"("theme");
CREATE INDEX "Knowledge_theme_idx" ON "Knowledge"("theme");
CREATE INDEX "Challenge_theme_idx" ON "Challenge"("theme");
CREATE INDEX "MentorshipOffer_theme_idx" ON "MentorshipOffer"("theme");
