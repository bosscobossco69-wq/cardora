import {verifyStripeWebhook} from "./webhook-signature.ts";
const secret="whsec_test_fixture_only";
const now=1800000000;
const raw=new TextEncoder().encode('{"id":"evt_test"}');
async function signature(t:number,body:Uint8Array=raw){
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const prefix=new TextEncoder().encode(t+".");
 const data=new Uint8Array(prefix.length+body.length);data.set(prefix);data.set(body,prefix.length);
 return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,data)),x=>x.toString(16).padStart(2,"0")).join("");
}
async function rejects(fn:()=>Promise<void>){try{await fn();}catch{return;}throw new Error("EXPECTED_REJECTION");}
Deno.test("valid signature",async()=>verifyStripeWebhook(raw,"t="+now+",v1="+await signature(now),secret,now));
Deno.test("multiple signatures",async()=>verifyStripeWebhook(raw,"t="+now+",v1="+"0".repeat(64)+",v1="+await signature(now),secret,now));
Deno.test("tampered body",async()=>{const h="t="+now+",v1="+await signature(now);await rejects(()=>verifyStripeWebhook(new TextEncoder().encode("{}"),h,secret,now));});
Deno.test("stale signature",async()=>{const t=now-301;const h="t="+t+",v1="+await signature(t);await rejects(()=>verifyStripeWebhook(raw,h,secret,now));});
Deno.test("future signature",async()=>{const t=now+301;const h="t="+t+",v1="+await signature(t);await rejects(()=>verifyStripeWebhook(raw,h,secret,now));});
Deno.test("duplicate timestamps",async()=>{const h="t="+now+",t="+now+",v1="+await signature(now);await rejects(()=>verifyStripeWebhook(raw,h,secret,now));});
Deno.test("invalid signature",async()=>rejects(()=>verifyStripeWebhook(raw,"t="+now+",v1="+"0".repeat(64),secret,now)));
