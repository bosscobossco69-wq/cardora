const origins=new Set(["https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app","https://trixovel.com"]);
Deno.serve(async req=>{
const origin=req.headers.get('origin')||'';
const headers={"Access-Control-Allow-Origin":origins.has(origin)?origin:"","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
const reply=(d:unknown,s=200)=>new Response(JSON.stringify(d),{status:s,headers});
if(!origins.has(origin))return reply({error:"Forbidden"},403);
if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
if(req.method!=="POST")return reply({error:"Method not allowed"},405);
try{const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),url=Deno.env.get("SUPABASE_URL"),auth=req.headers.get("authorization");if(!key||!url)throw Error();if(!auth||!/^Bearer [^ ]+$/.test(auth))return reply({error:"Unauthorized"},401);
const a=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:auth},signal:AbortSignal.timeout(4000)});if(!a.ok)return reply({error:"Unauthorized"},401);const u=await a.json();if(!u.id||!u.email_confirmed_at||u.is_anonymous!==false)return reply({error:"Unauthorized"},401);
const raw=await req.text();if(raw.length>256)return reply({error:"Invalid request"},400);let d;try{d=JSON.parse(raw)}catch{return reply({error:"Invalid request"},400)};if(!d||typeof d.country_code!=="string"||!/^[A-Z]{2}$/.test(d.country_code))return reply({error:"Invalid country"},400);
const r=await fetch(url+"/rest/v1/rpc/txv_declare_member_country",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_auth_user_id:u.id,p_country_code:d.country_code}),signal:AbortSignal.timeout(4000)});if(!r.ok)return reply({error:"Country declaration rejected"},400);const code=await r.json();if(typeof code!=="string"||!/^[A-Z]{2}$/.test(code))throw Error();return reply({country_code:code,locked:true},code===d.country_code?200:409);
}catch{return reply({error:"Service unavailable"},503);}
});