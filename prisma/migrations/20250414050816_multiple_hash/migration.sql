-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "initialHash" TEXT;

-- AlterTable
ALTER TABLE "DocumentRecipient" ADD COLUMN     "documentHash" TEXT;
