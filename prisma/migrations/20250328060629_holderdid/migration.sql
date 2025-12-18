/*
  Warnings:

  - You are about to drop the column `holderDID` on the `Document` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Document" DROP COLUMN "holderDID",
ADD COLUMN     "holderDid" TEXT;
