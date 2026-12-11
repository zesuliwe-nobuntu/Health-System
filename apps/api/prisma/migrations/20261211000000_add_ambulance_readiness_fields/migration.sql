ALTER TABLE "Ambulance"
ADD COLUMN "cleaningCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "restockingCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "readinessConfirmed" BOOLEAN NOT NULL DEFAULT false;
