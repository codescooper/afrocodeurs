-- CreateTable
CREATE TABLE "NetworkGame" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "season" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "state" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "score" INTEGER NOT NULL DEFAULT 0,
    "percent" INTEGER,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NetworkGame_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "NetworkGame_season_percent_idx" ON "NetworkGame"("season", "percent");

-- CreateIndex
CREATE UNIQUE INDEX "NetworkGame_userId_season_attempt_key" ON "NetworkGame"("userId", "season", "attempt");

-- AddForeignKey
ALTER TABLE "NetworkGame" ADD CONSTRAINT "NetworkGame_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Les codes finaux des anciennes aventures étaient enregistrés en clair et ne sont plus lus par l'application.
UPDATE "Challenge" SET "completionCode" = NULL WHERE "completionCode" IS NOT NULL;
