-- CreateTable
CREATE TABLE "RootChallenge" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "status" "ChallengeStatus" NOT NULL DEFAULT 'DRAFT',
    "data" JSONB NOT NULL,
    "proof" TEXT,
    "record" INTEGER,
    "reviewNote" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RootChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RootGame" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "levelKey" TEXT NOT NULL,
    "challengeId" TEXT,
    "test" BOOLEAN NOT NULL DEFAULT false,
    "print" TEXT NOT NULL,
    "state" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "best" INTEGER,
    "solvedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RootGame_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RootChallenge_slug_key" ON "RootChallenge"("slug");

-- CreateIndex
CREATE INDEX "RootChallenge_status_publishedAt_idx" ON "RootChallenge"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "RootChallenge_authorId_idx" ON "RootChallenge"("authorId");

-- CreateIndex
CREATE INDEX "RootGame_challengeId_best_idx" ON "RootGame"("challengeId", "best");

-- CreateIndex
CREATE UNIQUE INDEX "RootGame_userId_levelKey_test_key" ON "RootGame"("userId", "levelKey", "test");

-- AddForeignKey
ALTER TABLE "RootChallenge" ADD CONSTRAINT "RootChallenge_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RootGame" ADD CONSTRAINT "RootGame_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RootGame" ADD CONSTRAINT "RootGame_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "RootChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

