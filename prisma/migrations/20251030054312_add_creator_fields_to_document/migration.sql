/*
  Warnings:

  - You are about to drop the column `CreatorEmail` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `CreatorName` on the `Document` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Document" DROP COLUMN "CreatorEmail",
DROP COLUMN "CreatorName",
ADD COLUMN     "creatorEmail" TEXT,
ADD COLUMN     "creatorName" TEXT;
