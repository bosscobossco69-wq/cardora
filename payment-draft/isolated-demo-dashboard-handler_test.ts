import {memberDashboardHandler} from "./isolated-demo-dashboard-handler.ts";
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
