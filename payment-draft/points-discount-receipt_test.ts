import {validateDiscountReceipt as validate} from "./points-discount-receipt.ts";
import {quotePointsDiscount} from "./points-discount-allocation.ts";
const b={orderId:"order-test",accountId:"acct_test123",sessionId:"cs_test_123",quote:quotePointsDiscount(10000,1000,true,true,100,20000,50)};
const r={orderId:b.orderId,accountId:b.accountId,sessionId:b.sessionId,paymentIntentId:"pi_test123",currency:"myr",livemode:false,paymentStatus:"succeeded",amountReceivedSen:10900,applicationFeeSen:400};
Deno.test("discounted receipt matches bound amount",()=>{if(validate(b,r).consumedPointUnits!==20000)throw new Error("POINT_MISMATCH");});
Deno.test("reject mismatched receipt fields",()=>{for(const patch of [{amountReceivedSen:11000},{applicationFeeSen:500},{livemode:true},{accountId:"acct_other"},{sessionId:"cs_test_other"},{orderId:"other"},{currency:"usd"},{paymentStatus:"processing"},{paymentIntentId:"invalid"}]){let rejected=false;try{validate(b,{...r,...patch});}catch{rejected=true;}if(!rejected)throw new Error("ACCEPTED_INVALID_RECEIPT");}});
