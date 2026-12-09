// Isolated support client. Never accepts a production project or a shared session.
const DEMO = "https://crqqockaetgacddxkqpb.supabase.co";
const PREVIEW = "https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app";
export const demoSupportStorageKey = "txv-demo-support-v1";
export async function demoSupport(config:{url:string;key:string},origin:string,token:string,message:string,transport:typeof fetch=fetch){
 if(origin!==PREVIEW||config.url!==DEMO||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key))throw Error("ISOLATED_CONFIG_REQUIRED");
 if(!token||token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))throw Error("DEMO_SESSION_REQUIRED");
 let claims;
 try{claims=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));}catch{throw Error("DEMO_SESSION_REQUIRED");}
 // Issuer check is routing protection only; server validates the signature and member.
 if(claims.iss!==DEMO+"/auth/v1")throw Error("DEMO_SESSION_REQUIRED");
 if(typeof message!=="string"||!message.trim()||message.length>500)throw Error("INVALID_MESSAGE");
 const response=await transport(DEMO+"/functions/v1/txv-local-support",{method:"POST",headers:{apikey:config.key,authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({message:message.trim()}),redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("SUPPORT_"+response.status);
 const result=await response.json();
 if(result.provider!=="local"||typeof result.reply!=="string")throw Error("INVALID_REPLY");
 return result.reply.slice(0,1200);
}
