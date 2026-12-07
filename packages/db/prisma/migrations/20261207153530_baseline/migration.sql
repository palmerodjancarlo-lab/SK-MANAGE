-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'MUNICIPAL_ADMIN', 'WORKSPACE_ADMIN', 'SK_CHAIRPERSON', 'SK_SECRETARY', 'SK_TREASURER', 'SK_KAGAWAD', 'KK_MEMBER');

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "WorkspaceStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');

-- CreateTable
CREATE TABLE "regions" (
    "id" TEXT NOT NULL,
    "psgcCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provinces" (
    "id" TEXT NOT NULL,
    "psgcCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,

    CONSTRAINT "provinces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "municipalities" (
    "id" TEXT NOT NULL,
    "psgcCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isCity" BOOLEAN NOT NULL DEFAULT false,
    "provinceId" TEXT NOT NULL,

    CONSTRAINT "municipalities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "barangays" (
    "id" TEXT NOT NULL,
    "psgcCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "municipalityId" TEXT NOT NULL,
    "slug" TEXT,
    "workspaceStatus" "WorkspaceStatus",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "barangays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "middleName" TEXT,
    "lastName" TEXT NOT NULL,
    "suffix" TEXT,
    "role" "Role" NOT NULL,
    "barangayId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "emailVerifiedAt" TIMESTAMP(3),
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "passwordChangedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "archiveReason" TEXT,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "youth_profiles" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "middleName" TEXT,
    "lastName" TEXT NOT NULL,
    "suffix" TEXT,
    "sex" "Sex" NOT NULL,
    "birthdate" DATE NOT NULL,
    "civilStatus" TEXT NOT NULL,
    "sitioPurok" TEXT,
    "contactNumber" TEXT,
    "educationLevel" TEXT,
    "youthClassification" TEXT NOT NULL,
    "employmentStatus" TEXT,
    "isSkVoter" BOOLEAN NOT NULL DEFAULT false,
    "consentGivenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "updatedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "archiveReason" TEXT,

    CONSTRAINT "youth_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "barangayId" TEXT,
    "actorId" TEXT,
    "actorRole" "Role",
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "regions_psgcCode_key" ON "regions"("psgcCode");

-- CreateIndex
CREATE UNIQUE INDEX "provinces_psgcCode_key" ON "provinces"("psgcCode");

-- CreateIndex
CREATE INDEX "provinces_regionId_idx" ON "provinces"("regionId");

-- CreateIndex
CREATE UNIQUE INDEX "municipalities_psgcCode_key" ON "municipalities"("psgcCode");

-- CreateIndex
CREATE INDEX "municipalities_provinceId_idx" ON "municipalities"("provinceId");

-- CreateIndex
CREATE UNIQUE INDEX "barangays_psgcCode_key" ON "barangays"("psgcCode");

-- CreateIndex
CREATE UNIQUE INDEX "barangays_slug_key" ON "barangays"("slug");

-- CreateIndex
CREATE INDEX "barangays_workspaceStatus_idx" ON "barangays"("workspaceStatus");

-- CreateIndex
CREATE UNIQUE INDEX "barangays_municipalityId_name_key" ON "barangays"("municipalityId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_barangayId_role_idx" ON "users"("barangayId", "role");

-- CreateIndex
CREATE INDEX "youth_profiles_barangayId_lastName_idx" ON "youth_profiles"("barangayId", "lastName");

-- CreateIndex
CREATE INDEX "youth_profiles_barangayId_youthClassification_idx" ON "youth_profiles"("barangayId", "youthClassification");

-- CreateIndex
CREATE UNIQUE INDEX "youth_profiles_barangayId_firstName_lastName_birthdate_key" ON "youth_profiles"("barangayId", "firstName", "lastName", "birthdate");

-- CreateIndex
CREATE INDEX "audit_logs_barangayId_createdAt_idx" ON "audit_logs"("barangayId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");

-- AddForeignKey
ALTER TABLE "provinces" ADD CONSTRAINT "provinces_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "regions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "municipalities" ADD CONSTRAINT "municipalities_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barangays" ADD CONSTRAINT "barangays_municipalityId_fkey" FOREIGN KEY ("municipalityId") REFERENCES "municipalities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "youth_profiles" ADD CONSTRAINT "youth_profiles_barangayId_fkey" FOREIGN KEY ("barangayId") REFERENCES "barangays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
