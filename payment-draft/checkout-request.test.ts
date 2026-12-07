import {checkoutRequest} from "./checkout-request.ts";
import type {SellerPaymentState} from "./seller-payment-policy.ts";
const id="00000000-0000-4000-8000-000000000001";
const seller:SellerPaymentState={userStatus:"active",sellerStatus:"approved",verificationStatus:"verified",country:"MY",accountCountry:"MY",accountId:"acct_Test",livemode:false,cardPaymentsStatus:"active",payoutsEnabled:true};
function assert(v:unknown){if(!v)throw Error("ASSERTION_FAILED");}
function reject(fn:()=>unknown){try{fn();}catch{return;}throw Error("EXPECTED_REJECTION");}
Deno.test("direct charge fee and shipping",()=>{const r=checkoutRequest(id,seller,10000,800,true);assert(r.headers["Stripe-Account"]===seller.accountId);assert(r.body.get("payment_intent_data[application_fee_amount]")==="500");assert(r.quote.agentFee===125);assert(r.quote.total===10800);});
Deno.test("dynamic payment methods",()=>{const r=checkoutRequest(id,seller,10000,0,false);assert(!Array.from(r.body.keys()).some(k=>k.startsWith("payment_method_types")));assert(/^txv-sandbox-checkout-[a-z]{8}$/.test(r.body.get("integration_identifier")??""));});
Deno.test("stable idempotency key",()=>{assert(checkoutRequest(id,seller,10000,0,false).headers["Idempotency-Key"]===checkoutRequest(id,seller,10000,0,false).headers["Idempotency-Key"]);});
Deno.test("live seller blocked",()=>reject(()=>checkoutRequest(id,{...seller,livemode:true},10000,0,false)));
Deno.test("restricted seller blocked",()=>reject(()=>checkoutRequest(id,{...seller,cardPaymentsStatus:"restricted"},10000,0,false)));
Deno.test("invalid order blocked",()=>reject(()=>checkoutRequest("invalid",seller,10000,0,false)));
Deno.test("invalid amount blocked",()=>reject(()=>checkoutRequest(id,seller,-1,0,false)));
