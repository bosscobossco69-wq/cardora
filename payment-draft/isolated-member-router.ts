import {isolatedCheckoutHandler} from "./isolated-demo-checkout-handler.ts";
import {memberDashboardHandler,partnerApplicationHandler} from "./isolated-demo-dashboard-handler.ts";
type Env=(name:string)=>string|undefined;
// Draft only: host must explicitly inject isolated environment and origin.
export function isolatedMemberRouter(env:Env,transport:typeof fetch=fetch){
 const unavailable=()=>Response.json({error:"ISOLATED_DISABLED"},{status:503,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 return async(req:Request)=>{
 if(env("TXV_ISOLATED_ENABLED")!=="true")return unavailable();
 const origin=env("TXV_ISOLATED_ORIGIN");
 if(origin!=="https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app"||new URL(req.url).origin!==origin)return unavailable();
 const config={projectRef:env("TXV_ISOLATED_PROJECT")??"",publicKey:env("TXV_ISOLATED_PUBLIC_KEY")??"",serviceKey:env("TXV_ISOLATED_SERVICE_KEY")??"",enabled:true};
 const path=new URL(req.url).pathname;
 if(path==="/api/isolated/config"){
  if(req.method!=="GET")return Response.json({error:"METHOD_NOT_ALLOWED"},{status:405,headers:{"Cache-Control":"no-store"}});
  if(config.projectRef!=="crqqockaetgacddxkqpb"||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publicKey)||!config.serviceKey||config.publicKey===config.serviceKey)return unavailable();
  return Response.json({url:"https://crqqockaetgacddxkqpb.supabase.co",key:config.publicKey},{headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }
 if(req.method==="POST"&&req.headers.get("Origin")!==origin)return Response.json({error:"ORIGIN_REJECTED"},{status:403,headers:{"Cache-Control":"no-store"}});
 try{
 if(path==="/api/isolated/member-dashboard")return await memberDashboardHandler(config,transport)(req);
 if(path==="/api/isolated/partner-application")return await partnerApplicationHandler(config,transport)(req);
 if(path==="/api/isolated/checkout"){
  if(env("TXV_ISOLATED_CHECKOUT_ENABLED")!=="true")return unavailable();
  return await isolatedCheckoutHandler({...config,restrictedKey:env("TXV_ISOLATED_STRIPE_KEY")??""},transport)(req);
 }
 return Response.json({error:"NOT_FOUND"},{status:404,headers:{"Cache-Control":"no-store"}});
 }catch{return unavailable();}
 };
}
