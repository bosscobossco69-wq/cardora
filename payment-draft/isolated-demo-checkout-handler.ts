import {verifyIsolatedBuyer} from "./isolated-demo-auth.ts";
import {isolatedSandboxCheckoutBinder,isolatedSandboxCheckoutPreflight} from "./isolated-demo-rpc-adapters.ts";
import {prepareSandboxCheckout} from "./sandbox-checkout-orchestrator.ts";

const sandbox = "crqqockaetgacddxkqpb";
const platformAccountId = "acct_1UbuWvDNJlzqcLqZ";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isolatedCheckoutHandler(
 config:{projectRef:string;publicKey:string;serviceKey:string;restrictedKey:string},
 transport:typeof fetch=fetch,
){
 if(config.projectRef!==sandbox || !config.publicKey || !config.serviceKey ||
    config.publicKey===config.serviceKey || !/^rk_test_[A-Za-z0-9]+$/.test(config.restrictedKey)) throw Error("SANDBOX_CONFIG_REQUIRED");
 const rpcConfig={...config,approvedSandboxRef:sandbox};
 const preflight=isolatedSandboxCheckoutPreflight(rpcConfig,transport);
 const bind=isolatedSandboxCheckoutBinder(rpcConfig,transport);
 const reply=(body:unknown,status:number)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 return async(req:Request)=>{
  if(req.method!=="POST")return reply({error:"METHOD_NOT_ALLOWED"},405);
  if(new URL(req.url).search || req.headers.get("Content-Type")?.split(";")[0]!=="application/json")
   return reply({error:"INVALID_REQUEST"},400);
  const token=req.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_.-]{1,8192})$/)?.[1];
  if(!token)return reply({error:"AUTH_REQUIRED"},401);
  let orderId:string;
  try{
   const raw=await req.text();
   if(raw.length>128)throw Error();
   const input=JSON.parse(raw);
   if(!input||Object.keys(input).join(",")!=="orderId"||typeof input.orderId!=="string"||!uuid.test(input.orderId))throw Error();
   orderId=input.orderId;
  }catch{return reply({error:"INVALID_REQUEST"},400);}
  try{
   const auth=await verifyIsolatedBuyer(token,config.publicKey,transport);
   const context=await transport("https://"+sandbox+".supabase.co/rest/v1/rpc/txv_isolated_checkout_context",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
    headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},
    body:JSON.stringify({p_order:orderId,p_auth_user:auth})
   });
   if(!context.ok)throw Error("CONTEXT_UNAVAILABLE");
   const order=await context.json();
   if(order===null)return reply({error:"ORDER_NOT_AVAILABLE"},404);
   const id=order.accountId;
   if(typeof id!=="string"||!/^acct_[A-Za-z0-9]+$/.test(id)||!Number.isSafeInteger(order.itemSen)||!Number.isSafeInteger(order.shippingSen))
    throw Error("CONTEXT_INVALID");
   const accountResponse=await transport("https://api.stripe.com/v1/accounts/"+id,{
    headers:{Authorization:"Bearer "+config.restrictedKey},redirect:"error",signal:AbortSignal.timeout(10000)
   });
   if(!accountResponse.ok)throw Error("SELLER_ACCOUNT_UNAVAILABLE");
   const account=await accountResponse.json();
   if(account.object!=="account"||account.id!==id||account.charges_enabled!==true)
    return reply({error:"SELLER_NOT_READY"},409);
   const seller={
    accountId:id,userStatus:order.userStatus,sellerStatus:order.sellerStatus,
    verificationStatus:order.verificationStatus,country:order.country,accountCountry:account.country,
    livemode:false,cardPaymentsStatus:account.capabilities?.card_payments,payoutsEnabled:account.payouts_enabled===true
   };
   const checkout=await prepareSandboxCheckout({restrictedKey:config.restrictedKey,platformAccountId},
    {id:orderId,itemSen:order.itemSen,shippingSen:order.shippingSen,seller,agentEligible:false},auth,preflight,bind,transport);
   return reply(checkout,200);
  }catch(error){
   const code=error instanceof Error?error.message:"";
   if(["AUTH_REQUIRED","AUTH_INVALID","BUYER_NOT_ELIGIBLE"].includes(code))return reply({error:"AUTH_REQUIRED"},401);
   if(code==="SELLER_NOT_READY")return reply({error:code},409);
   return reply({error:"CHECKOUT_UNAVAILABLE"},503);
  }
 };
}
