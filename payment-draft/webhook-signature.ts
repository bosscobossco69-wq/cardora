// Sandbox webhook signature verification. Secret must come from server environment.
// Verify the exact raw bytes before JSON parsing. Never log the secret or payload.
export async function verifyStripeWebhook(raw:Uint8Array, header:string, secret:string, nowSeconds=Math.floor(Date.now()/1000)):Promise<void>{
 if(!secret.startsWith("whsec_") || secret.length<12 || raw.byteLength>1048576 || header.length>8192) throw new Error("INVALID_WEBHOOK");
 const parts=header.split(",").map(x=>x.trim());
 const timestamps=parts.filter(x=>x.startsWith("t=")).map(x=>x.slice(2));
 const signatures=parts.filter(x=>x.startsWith("v1=")).map(x=>x.slice(3));
 if(timestamps.length!==1 || !/^\d{1,12}$/.test(timestamps[0]) || !signatures.length || signatures.length>16) throw new Error("INVALID_SIGNATURE");
 const t=Number(timestamps[0]);
 if(!Number.isSafeInteger(nowSeconds)||Math.abs(nowSeconds-t)>300) throw new Error("STALE_SIGNATURE");
 const prefix=new TextEncoder().encode(timestamps[0]+".");
 const signed=new Uint8Array(prefix.length+raw.length);
 signed.set(prefix);signed.set(raw,prefix.length);
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
 let valid=false;
 for(const hex of signatures){
 if(!/^[a-fA-F0-9]{64}$/.test(hex)) continue;
 const bytes=Uint8Array.from(hex.match(/../g)!,x=>parseInt(x,16));
 if(await crypto.subtle.verify("HMAC",key,bytes,signed)) valid=true;
 }
 if(!valid) throw new Error("INVALID_SIGNATURE");
}
