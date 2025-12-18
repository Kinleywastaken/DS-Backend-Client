/*
  Warnings:

  - You are about to drop the column `cid` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `email` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `holderDid` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `publicKeyBase58` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `signature` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `signatureCoordinates` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `signedAt` on the `Document` table. All the data in the column will be lost.
  - Added the required column `updatedAt` to the `Document` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Document" DROP COLUMN "cid",
DROP COLUMN "email",
DROP COLUMN "holderDid",
DROP COLUMN "name",
DROP COLUMN "publicKeyBase58",
DROP COLUMN "signature",
DROP COLUMN "signatureCoordinates",
DROP COLUMN "signedAt",
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- CreateTable
CREATE TABLE "DocumentRecipient" (
    "id" SERIAL NOT NULL,
    "documentId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "cid" TEXT NOT NULL,
    "order" INTEGER,
    "signatureCoordinates" JSONB,
    "signature" TEXT,
    "signedAt" TIMESTAMP(3),
    "holderDid" TEXT,
    "publicKeyBase58" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRecipient_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "DocumentRecipient" ADD CONSTRAINT "DocumentRecipient_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
