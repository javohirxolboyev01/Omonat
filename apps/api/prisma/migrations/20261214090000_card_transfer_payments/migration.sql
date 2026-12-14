-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'PAYMENT_REJECTED';

-- AlterEnum
BEGIN;
CREATE TYPE "PaymentProvider_new" AS ENUM ('CARD_TRANSFER', 'SANDBOX');
ALTER TABLE "Payment" ALTER COLUMN "provider" TYPE "PaymentProvider_new" USING ("provider"::text::"PaymentProvider_new");
ALTER TABLE "PaymentEvent" ALTER COLUMN "provider" TYPE "PaymentProvider_new" USING ("provider"::text::"PaymentProvider_new");
ALTER TYPE "PaymentProvider" RENAME TO "PaymentProvider_old";
ALTER TYPE "PaymentProvider_new" RENAME TO "PaymentProvider";
DROP TYPE "public"."PaymentProvider_old";
COMMIT;

-- AlterTable
ALTER TABLE "Payment" DROP COLUMN "cancelReason",
DROP COLUMN "providerCreatedAt",
ADD COLUMN     "payerCardLast4" VARCHAR(4),
ADD COLUMN     "proofNote" VARCHAR(300),
ADD COLUMN     "proofSubmittedAt" TIMESTAMP(3),
ADD COLUMN     "receiptMediaId" UUID,
ADD COLUMN     "reference" VARCHAR(16) NOT NULL,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" UUID,
ALTER COLUMN "failureReason" SET DATA TYPE VARCHAR(500);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_reference_key" ON "Payment"("reference");

-- CreateIndex
CREATE INDEX "Payment_status_proofSubmittedAt_idx" ON "Payment"("status", "proofSubmittedAt");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_receiptMediaId_fkey" FOREIGN KEY ("receiptMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- A card transfer can only become PAID/FAILED after a named admin reviewed it,
-- and PAID requires that the payer submitted proof.
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_card_transfer_reviewed_chk" CHECK (
  "provider" <> 'CARD_TRANSFER'
  OR "status" NOT IN ('PAID', 'FAILED')
  OR ("reviewedById" IS NOT NULL AND "reviewedAt" IS NOT NULL)
);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_card_transfer_paid_proof_chk" CHECK (
  "provider" <> 'CARD_TRANSFER' OR "status" <> 'PAID' OR "proofSubmittedAt" IS NOT NULL
);
