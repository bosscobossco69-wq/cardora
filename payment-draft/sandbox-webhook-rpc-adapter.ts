import {processSandboxWebhook} from "./sandbox-webhook-handler.ts";
import type {ExpectedCheckout} from "./checkout-event-policy.ts";
// Server-only adapter. Supply trusted project URL and service credential from environment.
export function sandboxWebhookAdapter(projectUrl:string,serviceKey:string,webhookSecret:string){
 if(projectUrl!=="https://fdkfquvzbswxocyrhduk.supabase.co"||!serviceKey||!webhookSecret.startsWith("whsec_"))throw Error("INVALID_CONFIG");
 async function rpc(name:"txv_sandbox_checkout_lookup"|"txv_sandbox_payment_record",args:Record<string,unknown>){
 const res=await fetch(projectUrl+"/rest/v1/rpc/"+name,{method:"POST",redirect:"error",headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("DATABASE_RPC_FAILED");
 return await res.json();
 }
 return async(raw:Uint8Array,signature:string)=>processSandboxWebhook(raw,signature,webhookSecret,{
 async lookup(sessionId,accountId){
 const rows=await rpc("txv_sandbox_checkout_lookup",{p_session:sessionId,p_account:accountId});
 if(!Array.isArray(rows)||rows.length>1)throw Error("INVALID_BINDING");
 if(!rows.length)return null;
 const r=rows[0] as ExpectedCheckout;
 if(r.sessionId!==sessionId||r.accountId!==accountId||typeof r.orderId!=="string"||!Number.isSafeInteger(r.amountSen)||r.amountSen<=0)throw Error("INVALID_BINDING");
 return r;
 },
 async record(p){
 const result=await rpc("txv_sandbox_payment_record",{p_order:p.orderId,p_account:p.accountId,p_session:p.sessionId,p_intent:p.paymentIntentId,p_event:p.eventId,p_amount:p.amountSen});
 if(result!=="recorded"&&result!=="already_paid")throw Error("INVALID_RECORD_RESULT");
 return result;
 }
 });
}
// Draft only: URL is pinned to current project, NOT authorization to deploy there.
// Before isolated testing, replace with dedicated test project URL and test credentials.
// This adapter expects legacy service_role JWT credentials, not sb_secret keys.
