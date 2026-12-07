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
