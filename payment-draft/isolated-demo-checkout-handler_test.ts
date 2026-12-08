import {isolatedCheckoutHandler} from "./isolated-demo-checkout-handler.ts";

const orderId="01234567-89ab-4def-8123-456789abcdef";
const userId="11234567-89ab-4def-8123-456789abcdef";
const config={projectRef:"crqqockaetgacddxkqpb",publicKey:"public",serviceKey:"service",restrictedKey:"rk_test_example"};
function request(body:unknown){
 return new Request("https://preview.example/api/isolated/checkout",{method:"POST",headers:{Authorization:"Bearer test.jwt.sig","Content-Type":"application/json"},body:JSON.stringify(body)});
}
function fixture(available=true){
 const calls:string[]=[];
 const transport:typeof fetch=async(input,init)=>{
  const path=new URL(String(input)).pathname;
  calls.push(path);
  switch(path){
   case "/auth/v1/user": return Response.json({id:userId,role:"authenticated",is_anonymous:false,email_confirmed_at:"2026-01-01T00:00:00Z"});
   case "/rest/v1/rpc/txv_isolated_checkout_context":
    if(JSON.parse(String(init?.body)).p_auth_user!==userId)throw Error("wrong identity");
    return Response.json(available?{accountId:"acct_seller",itemSen:10000,shippingSen:750,userStatus:"active",sellerStatus:"approved",verificationStatus:"verified",country:"MY"}:null);
   case "/rest/v1/rpc/txv_isolated_sandbox_seller_lookup": return Response.json({accountId:"acct_seller",country:"MY",userStatus:"active",sellerStatus:"approved",verificationStatus:"verified"});
   case "/v2/core/accounts/acct_seller": return Response.json({id:"acct_seller",livemode:false,closed:false,identity:{country:"MY"},configuration:{merchant:{applied:true,capabilities:{card_payments:{status:"active"},stripe_balance:{payouts:{status:"active"}}}}}});
   case "/rest/v1/rpc/txv_isolated_sandbox_begin_attempt": return Response.json("eligible");
   case "/v1/account": return Response.json({id:"acct_1UbuWvDNJlzqcLqZ"});
   case "/v1/checkout/sessions":{
    const body=new URLSearchParams(String(init?.body));
    if(body.get("payment_intent_data[application_fee_amount]")!=="500"||
      new Headers(init?.headers).get("Stripe-Account")!=="acct_seller")throw Error("wrong fee or charge type");
    return Response.json({object:"checkout.session",id:"cs_test_example",livemode:false,mode:"payment",currency:"myr",amount_total:10750,metadata:{txv_order_id:orderId},url:"https://checkout.stripe.com/example"});
   }
   case "/rest/v1/rpc/txv_isolated_sandbox_checkout_bind": return Response.json("bound");
   default: throw Error(path);
  }
 };
 return {calls,handler:isolatedCheckoutHandler(config,transport)};
}
Deno.test("isolated checkout derives amounts and seller from a verified reservation and binds before returning",async()=>{
 const {calls,handler}=fixture();
 const r=await handler(request({orderId}));
 if(r.status!==200||(await r.json()).sessionId!=="cs_test_example"||!calls.at(-1)?.endsWith("checkout_bind"))throw Error("checkout incomplete");
});
Deno.test("isolated checkout rejects price injection and never contacts Stripe for an unowned order",async()=>{
 const {calls,handler}=fixture(false);
 if((await handler(request({orderId,itemSen:1}))).status!==400||calls.length)throw Error("unexpected outbound request");
 if((await handler(request({orderId}))).status!==404||calls.some(path=>path.startsWith("/v1/")))throw Error("unowned order reached Stripe");
});
