import {memberDashboardHandler,partnerApplicationHandler} from "./isolated-demo-dashboard-handler.ts";
const config={projectRef:"crqqockaetgacddxkqpb",publicKey:"public",serviceKey:"private",enabled:true};
Deno.test("dashboard HTTP boundary rejects writes, identity overrides and missing tokens",async()=>{
 let calls=0;
 const h=memberDashboardHandler(config,async()=>{calls++;throw Error("unexpected network");});
 for(const [request,status] of [[new Request("https://example.test/api",{method:"POST"}),405],[new Request("https://example.test/api?userId=other"),400],[new Request("https://example.test/api"),401]] as const){
 const r=await h(request);if(r.status!==status||r.headers.get("Cache-Control")!=="no-store")throw Error("BOUNDARY_FAILURE");
 }
 if(calls!==0)throw Error("NETWORK_CALLED");
});
Deno.test("disabled endpoint never contacts database",async()=>{
 const h=memberDashboardHandler({...config,enabled:false},async()=>{throw Error("unexpected network");});
 const r=await h(new Request("https://example.test/api",{headers:{Authorization:"Bearer a.b.c"}}));
 if(r.status!==503)throw Error("DISABLED_FAILURE");
});
Deno.test("invalid authentication does not expose backend error",async()=>{
 const h=memberDashboardHandler(config,async()=>new Response("private details",{status:401}));
 const r=await h(new Request("https://example.test/api",{headers:{Authorization:"Bearer a.b.c"}}));
 if(r.status!==401||(await r.json()).error!=="AUTH_REQUIRED")throw Error("AUTH_FAILURE");
});

const uid="20000000-0000-4000-8000-000000000022";
const request=(body:string)=>new Request("https://example.test/api",{method:"POST",headers:{Authorization:"Bearer a.b.c","Content-Type":"application/json"},body});
Deno.test("partner application rejects client identity and unsupported kind without network",async()=>{
 const h=partnerApplicationHandler(config,async()=>{throw Error("unexpected network");});
 for(const body of ['{"kind":"seller","userId":"other"}','{"kind":"admin"}','null','[]']){
 if((await h(request(body))).status!==400)throw Error("INVALID_BODY_ACCEPTED");
 }
});
Deno.test("partner application disabled by default gate",async()=>{
 const h=partnerApplicationHandler({...config,enabled:false},async()=>{throw Error("unexpected network");});
 if((await h(request('{"kind":"agent"}'))).status!==503)throw Error("DISABLED");
});
Deno.test("partner application uses verified identity and pinned RPC, supports replay",async()=>{
 for(const created of [true,false]){
 let calls=0;
 const h=partnerApplicationHandler(config,async(input,init)=>{
 calls++;
 if(calls===1){if(String(input)!=="https://crqqockaetgacddxkqpb.supabase.co/auth/v1/user")throw Error("AUTH_HOST");return Response.json({id:uid,is_anonymous:false,role:"authenticated",email_confirmed_at:"2026-12-01T00:00:00Z"});}
 if(String(input)!=="https://crqqockaetgacddxkqpb.supabase.co/rest/v1/rpc/txv_isolated_submit_partner"||init?.body!==JSON.stringify({p_auth_user:uid,p_kind:"agent"}))throw Error("RPC_BINDING");
 return Response.json(created);
 });
 const response=await h(request('{"kind":"agent"}'));
 if(response.status!==200||(await response.json()).created!==created||calls!==2)throw Error("APPLICATION_FAILED");
 }
});
Deno.test("partner application never invokes RPC after rejected authentication",async()=>{
 let calls=0;const h=partnerApplicationHandler(config,async()=>{calls++;return new Response("private",{status:401});});
 const response=await h(request('{"kind":"seller"}'));
 if(response.status!==503||calls!==1||(await response.json()).error!=="APPLICATION_UNAVAILABLE")throw Error("AUTH_BOUNDARY");
});
