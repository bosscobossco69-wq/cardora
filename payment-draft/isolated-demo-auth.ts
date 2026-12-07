// Server-only sandbox identity verification. Never accept a browser-supplied user ID.
const project = "https://crqqockaetgacddxkqpb.supabase.co";
export async function verifyIsolatedBuyer(token:string, publicKey:string, transport:typeof fetch=fetch):Promise<string>{
 if(!token || !publicKey || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw Error("AUTH_REQUIRED");
 const response=await transport(project+"/auth/v1/user",{headers:{apikey:publicKey,Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok) throw Error("AUTH_INVALID");
 const user=await response.json();
 if(!user || typeof user.id!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id) || user.is_anonymous!==false || user.role!=="authenticated" || typeof user.email_confirmed_at!=="string" || !Number.isFinite(Date.parse(user.email_confirmed_at))) throw Error("BUYER_NOT_ELIGIBLE");
 return user.id;
}
