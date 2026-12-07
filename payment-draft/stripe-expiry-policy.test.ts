import {verifyExpiredSession} from "./stripe-expiry-policy.ts";
const expected={sessionId:"cs_test_Fixture",orderId:"00000000-0000-4000-8000-000000000001",amountSen:10800};
const session={id:expected.sessionId,object:"checkout.session",livemode:false,mode:"payment",currency:"myr",amount_total:10800,metadata:{txv_order_id:expected.orderId},status:"expired",payment_status:"unpaid",payment_intent:null};
Deno.test("expired unpaid session accepted",()=>{if(!verifyExpiredSession(session,expected))throw Error("ASSERTION_FAILED");});
for(const patch of [{status:"open"},{status:"complete"},{payment_status:"paid"},{payment_intent:"pi_Fixture"},{livemode:true},{amount_total:1},{currency:"usd"},{metadata:{}},{id:"cs_test_Other"}]){
 Deno.test("reject unsafe expiry "+JSON.stringify(patch),()=>{try{verifyExpiredSession({...session,...patch},expected);}catch{return;}throw Error("EXPECTED_REJECTION");});
}
