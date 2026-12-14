-- Business invariants enforced by the database as a last line of defense.
-- The service layer enforces the same rules with friendly errors; these constraints guarantee
-- that no code path (bug, script, manual SQL) can violate them.

-- A LOST listing can never reach a published/reviewed state without a confirmed payment.
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_lost_requires_payment_chk" CHECK (
  "listingType" = 'FOUND'
  OR "paidPaymentId" IS NOT NULL
  OR "status" IN ('DRAFT', 'PENDING_PAYMENT', 'ARCHIVED')
);

-- FOUND listings are free and never carry a payment.
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_found_is_free_chk" CHECK (
  "listingType" = 'LOST' OR "paidPaymentId" IS NULL
);

-- Rewards are offered by owners of LOST items only, and amounts are positive.
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_reward_chk" CHECK (
  ("listingType" = 'LOST' OR "rewardEnabled" = false)
  AND ("rewardEnabled" = true OR "rewardAmount" IS NULL)
  AND ("rewardAmount" IS NULL OR "rewardAmount" > 0)
);

-- The lost-listing publication fee is exactly 5,000 UZS.
-- Changing it requires product-owner approval AND a new migration.
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_publication_fee_chk" CHECK (
  "purpose" <> 'LOST_LISTING_PUBLICATION' OR ("amount" = 5000 AND "currency" = 'UZS')
);

ALTER TABLE "Listing" ADD CONSTRAINT "Listing_coordinates_chk" CHECK (
  ("latitude" IS NULL) = ("longitude" IS NULL)
);

ALTER TABLE "OwnershipClaim" ADD CONSTRAINT "OwnershipClaim_decided_chk" CHECK (
  "status" IN ('PENDING', 'WITHDRAWN') OR "decidedAt" IS NOT NULL
);

ALTER TABLE "UserBlock" ADD CONSTRAINT "UserBlock_not_self_chk" CHECK ("blockerId" <> "blockedId");
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_not_self_chk" CHECK ("ownerId" <> "participantId");
