-- BE-HOSP-05: Patient-care task APIs

-- CreateEnum
CREATE TYPE "CareTaskStatus" AS ENUM ('DUE', 'COMPLETED', 'OVERDUE', 'DEFERRED');

-- CreateTable
CREATE TABLE "CareTask" (
    "id"               TEXT NOT NULL,
    "caseId"           TEXT,
    "wardId"           TEXT NOT NULL,
    "taskType"         TEXT NOT NULL,
    "description"      TEXT NOT NULL,
    "assigneeId"       TEXT NOT NULL,
    "authorId"         TEXT NOT NULL,
    "dueAt"            TIMESTAMP(3) NOT NULL,
    "status"           "CareTaskStatus" NOT NULL DEFAULT 'DUE',
    "outcome"          TEXT,
    "deferralReason"   TEXT,
    "completedAt"      TIMESTAMP(3),
    "deferredAt"       TIMESTAMP(3),
    "flaggedForReview" BOOLEAN NOT NULL DEFAULT false,
    "flagNote"         TEXT,
    "escalated"        BOOLEAN NOT NULL DEFAULT false,
    "eventTime"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploadTime"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- updatedAt has no DEFAULT: Prisma's @updatedAt injects the value at the ORM layer.
    -- Direct SQL inserts (seeds, patches) must supply this column explicitly.
    "updatedAt"        TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CareTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CareTask_wardId_status_idx" ON "CareTask"("wardId", "status");
CREATE INDEX "CareTask_caseId_idx" ON "CareTask"("caseId");
CREATE INDEX "CareTask_assigneeId_idx" ON "CareTask"("assigneeId");
CREATE INDEX "CareTask_dueAt_status_idx" ON "CareTask"("dueAt", "status");

-- AddForeignKey
ALTER TABLE "CareTask" ADD CONSTRAINT "CareTask_caseId_fkey"
    FOREIGN KEY ("caseId") REFERENCES "EmergencyCase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CareTask" ADD CONSTRAINT "CareTask_wardId_fkey"
    FOREIGN KEY ("wardId") REFERENCES "Ward"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
