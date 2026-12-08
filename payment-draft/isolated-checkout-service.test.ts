import {isolatedCheckoutService} from "./isolated-checkout-service.ts";
const config={projectUrl:"https://crqqockaetgacddxkqpb.supabase.co",serviceKey:"test-service",anonKey:"test-anon",restrictedKey:"rk_test_example",platformAccountId:"acct_1UbuWvDNJlzqcLqZ"};
const orderId="50000000-0000-4000-8000-000000000001",listingId="40000000-0000-4000-8000-000000000001",buyer="10000000-0000-4000-8000-000000000001",seller="30000000-0000-4000-8000-000000000001";
const input={orderId,listingId,quantity:1};
function assert(ok:unknown){if(!ok)throw Error("Assertion failed");}
function fixture(fail=""){
 const calls:string[]=[];
 const transport:typeof fetch=async(resource,init)=>{
 const url=String(resource);const name=url.split("/").pop()!.split("?")[0];calls.push(name);
 if(name===fail)return new Response(null,{status:403});
 let data:unknown;
 switch(name){
 case "user":data={id:buyer,is_anonymous:false,email_confirmed_at:"2026-01-01T00:00:00Z"};break;
 case "txv_isolated_sandbox_create_order":{const b=JSON.parse(String(init?.body));assert(b.p_auth_user===buyer&&b.p_order===orderId&&Object.keys(b).length===4);data={order_id:orderId,listing_id:listingId,quantity:1,buyer_id:buyer,seller_profile_id:seller,item_sen:10000,shipping_sen:500};break;}
 case "txv_isolated_sandbox_seller_lookup":data={accountId:"acct_Seller",country:"MY",userStatus:"active",sellerStatus:"approved",verificationStatus:"verified"};break;
 case "account":data={id:config.platformAccountId};break;
 case "acct_Seller":data={id:"acct_Seller",livemode:false,closed:false,identity:{country:"MY"},configuration:{merchant:{applied:true,capabilities:{card_payments:{status:"active"},stripe_balance:{payouts:{status:"active"}}}}}};break;
 case "txv_isolated_sandbox_begin_attempt":{const b=JSON.parse(String(init?.body));assert(b.p_order===orderId&&b.p_auth_user===buyer&&b.p_account==="acct_Seller"&&b.p_item===10000&&b.p_shipping===500&&!("p_agent" in b));data="eligible";break;}
 case "sessions":{const body=new URLSearchParams(String(init?.body));assert(body.get("payment_intent_data[application_fee_amount]")==="500");assert(body.get("line_items[0][price_data][unit_amount]")==="10000");assert(new Headers(init?.headers).get("Stripe-Account")==="acct_Seller");data={object:"checkout.session",id:"cs_test_Example",livemode:false,mode:"payment",currency:"myr",amount_total:10500,metadata:{txv_order_id:orderId},url:"https://checkout.stripe.com/c/pay/example"};break;}
 case "txv_isolated_sandbox_checkout_bind":data="bound";break;
 default:throw Error("Unexpected network call");
 }
 return Response.json(data);
 };
 return {calls,run:isolatedCheckoutService(config,transport)};
}
Deno.test("complete sandbox checkout returns URL only after binding",async()=>{const f=fixture();const result=await f.run("token",input);assert(result.sessionId==="cs_test_Example");assert(f.calls.at(-1)==="txv_isolated_sandbox_checkout_bind");});
for(const fail of ["user","txv_isolated_sandbox_create_order","txv_isolated_sandbox_seller_lookup","txv_isolated_sandbox_begin_attempt","txv_isolated_sandbox_checkout_bind"]){
 Deno.test("checkout stops on "+fail,async()=>{const f=fixture(fail);let rejected=false;try{await f.run("token",input);}catch{rejected=true;}assert(rejected);assert(f.calls.at(-1)===fail);});
}
