import {createSandboxCheckout} from "./stripe-checkout-client.ts";
const config={restrictedKey:"rk_"+"test_"+"FixtureOnly",platformAccountId:"acct_1UbuWvDNJlzqcLqZ"};
const order={id:"00000000-0000-4000-8000-000000000001",seller:{userStatus:"active",sellerStatus:"approved",verificationStatus:"verified",country:"MY",accountCountry:"MY",accountId:"acct_Test",livemode:false,cardPaymentsStatus:"active",payoutsEnabled:true},itemSen:10000,shippingSen:800,agentEligible:true};
const session={object:"checkout.session",livemode:false,id:"cs_test_Fixture",mode:"payment",currency:"myr",amount_total:10800,metadata:{txv_order_id:order.id},url:"https://checkout.stripe.com/c/pay/cs_test_Fixture"};
function assert(v:unknown){if(!v)throw Error("ASSERTION_FAILED");}
async function reject(fn:()=>Promise<unknown>,expected:string){try{await fn();}catch(e){assert(e instanceof Error&&e.message===expected);return;}throw Error("EXPECTED_REJECTION");}
function mock(patch:Record<string,unknown>={},platform=config.platformAccountId){
 const calls:string[]=[];
 const transport:typeof fetch=async(input,init)=>{calls.push(String(input));if(calls.length===1)return Response.json({id:platform});assert(init?.method==="POST");assert(new Headers(init?.headers).get("Stripe-Account")==="acct_Test");return Response.json({...session,...patch});};
 return {calls,transport};
}
Deno.test("sandbox checkout validated",async()=>{const m=mock();const r=await createSandboxCheckout(config,order,m.transport);assert(r.sessionId===session.id&&r.quote.platformFee===500&&m.calls.length===2);});
Deno.test("live key blocked before network",async()=>{const m=mock();await reject(()=>createSandboxCheckout({...config,restrictedKey:"rk_"+"live_"+"Fixture"},order,m.transport),"SANDBOX_CONFIG_REQUIRED");assert(m.calls.length===0);});
Deno.test("wrong platform blocked before checkout",async()=>{const m=mock({},"acct_Other");await reject(()=>createSandboxCheckout(config,order,m.transport),"STRIPE_PLATFORM_MISMATCH");assert(m.calls.length===1);});
for(const patch of [{livemode:true},{amount_total:1},{currency:"usd"},{metadata:{}},{id:"cs_live_Fixture"}])Deno.test("reject mismatched session "+JSON.stringify(patch),async()=>{await reject(()=>createSandboxCheckout(config,order,mock(patch).transport),"STRIPE_SESSION_MISMATCH");});
Deno.test("reject untrusted checkout URL",async()=>{await reject(()=>createSandboxCheckout(config,order,mock({url:"https://checkout.stripe.com.example.org/pay"}).transport),"STRIPE_CHECKOUT_URL_INVALID");});
