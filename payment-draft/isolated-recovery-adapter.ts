import {isolatedExpiryService} from "./isolated-expiry-service.ts";
type Config={projectUrl:string;serviceKey:string;restrictedKey:string;platformAccountId:string};
// Internal only. Release RPC remains disabled until deployment review.
export function isolatedRecoveryAdapter(config:Config,transport:typeof fetch=fetch){
 if(config.projectUrl!=="https://crqqockaetgacddxkqpb.supabase.co"||!config.serviceKey)throw Error("ISOLATED_DATABASE_REQUIRED");
 async function rpc(name:"expiry_lookup"|"expiry_release",args:Record<string,unknown>){
  const res=await transport(config.projectUrl+"/rest/v1/rpc/txv_isolated_sandbox_"+name,{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify(args),redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error("RECOVERY_RPC_FAILED");
  return await res.json();
 }
 return isolatedExpiryService(config,{
  async lookup(orderId){
   const r=await rpc("expiry_lookup",{p_order:orderId});
   if(r===null)return null;
   if(!r||r.orderId!==orderId||typeof r.accountId!=="string"||typeof r.sessionId!=="string"||!Number.isSafeInteger(r.amountSen)||r.amountSen<=0)throw Error("INVALID_RECOVERY_BINDING");
   return {orderId:r.orderId,accountId:r.accountId,sessionId:r.sessionId,amountSen:r.amountSen};
  },
  async release(v){return await rpc("expiry_release",{p_order:v.orderId,p_account:v.accountId,p_session:v.sessionId});}
 },transport);
}
