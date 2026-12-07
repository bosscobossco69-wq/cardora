import {verifyIsolatedBuyer} from "./isolated-demo-auth.ts";
const token="aaa.bbb.ccc",id="10000000-0000-4000-8000-000000000001";
const valid={id,is_anonymous:false,role:"authenticated",email_confirmed_at:"2026-12-07T00:00:00Z"};
function transport(user:unknown,status=200):typeof fetch{return (async(input,init)=>{
 if(input!=="https://crqqockaetgacddxkqpb.supabase.co/auth/v1/user" || new Headers(init?.headers).get("Authorization")!=="Bearer "+token || init?.redirect!=="error")throw Error("WRONG_AUTH_REQUEST");
 return new Response(JSON.stringify(user),{status});
}) as typeof fetch;}
Deno.test("verified sandbox Auth identity",async()=>{if(await verifyIsolatedBuyer(token,"test-public-key",transport(valid))!==id)throw Error("WRONG_ID");});
for(const [name,user,status] of [["anonymous",{...valid,is_anonymous:true},200],["unconfirmed",{...valid,email_confirmed_at:null},200],["missing anonymous flag",{...valid,is_anonymous:undefined},200],["invalid token",valid,401],["wrong role",{...valid,role:"service_role"},200],["invalid id",{...valid,id:"fake"},200]] as const){
 Deno.test("reject "+name,async()=>{let rejected=false;try{await verifyIsolatedBuyer(token,"test-public-key",transport(user,status));}catch{rejected=true;}if(!rejected)throw Error("AUTH_BYPASS");});
}
