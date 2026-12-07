import {sandboxCheckoutBinder} from "./sandbox-checkout-bind-adapter.ts";
import {prepareSandboxCheckout} from "./sandbox-checkout-orchestrator.ts";
const ref="abcdefghijklmnopqrst";
const config={projectRef:ref,approvedSandboxRef:ref,serviceKey:"fixture"};
const binding={p_order:"00000000-0000-4000-8000-000000000001",p_account:"acct_Test",p_session:"cs_test_Fixture",p_item:10000,p_shipping:0,p_agent:true};
function assert(v:unknown){if(!v)throw Error("ASSERTION_FAILED");}
async function reject(fn:()=>unknown,expected:string){try{await fn();}catch(e){assert(e instanceof Error&&e.message===expected);return;}throw Error("EXPECTED_REJECTION");}
Deno.test("production database blocked",()=>reject(()=>sandboxCheckoutBinder({...config,projectRef:"fdkfquvzbswxocyrhduk",approvedSandboxRef:"fdkfquvzbswxocyrhduk"}),"ISOLATED_DATABASE_REQUIRED"));
Deno.test("unapproved database blocked",()=>reject(()=>sandboxCheckoutBinder({...config,approvedSandboxRef:"zyxwvutsrqponmlkjihg"}),"ISOLATED_DATABASE_REQUIRED"));
Deno.test("binding RPC success",async()=>{const bind=sandboxCheckoutBinder(config,async(input,init)=>{assert(String(input)==="https://"+ref+".supabase.co/rest/v1/rpc/txv_sandbox_checkout_bind");assert(init?.method==="POST");assert(JSON.parse(String(init?.body)).p_order===binding.p_order);return Response.json("bound");});assert(await bind(binding)==="bound");});
Deno.test("binding RPC failure",()=>reject(()=>sandboxCheckoutBinder(config,async()=>new Response("",{status:403}))(binding),"CHECKOUT_BIND_RPC_FAILED"));
Deno.test("binding RPC unexpected response",()=>reject(()=>sandboxCheckoutBinder(config,async()=>Response.json("unexpected"))(binding),"CHECKOUT_BIND_RPC_INVALID"));
const stripeConfig={restrictedKey:"rk_"+"test_"+"Fixture",platformAccountId:"acct_1UbuWvDNJlzqcLqZ"};
const order={id:binding.p_order,seller:{userStatus:"active",sellerStatus:"approved",verificationStatus:"verified",country:"MY",accountCountry:"MY",accountId:binding.p_account,livemode:false,cardPaymentsStatus:"active",payoutsEnabled:true},itemSen:10000,shippingSen:0,agentEligible:false};
const authUser="20000000-0000-4000-8000-000000000001";
const transport:typeof fetch=async(input)=>String(input).endsWith("/v1/account")?Response.json({id:stripeConfig.platformAccountId}):Response.json({object:"checkout.session",livemode:false,id:binding.p_session,mode:"payment",currency:"myr",amount_total:10000,metadata:{txv_order_id:order.id},url:"https://checkout.stripe.com/c/pay/cs_test_Fixture"});
Deno.test("checkout returns only after binding",async()=>{let bound=false;const result=await prepareSandboxCheckout(stripeConfig,order,authUser,async()=>"eligible",async(b)=>{assert(b.p_session===binding.p_session);bound=true;return "already_bound";},transport);assert(bound&&result.sessionId===binding.p_session);});
Deno.test("checkout withheld on binding failure",()=>reject(()=>prepareSandboxCheckout(stripeConfig,order,authUser,async()=>"eligible",async()=>"invalid",transport),"CHECKOUT_BIND_FAILED"));
Deno.test("preflight rejection prevents Stripe and binding",()=>reject(()=>prepareSandboxCheckout(stripeConfig,order,authUser,async()=>"denied",async()=>{throw Error("UNEXPECTED_BIND");},async()=>{throw Error("UNEXPECTED_STRIPE");}),"CHECKOUT_PREFLIGHT_FAILED"));
