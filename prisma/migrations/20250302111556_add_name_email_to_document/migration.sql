/*
  Warnings:

  - Added the required column `email` to the `Document` table without a default value. This is not possible if the table is not empty.
  - Added the required column `holderDid` to the `Document` table without a default value. This is not possible if the table is not empty.
  - Added the required column `name` to the `Document` table without a default value. This is not possible if the table is not empty.
  - Added the required column `organizationId` to the `Document` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "email" TEXT NOT NULL,
ADD COLUMN     "holderDid" TEXT NOT NULL,
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "organizationId" TEXT NOT NULL;
