type Binding={p_order:string;p_account:string;p_session:string;p_item:number;p_shipping:number;p_agent:boolean};
export function isolatedSandboxCheckoutBinder(config:{projectRef:string;approvedSandboxRef:string;serviceKey:string},transport:typeof fetch=fetch){
 const ref=config.projectRef;
 if(!/^[a-z0-9]{20}$/.test(ref)||ref!=="crqqockaetgacddxkqpb"||ref!==config.approvedSandboxRef||!config.serviceKey)throw Error("ISOLATED_DATABASE_REQUIRED");
 return async(binding:Binding)=>{
 const response=await transport("https://"+ref+".supabase.co/rest/v1/rpc/txv_isolated_sandbox_checkout_bind",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify(binding),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("CHECKOUT_BIND_RPC_FAILED");
 const status=await response.json();
 if(status!=="bound"&&status!=="already_bound")throw Error("CHECKOUT_BIND_RPC_INVALID");
 return status as "bound"|"already_bound";
 };
}


type Preflight={p_order:string;p_auth_user:string;p_account:string;p_item:number;p_shipping:number;p_agent:boolean};
export function isolatedSandboxCheckoutPreflight(config:{projectRef:string;approvedSandboxRef:string;serviceKey:string},transport:typeof fetch=fetch){
 const ref=config.projectRef;
 if(!/^[a-z0-9]{20}$/.test(ref)||ref!=="crqqockaetgacddxkqpb"||ref!==config.approvedSandboxRef||!config.serviceKey)throw Error("ISOLATED_DATABASE_REQUIRED");
 return async(input:Preflight)=>{
 if(input.p_agent!==false)throw Error("AGENT_ATTRIBUTION_NOT_READY");
 const {p_agent: _agent,...attempt}=input;
 const response=await transport("https://"+ref+".supabase.co/rest/v1/rpc/txv_isolated_sandbox_begin_attempt",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify(attempt),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("CHECKOUT_PREFLIGHT_RPC_FAILED");
 if(await response.json()!=="eligible")throw Error("CHECKOUT_PREFLIGHT_RPC_INVALID");
 return "eligible" as const;
 };
}


import {processSandboxWebhook} from "./sandbox-webhook-handler.ts";
import type {ExpectedCheckout} from "./checkout-event-policy.ts";
// Server-only adapter. Supply trusted project URL and service credential from environment.
export function isolatedSandboxWebhookAdapter(projectUrl:string,serviceKey:string,webhookSecret:string){
 if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(projectUrl)||projectUrl!=="https://crqqockaetgacddxkqpb.supabase.co"||!serviceKey||!webhookSecret.startsWith("whsec_"))throw Error("INVALID_CONFIG");
 async function rpc(name:"txv_isolated_sandbox_checkout_lookup"|"txv_isolated_sandbox_payment_record",args:Record<string,unknown>){
 const res=await fetch(projectUrl+"/rest/v1/rpc/"+name,{method:"POST",redirect:"error",headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("DATABASE_RPC_FAILED");
 return await res.json();
 }
 return async(raw:Uint8Array,signature:string)=>processSandboxWebhook(raw,signature,webhookSecret,{
 async lookup(sessionId,accountId){
 const rows=await rpc("txv_isolated_sandbox_checkout_lookup",{p_session:sessionId,p_account:accountId});
 if(!Array.isArray(rows)||rows.length>1)throw Error("INVALID_BINDING");
 if(!rows.length)return null;
 const r=rows[0] as ExpectedCheckout;
 if(r.sessionId!==sessionId||r.accountId!==accountId||typeof r.orderId!=="string"||!Number.isSafeInteger(r.amountSen)||r.amountSen<=0)throw Error("INVALID_BINDING");
 return r;
 },
 async record(p){
 const result=await rpc("txv_isolated_sandbox_payment_record",{p_order:p.orderId,p_account:p.accountId,p_session:p.sessionId,p_intent:p.paymentIntentId,p_event:p.eventId,p_amount:p.amountSen});
 if(result!=="recorded"&&result!=="already_paid")throw Error("INVALID_RECORD_RESULT");
 return result;
 }
 });
}
// Reject the shared production project. Use a dedicated sandbox project only.
// This adapter expects legacy service_role JWT credentials, not sb_secret keys.
