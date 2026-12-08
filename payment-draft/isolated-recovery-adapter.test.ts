import {isolatedRecoveryAdapter} from "./isolated-recovery-adapter.ts";
const config={projectUrl:"https://crqqockaetgacddxkqpb.supabase.co",serviceKey:"fixture-service",restrictedKey:"rk_test_Fixture",platformAccountId:"acct_1UbuWvDNJlzqcLqZ"};
const binding={orderId:"00000000-0000-4000-8000-000000000001",accountId:"acct_Seller",sessionId:"cs_test_Fixture",amountSen:10800};
for(const scenario of ["success","replay","missing","mismatch","paid","stripe_error","release_denied","production"]){
 Deno.test("isolated recovery "+scenario,async()=>{
 let calls=0;
 const transport:typeof fetch=async(input,init)=>{
 calls++;
 const url=String(input);
 const headers=new Headers(init?.headers);
 if(init?.redirect!=="error")throw Error("REDIRECT_ALLOWED");
 if(calls===1){
 if(url!==config.projectUrl+"/rest/v1/rpc/txv_isolated_sandbox_expiry_lookup"||headers.get("Authorization")!=="Bearer "+config.serviceKey||JSON.parse(String(init?.body)).p_order!==binding.orderId)throw Error("BAD_LOOKUP");
 return Response.json(scenario==="missing"?null:{...binding,orderId:scenario==="mismatch"?"wrong":binding.orderId});
 }
 if(calls===2){
 if(url!=="https://api.stripe.com/v1/account"||headers.get("Authorization")!=="Bearer "+config.restrictedKey)throw Error("BAD_PLATFORM");
 return Response.json({id:config.platformAccountId});
 }
 if(calls===3){
 if(url!=="https://api.stripe.com/v1/checkout/sessions/"+binding.sessionId||headers.get("Stripe-Account")!==binding.accountId)throw Error("BAD_SESSION");
 return Response.json({id:binding.sessionId,object:"checkout.session",livemode:false,mode:"payment",currency:"myr",amount_total:binding.amountSen,metadata:{txv_order_id:binding.orderId},status:"expired",payment_status:scenario==="paid"?"paid":"unpaid",payment_intent:null},{status:scenario==="stripe_error"?503:200});
 }
 if(calls!==4||url!==config.projectUrl+"/rest/v1/rpc/txv_isolated_sandbox_expiry_release")throw Error("BAD_RELEASE");
 const body=JSON.parse(String(init?.body));
 if(body.p_order!==binding.orderId||body.p_account!==binding.accountId||body.p_session!==binding.sessionId)throw Error("BAD_RELEASE_BINDING");
 return Response.json(scenario==="replay"?"already_released":"released",{status:scenario==="release_denied"?403:200});
 };
 let result:unknown;let rejected=false;
 try{result=await isolatedRecoveryAdapter({...config,projectUrl:scenario==="production"?"https://fdkfquvzbswxocyrhduk.supabase.co":config.projectUrl},transport)(binding.orderId);}catch{rejected=true;}
 const ok=scenario==="success"||scenario==="replay";
 if(rejected===ok||(ok&&result!==(scenario==="replay"?"already_released":"released")))throw Error("BAD_OUTCOME");
 const expected=scenario==="production"?0:["missing","mismatch"].includes(scenario)?1:["paid","stripe_error"].includes(scenario)?3:4;
 if(calls!==expected)throw Error("UNEXPECTED_REQUEST_COUNT");
 });
}
