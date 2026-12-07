import {isolatedMemberRouter} from "./isolated-member-router.ts";
const origin="https://cardora-git-draft-txv-real-auth-20261203-pokemon-treasure.vercel.app";
const config:Record<string,string>={TXV_ISOLATED_ENABLED:"true",TXV_ISOLATED_ORIGIN:origin,TXV_ISOLATED_PROJECT:"crqqockaetgacddxkqpb",TXV_ISOLATED_PUBLIC_KEY:"public",TXV_ISOLATED_SERVICE_KEY:"private"};
Deno.test("router fails closed for disabled environment, wrong origin and cross-site writes",async()=>{
 let calls=0;const transport:typeof fetch=async()=>{calls++;throw Error("unexpected network");};
 const make=(overrides:Record<string,string>={})=>isolatedMemberRouter(k=>({...config,...overrides})[k],transport);
 const cases:[ReturnType<typeof make>,Request,number][]=[
 [make({TXV_ISOLATED_ENABLED:"false"}),new Request(origin+"/api/isolated/member-dashboard"),503],
 [make({TXV_ISOLATED_ORIGIN:"https://other.vercel.app"}),new Request("https://other.vercel.app/api/isolated/member-dashboard"),503],
 [make(),new Request("https://trixovel.com/api/isolated/member-dashboard"),503],
 [make(),new Request(origin+"/api/isolated/partner-application",{method:"POST",headers:{Origin:"https://other.test"}}),403],
 [make({TXV_ISOLATED_PROJECT:"fdkfquvzbswxocyrhduk"}),new Request(origin+"/api/isolated/member-dashboard"),503],
 [make(),new Request(origin+"/api/isolated/member-dashboard"),401],
 [make(),new Request(origin+"/api/isolated/unknown"),404]
 ];
 for(const [h,req,status] of cases){const r=await h(req);if(r.status!==status||r.headers.get("Cache-Control")!=="no-store")throw Error("ROUTER_GATE_FAILED");}
 if(calls!==0)throw Error("NETWORK_CALLED");
});
