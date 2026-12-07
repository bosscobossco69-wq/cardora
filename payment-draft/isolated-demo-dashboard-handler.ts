import {verifyIsolatedBuyer} from "./isolated-demo-auth.ts";
import {isolatedMemberDashboard} from "./isolated-demo-member-dashboard.ts";
// Server-side handler only. No deployment or runtime grants in this draft.
export function memberDashboardHandler(config:Parameters<typeof isolatedMemberDashboard>[0],transport:typeof fetch=fetch){
 const load=isolatedMemberDashboard(config,transport);
 const reply=(body:unknown,status:number)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 return async(req:Request)=>{
 if(req.method!=="GET")return reply({error:"METHOD_NOT_ALLOWED"},405);
 if(new URL(req.url).search)return reply({error:"INVALID_REQUEST"},400);
 if(config.enabled!==true)return reply({error:"DASHBOARD_DISABLED"},503);
 const token=req.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
 if(!token)return reply({error:"AUTH_REQUIRED"},401);
 try{return reply(await load(token),200);}catch(e){const message=e instanceof Error?e.message:"";return ["AUTH_REQUIRED","AUTH_INVALID","BUYER_NOT_ELIGIBLE"].includes(message)?reply({error:"AUTH_REQUIRED"},401):reply({error:"DASHBOARD_UNAVAILABLE"},503);}
 };
}

export function partnerApplicationHandler(config:Parameters<typeof isolatedMemberDashboard>[0],transport:typeof fetch=fetch){
 isolatedMemberDashboard(config,transport);
 const reply=(body:unknown,status:number)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 return async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"METHOD_NOT_ALLOWED"},405);
 if(config.enabled!==true)return reply({error:"APPLICATION_DISABLED"},503);
 if(new URL(req.url).search||req.headers.get("Content-Type")?.split(";")[0]!=="application/json")return reply({error:"INVALID_REQUEST"},400);
 const token=req.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/)?.[1];
 if(!token)return reply({error:"AUTH_REQUIRED"},401);
 let kind:string;
 try{const raw=await req.text();if(raw.length>128)throw Error();const x=JSON.parse(raw);if(!x||Object.keys(x).join(",")!=="kind"||!["seller","agent"].includes(x.kind))throw Error();kind=x.kind;}catch{return reply({error:"INVALID_REQUEST"},400);}
 try{
 const auth=await verifyIsolatedBuyer(token,config.publicKey,transport);
 const r=await transport("https://crqqockaetgacddxkqpb.supabase.co/rest/v1/rpc/txv_isolated_submit_partner",{method:"POST",headers:{apikey:config.serviceKey,Authorization:"Bearer "+config.serviceKey,"Content-Type":"application/json"},body:JSON.stringify({p_auth_user:auth,p_kind:kind}),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("RPC_FAILED");const created=await r.json();if(typeof created!=="boolean")throw Error("INVALID_RESPONSE");
 return reply({created},200);
 }catch(e){return reply({error:"APPLICATION_UNAVAILABLE"},503);}
 };
}
