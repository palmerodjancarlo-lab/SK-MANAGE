/*
  Warnings:

  - You are about to drop the column `isCity` on the `municipalities` table. All the data in the column will be lost.
  - Added the required column `regionId` to the `municipalities` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "ProvinceKind" AS ENUM ('PROVINCE', 'DISTRICT');

-- CreateEnum
CREATE TYPE "MunicipalityKind" AS ENUM ('CITY', 'MUNICIPALITY', 'SUB_MUNICIPALITY');

-- CreateEnum
CREATE TYPE "AuthCodePurpose" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD', 'CHANGE_EMAIL');

-- CreateEnum
CREATE TYPE "OnboardingStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "FileVisibility" AS ENUM ('PUBLIC', 'WORKSPACE', 'PRIVATE');

-- CreateEnum
CREATE TYPE "SealKind" AS ENUM ('BARANGAY', 'SK', 'MUNICIPALITY');

-- CreateEnum
CREATE TYPE "ListKey" AS ENUM ('SITIO', 'PROGRAM_CATEGORY', 'BENEFICIARY_GROUP', 'ACTIVITY_TYPE', 'EVENT_TYPE', 'ANNOUNCEMENT_CATEGORY', 'YOUTH_CLASSIFICATION');

-- CreateEnum
CREATE TYPE "TermStatus" AS ENUM ('INCOMING', 'ACTIVE', 'PAST');

-- CreateEnum
CREATE TYPE "OfficialPosition" AS ENUM ('CHAIRPERSON', 'SECRETARY', 'TREASURER', 'KAGAWAD');

-- CreateEnum
CREATE TYPE "OfficialKind" AS ENUM ('ELECTED', 'APPOINTED');

-- DropForeignKey
ALTER TABLE "municipalities" DROP CONSTRAINT "municipalities_provinceId_fkey";

-- DropIndex
DROP INDEX "barangays_municipalityId_name_key";

-- AlterTable
ALTER TABLE "barangays" ADD COLUMN     "setupCompletedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "municipalities" DROP COLUMN "isCity",
ADD COLUMN     "kind" "MunicipalityKind" NOT NULL DEFAULT 'MUNICIPALITY',
ADD COLUMN     "regionId" TEXT NOT NULL,
ALTER COLUMN "provinceId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "provinces" ADD COLUMN     "kind" "ProvinceKind" NOT NULL DEFAULT 'PROVINCE';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "contactNumber" TEXT,
ADD COLUMN     "municipalityId" TEXT;

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedAt" TIMESTAMP(3),
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_codes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "purpose" "AuthCodePurpose" NOT NULL,
    "codeHash" TEXT NOT NULL,
    "newEmail" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invites" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT,
    "municipalityId" TEXT,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "officialId" TEXT,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedUserId" TEXT,
    "revokedAt" TIMESTAMP(3),
    "invitedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_requests" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "municipalityId" TEXT NOT NULL,
    "requesterName" TEXT NOT NULL,
    "requesterEmail" TEXT NOT NULL,
    "requesterPhone" TEXT,
    "position" "OfficialPosition" NOT NULL DEFAULT 'CHAIRPERSON',
    "proofFileId" TEXT,
    "message" TEXT,
    "status" "OnboardingStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspace_settings" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "skFundAmount" DECIMAL(14,2),
    "areaLabel" TEXT NOT NULL DEFAULT 'Sitio',
    "resolutionNumberFormat" TEXT NOT NULL DEFAULT 'SK-RES-{YYYY}-{NNN}',
    "minutesNumberFormat" TEXT NOT NULL DEFAULT 'SK-MIN-{YYYY}-{NNN}',
    "programNumberFormat" TEXT NOT NULL DEFAULT 'PRJ-{YYYY}-{NNN}',
    "documentNumberFormat" TEXT NOT NULL DEFAULT 'DOC-{YYYY}-{NNN}',
    "psLimitPercent" DECIMAL(5,2) NOT NULL DEFAULT 25,
    "trainingLimitPercent" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "capitalOutlayMinimum" DECIMAL(14,2) NOT NULL DEFAULT 50000,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "officeAddress" TEXT,
    "facebookUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,

    CONSTRAINT "workspace_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stored_files" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT,
    "purpose" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "visibility" "FileVisibility" NOT NULL,
    "bytes" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seals" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "kind" "SealKind" NOT NULL,
    "fileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,

    CONSTRAINT "seals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "list_items" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "listKey" "ListKey" NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,

    CONSTRAINT "list_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "committees" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "headUserId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "archiveReason" TEXT,

    CONSTRAINT "committees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "council_terms" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "status" "TermStatus" NOT NULL,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,

    CONSTRAINT "council_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "council_officials" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "userId" TEXT,
    "position" "OfficialPosition" NOT NULL,
    "kind" "OfficialKind" NOT NULL,
    "firstName" TEXT NOT NULL,
    "middleName" TEXT,
    "lastName" TEXT NOT NULL,
    "suffix" TEXT,
    "email" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "startedOn" DATE,
    "endedOn" DATE,
    "endReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,

    CONSTRAINT "council_officials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");

-- CreateIndex
CREATE INDEX "refresh_tokens_familyId_idx" ON "refresh_tokens"("familyId");

-- CreateIndex
CREATE INDEX "auth_codes_userId_purpose_idx" ON "auth_codes"("userId", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "invites_tokenHash_key" ON "invites"("tokenHash");

-- CreateIndex
CREATE INDEX "invites_barangayId_email_idx" ON "invites"("barangayId", "email");

-- CreateIndex
CREATE INDEX "onboarding_requests_status_createdAt_idx" ON "onboarding_requests"("status", "createdAt");

-- CreateIndex
CREATE INDEX "onboarding_requests_municipalityId_status_idx" ON "onboarding_requests"("municipalityId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_settings_barangayId_key" ON "workspace_settings"("barangayId");

-- CreateIndex
CREATE INDEX "stored_files_barangayId_purpose_idx" ON "stored_files"("barangayId", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "seals_barangayId_kind_key" ON "seals"("barangayId", "kind");

-- CreateIndex
CREATE INDEX "list_items_barangayId_listKey_sortOrder_idx" ON "list_items"("barangayId", "listKey", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "list_items_barangayId_listKey_label_key" ON "list_items"("barangayId", "listKey", "label");

-- CreateIndex
CREATE INDEX "committees_barangayId_sortOrder_idx" ON "committees"("barangayId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "committees_barangayId_name_key" ON "committees"("barangayId", "name");

-- CreateIndex
CREATE INDEX "council_terms_barangayId_status_idx" ON "council_terms"("barangayId", "status");

-- CreateIndex
CREATE INDEX "council_officials_barangayId_termId_idx" ON "council_officials"("barangayId", "termId");

-- CreateIndex
CREATE INDEX "council_officials_userId_idx" ON "council_officials"("userId");

-- CreateIndex
CREATE INDEX "barangays_municipalityId_name_idx" ON "barangays"("municipalityId", "name");

-- CreateIndex
CREATE INDEX "municipalities_regionId_idx" ON "municipalities"("regionId");

-- CreateIndex
CREATE INDEX "users_municipalityId_idx" ON "users"("municipalityId");

-- AddForeignKey
ALTER TABLE "municipalities" ADD CONSTRAINT "municipalities_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "municipalities" ADD CONSTRAINT "municipalities_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "provinces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_municipalityId_fkey" FOREIGN KEY ("municipalityId") REFERENCES "municipalities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_codes" ADD CONSTRAINT "auth_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invites" ADD CONSTRAINT "invites_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_requests" ADD CONSTRAINT "onboarding_requests_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_requests" ADD CONSTRAINT "onboarding_requests_municipalityId_fkey" FOREIGN KEY ("municipalityId") REFERENCES "municipalities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_requests" ADD CONSTRAINT "onboarding_requests_proofFileId_fkey" FOREIGN KEY ("proofFileId") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_settings" ADD CONSTRAINT "workspace_settings_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seals" ADD CONSTRAINT "seals_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seals" ADD CONSTRAINT "seals_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "committees" ADD CONSTRAINT "committees_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "committees" ADD CONSTRAINT "committees_headUserId_fkey" FOREIGN KEY ("headUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "council_terms" ADD CONSTRAINT "council_terms_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "council_officials" ADD CONSTRAINT "council_officials_termId_fkey" FOREIGN KEY ("termId") REFERENCES "council_terms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "council_officials" ADD CONSTRAINT "council_officials_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
