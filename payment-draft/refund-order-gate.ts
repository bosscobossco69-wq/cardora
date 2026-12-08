// Trusted server-side receipt lookup only; never authorize a refund from this gate alone.
export type RefundPaymentContext = {
 accountId:string; paymentIntentId:string; currency:string; livemode:boolean;
 amountSen:number; orderStatus:string;
};
export function refundOrderGate(event:unknown, receipt:RefundPaymentContext|null):"retry"|"review"|"eligible_for_validation" {
 if(!event || typeof event!=="object") return "review";
 const e=event as {livemode?:unknown;account?:unknown;type?:unknown;data?:{object?:Record<string,unknown>}};
 const r=e.data?.object;
 if(e.livemode!==false || !["refund.created","refund.updated"].includes(String(e.type)) || !r || r.object!=="refund" || typeof r.id!=="string" || !/^re_[A-Za-z0-9]+$/.test(r.id) || typeof e.account!=="string" || !/^acct_[A-Za-z0-9]+$/.test(e.account) || typeof r.payment_intent!=="string" || !/^pi_[A-Za-z0-9]+$/.test(r.payment_intent) || r.currency!=="myr" || typeof r.amount!=="number" || !Number.isSafeInteger(r.amount) || r.amount<=0) return "review";
 if(r.status!=="succeeded") return "review";
 if(!receipt) return "retry";
 if(receipt.livemode!==false || receipt.accountId!==e.account || receipt.paymentIntentId!==r.payment_intent || receipt.currency!=="myr" || !Number.isSafeInteger(receipt.amountSen) || receipt.amountSen<r.amount) return "review";
 if(receipt.orderStatus!=="sandbox_paid") return "retry";
 return "eligible_for_validation";
}
