ALTER TABLE "PreAlert" ADD COLUMN "ownerId" TEXT;

CREATE INDEX "PreAlert_ownerId_idx" ON "PreAlert"("ownerId");

ALTER TABLE "PreAlert"
ADD CONSTRAINT "PreAlert_ownerId_fkey"
FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
