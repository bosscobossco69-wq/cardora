// Offline commercial allocation. No payment, payout or points mutation.
// Eligibility must be established by the trusted server, never the buyer.
import { quotePayment } from "./fee-calculation.ts";
import { buyerReferralReward } from "./buyer-referral-reward.ts";

export function quoteCommercialAllocation(itemSen: number, shippingSen: number, eligibleAgent: boolean, eligibleReferral: boolean) {
  if (typeof eligibleReferral !== "boolean") throw new Error("INVALID_REFERRAL_ELIGIBILITY");
  const quote = quotePayment(itemSen, shippingSen, eligibleAgent);
  const rewardPointUnits = eligibleReferral ? buyerReferralReward(itemSen, 0).rewardPointUnits : 0;
  // One point = one sen; 200 units = one point. Keep exact fractional liability.
  const platformRetainedUnits = quote.platformNet * 200 - rewardPointUnits;
  if (platformRetainedUnits < 0) throw new Error("INSUFFICIENT_PLATFORM_FEE");
  return { ...quote, rewardPointUnits, unitsPerPoint: 200 as const, platformRetainedUnits, unitsPerSen: 200 as const };
}
