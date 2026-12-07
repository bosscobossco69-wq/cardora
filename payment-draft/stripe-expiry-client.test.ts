import {retrieveExpiredSandboxSession} from "./stripe-expiry-client.ts";
const config={restrictedKey:"rk_test_Fixture",platformAccountId:"acct_1UbuWvDNJlzqcLqZ"};
const expected={accountId:"acct_Seller",sessionId:"cs_test_Fixture",orderId:"00000000-0000-4000-8000-000000000001",amountSen:10800};
const session={id:expected.sessionId,object:"checkout.session",livemode:false,mode:"payment",currency:"myr",amount_total:10800,metadata:{txv_order_id:expected.orderId},status:"expired",payment_status:"unpaid",payment_intent:null};
Deno.test("retrieves exact session in connected account",async()=>{
 let calls=0;
 const transport:typeof fetch=async(input,init)=>{
 calls++;
 if(init?.redirect!=="error")throw Error("REDIRECT_ALLOWED");
 if(calls===1){if(String(input)!=="https://api.stripe.com/v1/account")throw Error("BAD_URL");return Response.json({id:config.platformAccountId});}
 if(String(input)!=="https://api.stripe.com/v1/checkout/sessions/"+expected.sessionId||new Headers(init?.headers).get("Stripe-Account")!==expected.accountId)throw Error("BAD_BINDING");
 return Response.json(session);
 };
 const result=await retrieveExpiredSandboxSession(config,expected,transport);
 if(calls!==2||result.orderId!==expected.orderId)throw Error("BAD_RESULT");
});
for(const scenario of ["live key","wrong platform","platform error","session error","paid session","wrong account binding"]){
 Deno.test("expiry client rejects "+scenario,async()=>{
 let calls=0;
 const transport:typeof fetch=async()=>{
 calls++;
 if(calls===1)return Response.json({id:scenario==="wrong platform"?"acct_Other":config.platformAccountId},{status:scenario==="platform error"?403:200});
 return Response.json({...session,payment_status:scenario==="paid session"?"paid":"unpaid"},{status:scenario==="session error"?404:200});
 };
 let rejected=false;
 try{await retrieveExpiredSandboxSession({...config,restrictedKey:scenario==="live key"?"rk_live_Fixture":config.restrictedKey},{...expected,accountId:scenario==="wrong account binding"?config.platformAccountId:expected.accountId},transport);}catch{rejected=true;}
 if(!rejected)throw Error("EXPECTED_REJECTION");
 const count=["live key","wrong account binding"].includes(scenario)?0:["wrong platform","platform error"].includes(scenario)?1:2;
 if(calls!==count)throw Error("UNEXPECTED_REQUEST");
 });
}
