// Staged only. Requires explicit preview approval before deployment.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const origin="https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app";
const project="https://fdkfquvzbswxocyrhduk.supabase.co";
Deno.serve(async req=>{
 const headers=new Headers({"Content-Type":"application/json","Cache-Control":"no-store, private","Vary":"Origin"});
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 const requestOrigin=req.headers.get("origin");
 const production=requestOrigin==="https://trixovel.com";
 if(requestOrigin!==origin&&!production)return reply({error:"FORBIDDEN"},403);
 if(production&&Deno.env.get("TXV_ADMIN_PRODUCTION_READONLY_APPROVED")!=="true")return reply({error:"NOT_ENABLED"},503);
 headers.set("Access-Control-Allow-Origin",requestOrigin!);
 headers.set("Access-Control-Allow-Headers","authorization, apikey, content-type, x-client-info");
 headers.set("Access-Control-Allow-Methods","POST, OPTIONS");
 if(req.method==="OPTIONS")return reply({ok:true});
 if(req.method!=="POST")return reply({error:"METHOD_NOT_ALLOWED"},405);
 if(!production&&Deno.env.get("TXV_ADMIN_STATISTICS_PREVIEW_APPROVED")!=="true")return reply({error:"NOT_ENABLED"},503);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(url!==project||!anon||!key)return reply({error:"UNAVAILABLE"},503);
 const token=req.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
 if(!token)return reply({error:"LOGIN_REQUIRED"},401);
 const timedFetch=(input:RequestInfo|URL,init?:RequestInit)=>fetch(input,{...init,signal:AbortSignal.timeout(5000)});
 const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:timedFetch}};
 try{
 const auth=createClient(url,anon,options);
 const {data,error}=await auth.auth.getUser(token);
 const user=data?.user;
 if(error||!user||user.is_anonymous||!user.email_confirmed_at)return reply({error:"INVALID_SESSION"},401);
 const db=createClient(url,key,options);
 const role=await db.from("users").select("role,status").eq("auth_user_id",user.id).maybeSingle();
 if(role.error)return reply({error:"UNAVAILABLE"},503);
 if(role.data?.role!=="admin"||role.data?.status!=="active")return reply({error:"ADMIN_ONLY"},403);
 const safe=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
 const rpc=async(name:string,fields:string[])=>{
 const r=await db.rpc(name);
 if(r.error||!Array.isArray(r.data)||r.data.length!==1)return null;
 const row=r.data[0];if(!fields.every(f=>safe(row[f])))return null;
 return Object.fromEntries(fields.map(f=>[f,row[f]]));
 };
 const count=async(table:string,filter?:string)=>{
 let q=db.from(table).select("*",{head:true,count:"exact"});
 if(filter)q=q.eq("status",filter);
 const r=await q;return !r.error&&safe(r.count)?r.count:null;
 };
 const [preview,production,network,reward,countries,applications,pending]=await Promise.all([
 rpc("txv_preview_view_summary",["total_views","today_views"]),
 rpc("txv_production_view_summary",["total_views","today_views"]),
 rpc("txv_verified_network_summary",["verified_sellers","verified_partners"]),
 rpc("txv_active_seller_progress",["active_sellers","target_sellers"]),
 (async()=>{const r=await db.from("txv_member_country").select("user_id,users!inner(role,status)",{head:true,count:"exact"}).eq("users.role","user").eq("users.status","active");return !r.error&&safe(r.count)?r.count:null;})(),count("cardora_launch_applications"),count("cardora_launch_applications","pending")
 ]);
 return reply({source:"txv_admin_statistics",environment:production?"production":"preview",updated_at:new Date().toISOString(),preview,production,network,reward:reward?.target_sellers===100?{...reward,rewards_unlocked:false}:null,country_declarations:countries,launch_applications:applications,pending_applications:pending});
 }catch{return reply({error:"UNAVAILABLE"},503);}
});