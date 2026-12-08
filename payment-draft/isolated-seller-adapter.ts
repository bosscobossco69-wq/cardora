import {stripeSellerState} from "./stripe-seller-state.ts";
import {sellerPaymentBlockers} from "./seller-payment-policy.ts";
const origin="https://crqqockaetgacddxkqpb.supabase.co";
const platform="acct_1UbuWvDNJlzqcLqZ";
export function isolatedSellerService(config:{projectUrl:string;serviceKey:string;restrictedKey:string;platformAccountId:string},transport:typeof fetch=fetch){
 if(config.projectUrl!==origin||!config.serviceKey||config.platformAccountId!==platform||!/^rk_test_[A-Za-z0-9]+$/.test(config.restrictedKey))throw Error("SANDBOX_CONFIG_REQUIRED");
 return async(orderId:string,authUserId:string)=>{
  const res=await transport(origin+"/rest/v1/rpc/txv_isolated_sandbox_seller_lookup",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify({p_order:orderId,p_auth_user:authUserId}),redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error("SELLER_LOOKUP_FAILED");
  const local=await res.json();
  if(!local||typeof local.accountId!=="string"||!/^acct_[A-Za-z0-9]+$/.test(local.accountId)||local.accountId===platform||local.country!=="MY"||local.userStatus!=="active"||local.sellerStatus!=="approved"||local.verificationStatus!=="verified")throw Error("SELLER_NOT_READY");
  const headers={Authorization:"Bearer "+config.restrictedKey,"Stripe-Version":"2026-11-18.endive"};
  const get=async(url:string)=>{const r=await transport(url,{headers,redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("STRIPE_LOOKUP_FAILED");return await r.json();};
  if((await get("https://api.stripe.com/v1/account")).id!==platform)throw Error("STRIPE_PLATFORM_MISMATCH");
  const account=await get("https://api.stripe.com/v2/core/accounts/"+local.accountId+"?include%5B%5D=identity&include%5B%5D=configuration.merchant");
  const state=stripeSellerState(account,local.accountId,{country:local.country,userStatus:local.userStatus,sellerStatus:local.sellerStatus,verificationStatus:local.verificationStatus});
  if(sellerPaymentBlockers(state).length)throw Error("SELLER_NOT_READY");
  return state;
 };
}
