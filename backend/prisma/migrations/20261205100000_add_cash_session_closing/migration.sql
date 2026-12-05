-- AlterTable
ALTER TABLE "cash_sessions" ADD COLUMN     "countedCash" INTEGER,
ADD COLUMN     "difference" BIGINT,
ADD COLUMN     "expectedCash" BIGINT;
