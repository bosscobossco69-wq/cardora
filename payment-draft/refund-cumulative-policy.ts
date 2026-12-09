// Offline reconciliation only. Input must come from verified, authoritative refund records.
// Cash refund totals are not merchandise refund totals; do not use directly for reward reversal.
export type RefundRecord={refundId:string;accountId:string;paymentIntentId:string;amountSen:number;status:string};
export function cumulativeRefundDraft(accountId:string,paymentIntentId:string,paidSen:number,records:readonly RefundRecord[]):number {
 if(!/^acct_[A-Za-z0-9]+$/.test(accountId)||!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)||!Number.isSafeInteger(paidSen)||paidSen<=0||paidSen>99999999)throw Error("INVALID_PAYMENT");
 const seen=new Map<string,RefundRecord>();
 let total=0;
 for(const r of records){
  if(!/^re_[A-Za-z0-9]+$/.test(r.refundId)||r.accountId!==accountId||r.paymentIntentId!==paymentIntentId||!Number.isSafeInteger(r.amountSen)||r.amountSen<=0||r.amountSen>paidSen||!["pending","requires_action","succeeded","failed","canceled"].includes(r.status))throw Error("INVALID_REFUND");
  const previous=seen.get(r.refundId);
  if(previous){
   if(previous.amountSen!==r.amountSen||previous.status!==r.status)throw Error("REFUND_SNAPSHOT_CONFLICT");
   continue;
  }
  seen.set(r.refundId,r);
  if(r.status==="succeeded"){total+=r.amountSen;if(total>paidSen)throw Error("REFUND_TOTAL_EXCEEDED");}
 }
 return total;
}
