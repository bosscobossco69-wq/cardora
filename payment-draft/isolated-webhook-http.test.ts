import {webhookHttpHandler,createIsolatedWebhookHttp} from "./isolated-webhook-http.ts";
function equal(a:unknown,b:unknown){if(a!==b)throw Error("Unexpected result: "+String(a));}
const url="https://example.invalid/webhook";
const request=(body:BodyInit,signature="test")=>new Request(url,{method:"POST",body,headers:{"stripe-signature":signature}});
Deno.test("preserves exact raw bytes and signature",async()=>{
 const raw=new Uint8Array([0,255,10,32,123,125]);
 const handler=webhookHttpHandler(async(bytes,sig)=>{equal(bytes.join(","),raw.join(","));equal(sig,"test");return "recorded";});
 equal((await handler(request(raw))).status,200);
});
Deno.test("rejects invalid HTTP requests before processing",async()=>{
 const handler=webhookHttpHandler(()=>{throw Error("must not call");});
 equal((await handler(new Request(url))).status,405);
 equal((await handler(request("x",""))).status,400);
 equal((await handler(request("x","a".repeat(8193)))).status,400);
 equal((await handler(request(new Uint8Array(1024*1024+1)))).status,413);
});
Deno.test("only recognized outcomes acknowledge Stripe",async()=>{
 for(const status of ["recorded","already_paid","ignored","unexpected"]){
  equal((await webhookHttpHandler(async()=>status)(request("{}"))).status,status==="unexpected"?503:200);
 }
 equal((await webhookHttpHandler(async()=>{throw Error("database unavailable");})(request("{}"))).status,503);
});
Deno.test("production database cannot configure isolated handler",()=>{
 let rejected=false;
 try{createIsolatedWebhookHttp({projectUrl:"https://fdkfquvzbswxocyrhduk.supabase.co",serviceKey:"test",webhookSecret:"whsec_test"});}catch{rejected=true;}
 equal(rejected,true);
});
