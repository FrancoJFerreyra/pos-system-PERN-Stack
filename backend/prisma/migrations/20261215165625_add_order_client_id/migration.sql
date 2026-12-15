/*
  Warnings:

  - A unique constraint covering the columns `[clientId]` on the table `orders` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "clientId" UUID,
ADD COLUMN     "requestHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "orders_clientId_key" ON "orders"("clientId");
