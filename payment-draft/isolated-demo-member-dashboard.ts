import {verifyIsolatedBuyer} from "./isolated-demo-auth.ts";
const project="crqqockaetgacddxkqpb";
const statuses=new Set(["not_applied","pending","approved","rejected","suspended"]);
const fields={points:["net_earned_units","reserved_units","consumed_units","available_sen","deficit_units"],commission:["net_earned_sen","reserved_sen","paid_sen","unallocated_sen","deficit_sen"]} as const;
export function isolatedMemberDashboard(config:{projectRef:string;publicKey:string;serviceKey:string;enabled:boolean},transport:typeof fetch=fetch){
 if(config.projectRef!==project||!config.publicKey||!config.serviceKey||config.publicKey===config.serviceKey)throw Error("ISOLATED_CONFIG_REQUIRED");
 return async(token:string)=>{
 if(config.enabled!==true)throw Error("DASHBOARD_DISABLED");
 const auth=await verifyIsolatedBuyer(token,config.publicKey,transport);
 const response=await transport("https://"+project+".supabase.co/rest/v1/rpc/txv_isolated_member_dashboard",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify({p_auth_user:auth}),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("DASHBOARD_RPC_FAILED");
 const d=await response.json();
 if(!d||!statuses.has(d.sellerStatus)||!statuses.has(d.agentStatus))throw Error("INVALID_DASHBOARD");
 const result={sellerStatus:d.sellerStatus as string,agentStatus:d.agentStatus as string,points:{} as Record<string,number>,commission:{} as Record<string,number>};
 for(const group of ["points","commission"] as const)for(const field of fields[group]){
 const n=d[group]?.[field];
 if(typeof n!=="number"||!Number.isSafeInteger(n)||(!field.startsWith("net_earned")&&n<0))throw Error("INVALID_DASHBOARD");
 result[group][field]=n;
 }
 return result;
 };
}
