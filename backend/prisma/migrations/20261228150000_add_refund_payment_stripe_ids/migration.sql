-- AlterTable
ALTER TABLE "refund_payments" ADD COLUMN     "stripePaymentIntentId" TEXT,
ADD COLUMN     "stripeRefundId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "refund_payments_stripeRefundId_key" ON "refund_payments"("stripeRefundId");
