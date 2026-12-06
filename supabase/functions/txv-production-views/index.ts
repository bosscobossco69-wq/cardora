const origin="https://trixovel.com";
Deno.serve(async(req)=>{
const allowed=req.headers.get("origin")===origin;
const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin",...(allowed?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"apikey, content-type"}:{})};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
if(!allowed)return reply({error:"Forbidden"},403);
if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
if(!["GET","POST"].includes(req.method))return reply({error:"Method not allowed"},405);
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),url=Deno.env.get("SUPABASE_URL");
if(!key||!url)return reply({error:"Unavailable"},503);
const rpc=async(name:string,body:object)=>{const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error("RPC");return await r.json();};
try{
if(req.method==="POST"){
const ua=req.headers.get("user-agent")||"";
if(!ua||/bot|crawler|spider|headless|curl|wget|python|preview/i.test(ua))return reply({error:"Not counted"},400);
const ip=req.headers.get("cf-connecting-ip");
if(!ip||ip.length>64||!/^[0-9a-f:.]+$/i.test(ip))return reply({error:"Not counted"},400);
const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const enc=new TextEncoder();const hkey=await crypto.subtle.importKey("raw",enc.encode(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
const hash=Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",hkey,enc.encode("txv-production:"+day+":"+ip)))).map(b=>b.toString(16).padStart(2,"0")).join("");
await rpc("txv_record_production_view",{p_hash:hash});
}
const rows=await rpc("txv_production_view_summary",{});const s=rows?.[0];if(!s||![s.total_views,s.today_views].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("Invalid");
return reply({environment:"production",total_views:s.total_views,today_views:s.today_views});
}catch{return reply({error:"Unavailable"},503);}
});