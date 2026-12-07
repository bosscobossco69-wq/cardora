// Offline receipt validation only. Not proof of Stripe authenticity.
// A trusted webhook verifier must supply the receipt; no runtime integration.
import {quotePointsDiscount} from "./points-discount-allocation.ts";
type Quote=ReturnType<typeof quotePointsDiscount>;
type Binding={orderId:string;accountId:string;sessionId:string;quote:Quote};
type Receipt={orderId:string;accountId:string;sessionId:string;paymentIntentId:string;currency:string;livemode:boolean;paymentStatus:string;amountReceivedSen:number;applicationFeeSen:number};
export function validateDiscountReceipt(b:Binding,r:Receipt){
 if(!b.orderId || !/^acct_[A-Za-z0-9]+$/.test(b.accountId)||!/^cs_test_[A-Za-z0-9]+$/.test(b.sessionId))throw new Error("INVALID_BINDING");
 if(r.orderId!==b.orderId||r.accountId!==b.accountId||r.sessionId!==b.sessionId||!/^pi_[A-Za-z0-9]+$/.test(r.paymentIntentId))throw new Error("RECEIPT_CONTEXT_MISMATCH");
 if(r.livemode!==false||r.currency!=="myr"||r.paymentStatus!=="succeeded")throw new Error("PAYMENT_NOT_VERIFIED");
 if(r.amountReceivedSen!==b.quote.buyerChargeSen||r.applicationFeeSen!==b.quote.adjustedPlatformFee)throw new Error("DISCOUNT_RECEIPT_AMOUNT_MISMATCH");
 if(b.quote.discountSen<=0)throw new Error("NO_DISCOUNT");
 return {orderId:b.orderId,paymentIntentId:r.paymentIntentId,consumedPointUnits:b.quote.redeemedPointUnits};
}
