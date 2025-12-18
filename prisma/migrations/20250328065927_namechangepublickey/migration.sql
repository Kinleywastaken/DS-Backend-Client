/*
  Warnings:

  - You are about to drop the column `publicKey` on the `Document` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Document" DROP COLUMN "publicKey",
ADD COLUMN     "publicKeyBase58" TEXT;
