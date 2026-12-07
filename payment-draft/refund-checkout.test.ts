import {reconcileRefund} from "./refund-reconciliation.ts";
import {verifiedCheckoutEvent} from "./checkout-event-policy.ts";
function reject(fn:()=>unknown){try{fn();}catch{return;}throw new Error("EXPECTED_REJECTION");}
const original={totalSen:10000,platformFeeSen:500}, zero={refundSen:0,feeRefundSen:0};
Deno.test("partial refund",()=>{const r=reconcileRefund(original,zero,{refundSen:4000,feeRefundSen:200});if(r.fullyRefunded||r.remainingPlatformFeeSen!==300)throw Error("BAD_REFUND");});
Deno.test("cumulative full refund",()=>{if(!reconcileRefund(original,{refundSen:4000,feeRefundSen:200},{refundSen:6000,feeRefundSen:300}).fullyRefunded)throw Error("BAD_REFUND");});
Deno.test("excess refund",()=>reject(()=>reconcileRefund(original,{refundSen:9000,feeRefundSen:0},{refundSen:1001,feeRefundSen:0})));
Deno.test("excess fee refund",()=>reject(()=>reconcileRefund(original,zero,{refundSen:1000,feeRefundSen:501})));
Deno.test("invalid refund amounts",()=>{for(const n of [-1,0,1.5,NaN,Infinity])reject(()=>reconcileRefund(original,zero,{refundSen:n,feeRefundSen:0}));});
const expected={orderId:"order_fixture",accountId:"acct_Test",sessionId:"cs_test_fixture",amountSen:10000};
const session={object:"checkout.session",id:expected.sessionId,livemode:false,mode:"payment",currency:"myr",amount_total:10000,metadata:{txv_order_id:expected.orderId},payment_status:"paid",payment_intent:"pi_Test"};
const event={id:"evt_Test",type:"checkout.session.completed",livemode:false,account:expected.accountId,data:{object:session}};
Deno.test("paid checkout",()=>{if(verifiedCheckoutEvent(event,expected)?.paymentIntentId!=="pi_Test")throw Error("BAD_EVENT");});
Deno.test("unpaid checkout ignored",()=>{if(verifiedCheckoutEvent({...event,data:{object:{...session,payment_status:"unpaid"}}},expected)!==null)throw Error("UNPAID_ACCEPTED");});
for(const patch of [{amount_total:9999},{currency:"usd"},{id:"cs_test_other"},{metadata:{txv_order_id:"other"}},{payment_intent:null},{livemode:true}])Deno.test("reject session "+JSON.stringify(patch),()=>reject(()=>verifiedCheckoutEvent({...event,data:{object:{...session,...patch}}},expected)));
Deno.test("wrong connected account",()=>reject(()=>verifiedCheckoutEvent({...event,account:"acct_Other"},expected)));
Deno.test("live event rejected",()=>reject(()=>verifiedCheckoutEvent({...event,livemode:true},expected)));
