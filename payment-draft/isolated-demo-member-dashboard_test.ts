import {isolatedMemberDashboard} from "./isolated-demo-member-dashboard.ts";
const config={projectRef:"crqqockaetgacddxkqpb",publicKey:"public",serviceKey:"private",enabled:true};
const uid="10000000-0000-4000-8000-000000000021";
const payload={sellerStatus:"approved",agentStatus:"pending",points:{net_earned_units:200,reserved_units:0,consumed_units:0,available_sen:1,deficit_units:0},commission:{net_earned_sen:0,reserved_sen:0,paid_sen:0,unallocated_sen:0,deficit_sen:0}};
Deno.test("dashboard uses verified identity and filters extra data",async()=>{
 let calls=0;
 const mock:typeof fetch=async(_url,init)=>{calls++;if(calls===1)return Response.json({id:uid,is_anonymous:false,role:"authenticated",email_confirmed_at:"2026-12-07T00:00:00Z"});if(JSON.parse(String(init?.body)).p_auth_user!==uid)throw Error("IDENTITY_MISMATCH");return Response.json({...payload,secret:"hidden"});};
 const d=await isolatedMemberDashboard(config,mock)("a.b.c");
 if(d.points.available_sen!==1||"secret" in d||calls!==2)throw Error("BAD_RESULT");
});
Deno.test("disabled dashboard makes no requests",async()=>{
 let calls=0;try{await isolatedMemberDashboard({...config,enabled:false},async()=>{calls++;throw Error("NETWORK");})("a.b.c");}catch(e){if(String(e)!=="Error: DASHBOARD_DISABLED")throw e;if(calls!==0)throw Error("NETWORK_CALLED");return;}throw Error("DISABLED_ACCEPTED");
});
