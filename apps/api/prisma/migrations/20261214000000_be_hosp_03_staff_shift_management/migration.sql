-- BE-HOSP-03: Staff and shift management
-- CreateEnum
CREATE TYPE "StaffAvailabilityStatus" AS ENUM ('AVAILABLE', 'WITH_PATIENT', 'IN_PROCEDURE', 'ON_APPROVED_BREAK', 'OFF_WARD', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ShiftType" AS ENUM ('DAY', 'NIGHT', 'LONG_DAY', 'ON_CALL');

-- CreateTable: StaffProfile (extends User with professional details)
CREATE TABLE "StaffProfile" (
    "id"                   TEXT NOT NULL,
    "userId"               TEXT NOT NULL,
    "hospitalId"           TEXT NOT NULL,
    "professionalCategory" TEXT NOT NULL,
    "skills"               TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "registrationNumber"   TEXT,
    "createdAt"            TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"            TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable: WardStaffingProfile (versioned minimum cover per ward)
CREATE TABLE "WardStaffingProfile" (
    "id"                 TEXT NOT NULL,
    "wardId"             TEXT NOT NULL,
    "minimumCover"       INTEGER NOT NULL,
    "requiredSkills"     TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "approvingAuthority" TEXT NOT NULL,
    "approvedBy"         TEXT,
    "effectiveFrom"      TIMESTAMP(3) NOT NULL,
    "effectiveTo"        TIMESTAMP(3),
    "notes"              TEXT,
    "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WardStaffingProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Shift (defined shift slot on a ward)
CREATE TABLE "Shift" (
    "id"        TEXT NOT NULL,
    "wardId"    TEXT NOT NULL,
    "shiftType" "ShiftType" NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime"   TIMESTAMP(3) NOT NULL,
    "date"      DATE NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ShiftAssignment (staff member rostered onto a shift)
CREATE TABLE "ShiftAssignment" (
    "id"             TEXT NOT NULL,
    "shiftId"        TEXT NOT NULL,
    "staffProfileId" TEXT NOT NULL,
    "assignedBy"     TEXT NOT NULL,
    "assignedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkedInAt"    TIMESTAMP(3),
    "checkedOutAt"   TIMESTAMP(3),
    "notes"          TEXT,

    CONSTRAINT "ShiftAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable: StaffAvailability (point-in-time on-ward availability)
CREATE TABLE "StaffAvailability" (
    "id"             TEXT NOT NULL,
    "staffProfileId" TEXT NOT NULL,
    "status"         "StaffAvailabilityStatus" NOT NULL,
    "reason"         TEXT,
    "recordedBy"     TEXT NOT NULL,
    "recordedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StaffProfile_userId_key" ON "StaffProfile"("userId");
CREATE INDEX "StaffProfile_hospitalId_idx" ON "StaffProfile"("hospitalId");
CREATE INDEX "WardStaffingProfile_wardId_idx" ON "WardStaffingProfile"("wardId");
CREATE INDEX "Shift_wardId_date_idx" ON "Shift"("wardId", "date");
CREATE UNIQUE INDEX "ShiftAssignment_shiftId_staffProfileId_key" ON "ShiftAssignment"("shiftId", "staffProfileId");
CREATE INDEX "ShiftAssignment_shiftId_idx" ON "ShiftAssignment"("shiftId");
CREATE INDEX "ShiftAssignment_staffProfileId_idx" ON "ShiftAssignment"("staffProfileId");
CREATE INDEX "StaffAvailability_staffProfileId_idx" ON "StaffAvailability"("staffProfileId");

-- AddForeignKey
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WardStaffingProfile" ADD CONSTRAINT "WardStaffingProfile_wardId_fkey" FOREIGN KEY ("wardId") REFERENCES "Ward"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_wardId_fkey" FOREIGN KEY ("wardId") REFERENCES "Ward"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffAvailability" ADD CONSTRAINT "StaffAvailability_staffProfileId_fkey" FOREIGN KEY ("staffProfileId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
