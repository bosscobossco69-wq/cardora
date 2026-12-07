// Pure cumulative merchandise-refund allocation; no ledger mutation.
// Actual Stripe application-fee refunds must be reconciled separately.
// Original eligibility is immutable and supplied by trusted order records.
import { quoteCommercialAllocation } from "./commercial-allocation.ts";
export function rewardRefundDelta(itemSen:number,previousRefundedItemSen:number,refundedItemSen:number,eligibleAgent:boolean,eligibleReferral:boolean){
 const original=quoteCommercialAllocation(itemSen,0,eligibleAgent,eligibleReferral);
 if(!Number.isSafeInteger(previousRefundedItemSen)||!Number.isSafeInteger(refundedItemSen)||previousRefundedItemSen<0||refundedItemSen<=previousRefundedItemSen||refundedItemSen>itemSen)throw new Error("INVALID_CUMULATIVE_REFUND");
 // Proportional cumulative reversal against original award; exact integer arithmetic.
 const agentAt=(n:number)=>Math.floor((original.agentFee*n+Math.floor(itemSen/2))/itemSen);
 const pointsAt=(n:number)=>eligibleReferral?n:0;
 return {agentReversalSen:agentAt(refundedItemSen)-agentAt(previousRefundedItemSen),rewardReversalUnits:pointsAt(refundedItemSen)-pointsAt(previousRefundedItemSen),remainingAgentSen:original.agentFee-agentAt(refundedItemSen),remainingRewardUnits:original.rewardPointUnits-pointsAt(refundedItemSen)};
}
