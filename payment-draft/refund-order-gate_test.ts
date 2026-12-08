import {refundOrderGate,type RefundPaymentContext} from "./refund-order-gate.ts";
const receipt:RefundPaymentContext={accountId:"acct_Test",paymentIntentId:"pi_Test",currency:"myr",livemode:false,amountSen:10000,orderStatus:"sandbox_paid"};
function event(overrides:Record<string,unknown>={},outer:Record<string,unknown>={}){
 return {livemode:false,account:"acct_Test",type:"refund.created",data:{object:{object:"refund",id:"re_Test",payment_intent:"pi_Test",currency:"myr",amount:500,status:"succeeded",...overrides}},...outer};
}
const cases:[string,unknown,RefundPaymentContext|null,string][]=[
 ["refund arrives first",event(),null,"retry"],
 ["payment subsequently confirmed",event(),receipt,"eligible_for_validation"],
 ["unpaid order",event(),{...receipt,orderStatus:"sandbox_reserved"},"retry"],
 ["wrong account",event({}, {account:"acct_Other"}),receipt,"review"],
 ["wrong intent",event({payment_intent:"pi_Other"}),receipt,"review"],
 ["excess refund",event({amount:10001}),receipt,"review"],
 ["full refund",event({amount:10000}),receipt,"eligible_for_validation"],
 ["zero amount",event({amount:0}),receipt,"review"],
 ["fractional amount",event({amount:1.5}),receipt,"review"],
 ["live event",event({}, {livemode:true}),receipt,"review"],
 ["live receipt",event(),{...receipt,livemode:true},"review"],
 ["wrong currency",event({currency:"usd"}),receipt,"review"],
 ["pending refund",event({status:"pending"}),receipt,"review"],
 ["updated refund",event({}, {type:"refund.updated"}),receipt,"eligible_for_validation"],
 ["invalid refund ID",event({id:"bad"}),receipt,"review"],
 ["null event",null,receipt,"review"],
];
for(const [name,e,r,expected] of cases) Deno.test(name,()=>{
 const actual=refundOrderGate(e,r);
 if(actual!==expected) throw Error(`Expected ${expected}, got ${actual}`);
});
