// Sandbox calculation only; never grants points or establishes referral eligibility.
// 100 points = MYR 1, so one point equals one sen.
// Preserve fractional points exactly in units of 1/200 point until rounding policy is approved.
export function buyerReferralReward(itemSen: number, refundedItemSen: number): { rewardPointUnits: number; unitsPerPoint: 200 } {
  if (!Number.isSafeInteger(itemSen) || itemSen <= 0 || itemSen > 99999999 || !Number.isSafeInteger(refundedItemSen) || refundedItemSen < 0 || refundedItemSen > itemSen) {
    throw new Error('INVALID_REFERRAL_AMOUNT');
  }
  return { rewardPointUnits: itemSen - refundedItemSen, unitsPerPoint: 200 };
}
