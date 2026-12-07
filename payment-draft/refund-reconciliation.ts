// Offline reconciliation guard; amounts must come from verified Stripe reads.
export function reconcileRefund(original:{totalSen:number;platformFeeSen:number}, previous:{refundSen:number;feeRefundSen:number}, incoming:{refundSen:number;feeRefundSen:number}) {
 const values=[original.totalSen,original.platformFeeSen,previous.refundSen,previous.feeRefundSen,incoming.refundSen,incoming.feeRefundSen];
 if(values.some(n=>!Number.isSafeInteger(n)||n<0||n>99999999)||original.totalSen<=0||original.platformFeeSen>=original.totalSen||incoming.refundSen<=0) throw new Error("INVALID_REFUND");
 const refundSen=previous.refundSen+incoming.refundSen;
 const feeRefundSen=previous.feeRefundSen+incoming.feeRefundSen;
 if(refundSen>original.totalSen||feeRefundSen>original.platformFeeSen) throw new Error("REFUND_LIMIT_EXCEEDED");
 return {refundSen,feeRefundSen,fullyRefunded:refundSen===original.totalSen,remainingPlatformFeeSen:original.platformFeeSen-feeRefundSen};
}
// No agent payout or reversal until policy is approved.
// Database transaction must lock the original receipt and deduplicate refund IDs.
